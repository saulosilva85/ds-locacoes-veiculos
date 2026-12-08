// DS Locações de Veículos - sistema de gestão (GitHub Pages + Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import {
  esc, brl, num, fmtDate, todayISO, addDays, monthStartISO,
  maskCPF, maskTel, maskPlaca, toast,
} from './util.js';
import { renderContrato } from './contrato.js';

const CFG = window.DS_CONFIG || {};
const ADMIN_DOMAIN = 'dslocacoes.com.br';
const $ = (s, r = document) => r.querySelector(s);
const app = () => $('#app');
const view = () => $('#view');

let sb = null;
let user = null;
let cfgCache = null;

// ---------- Ícones ----------
const ICONS = {
  dash: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  car: '<path d="M5 17H3v-4l2-6h14l2 6v4h-2"/><path d="M5 17h14M3 13h18"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  cfg: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

// ---------- Padrões ----------
const DEFAULTS = {
  nome: 'DS LOCAÇÕES DE VEÍCULOS', doc: '', endereco: '', representante: '', rep_cpf: '', telefone: '',
  pix_chave: '', pix_titular: '',
  valor_semanal: 600, periodo_minimo_dias: 30, dias_atraso_rescisao: 3, aviso_previo_dias: 7,
  revisao_km: 10000, revisao_meses: 6, caucao_valor: '', multa_devolucao_antecipada: '',
  taxa_multa_transito: '', taxa_limpeza_simples: '', taxa_limpeza_especial: '', franquia_seguro: '',
};
const DIAS = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];

// ---------- Banco ----------
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
async function getCfg(force = false) {
  if (cfgCache && !force) return cfgCache;
  const rows = await q(sb.from('configuracoes').select('*').eq('chave', 'config'));
  cfgCache = { ...DEFAULTS, ...((rows[0] && rows[0].valor) || {}) };
  return cfgCache;
}
function friendly(err) {
  const m = (err && err.message) || String(err);
  if (err && err.code === '23505') return 'Já existe um cadastro com esse dado (por exemplo, placa repetida).';
  if (err && err.code === '23503') return 'Não é possível excluir: existem registros vinculados a este item.';
  if (/row-level security|permission denied/i.test(m)) return 'Sem permissão. Verifique se o usuário administrador foi criado corretamente.';
  return m;
}

// ---------- Máscaras ----------
document.addEventListener('input', (e) => {
  const t = e.target;
  const m = t && t.dataset && t.dataset.mask;
  if (!m) return;
  if (m === 'cpf') t.value = maskCPF(t.value);
  if (m === 'tel') t.value = maskTel(t.value);
  if (m === 'placa') t.value = maskPlaca(t.value);
});

// ---------- Modais e formulários ----------
function openModal(title, body) {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<div class="dlg-head"><h2>${esc(title)}</h2><button class="x" type="button" aria-label="Fechar">×</button></div><div class="dlg-body">${body}</div>`;
  document.body.appendChild(dlg);
  $('.x', dlg).onclick = () => dlg.close();
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  return dlg;
}

function fieldHTML(f, val) {
  const v = val ?? f.default ?? '';
  const req = f.required ? 'required' : '';
  const span = f.span ? 'span2' : '';
  if (f.type === 'checkbox') {
    return `<label class="check ${span}"><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''}> ${f.label}</label>`;
  }
  let input;
  if (f.type === 'select') {
    input = `<select name="${f.name}" ${req}>${f.options.map((o) => {
      const [ov, ol] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`;
    }).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea name="${f.name}" ${req} placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>`;
  } else {
    input = `<input type="${f.type || 'text'}" name="${f.name}" value="${esc(v)}" ${req}
      ${f.mask ? `data-mask="${f.mask}"` : ''} ${f.step ? `step="${f.step}"` : ''} ${f.type === 'number' && !f.step ? 'step="any"' : ''}
      placeholder="${esc(f.placeholder || '')}" autocomplete="off">`;
  }
  return `<label class="f ${span}"><span>${f.label}${f.required ? ' <span class="req">*</span>' : ''}</span>${input}</label>`;
}

function readForm(form, fields) {
  const o = {};
  for (const f of fields) {
    const el = form.elements[f.name];
    if (!el) continue;
    if (f.type === 'checkbox') o[f.name] = el.checked;
    else if (f.type === 'number') o[f.name] = num(el.value);
    else {
      const s = el.value.trim();
      o[f.name] = s === '' ? null : s;
    }
  }
  return o;
}

function modalForm({ title, fields, values = {}, submitLabel = 'Salvar', intro = '', onSave }) {
  const dlg = openModal(title, `
    ${intro ? `<p class="muted" style="margin-top:0">${intro}</p>` : ''}
    <form><div class="form-grid">${fields.map((f) => fieldHTML(f, values[f.name])).join('')}</div>
    <div class="form-error"></div>
    <div class="form-actions"><button type="button" class="btn" data-cancel>Cancelar</button><button class="btn primary">${esc(submitLabel)}</button></div></form>`);
  const form = $('form', dlg);
  $('[data-cancel]', dlg).onclick = () => dlg.close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('.btn.primary', form);
    btn.disabled = true;
    $('.form-error', form).textContent = '';
    try {
      await onSave(readForm(form, fields));
      dlg.close();
    } catch (err) {
      $('.form-error', form).textContent = friendly(err);
      btn.disabled = false;
    }
  };
  return dlg;
}

function bindActs(handlers, root = view()) {
  root.querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = () => handlers[b.dataset.act] && handlers[b.dataset.act](b.dataset.id, b);
  });
}

const pageHead = (title, actions = '') =>
  `<div class="page-head"><div class="title-bar"><h1>${esc(title)}</h1></div><div class="actions">${actions}</div></div>`;
const tableHTML = (heads, rows, empty) =>
  rows.length
    ? `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : `<div class="card empty">${empty}</div>`;

// ---------- Setup / Login ----------
function renderSetup() {
  app().innerHTML = `<div class="login-wrap"><div class="card setup-warn">
    <img src="assets/logo.png" alt="DS Locações de Veículos" style="width:240px;display:block;margin:0 auto 18px">
    <h1 style="font-size:20px;text-align:center">Falta configurar o Supabase</h1>
    <p class="muted" style="text-align:center">Abra o arquivo <code>js/config.js</code>, cole a URL e a chave <b>anon public</b> do seu projeto e publique novamente. O passo a passo está no <b>README.md</b>.</p>
  </div></div>`;
}

function renderLogin() {
  app().innerHTML = `<div class="login-wrap"><div class="login-card">
    <img class="logo" src="assets/logo.png" alt="DS Locações de Veículos">
    <h1>Acesso restrito</h1>
    <p class="sub">Sistema de gestão de locações</p>
    <form id="loginForm" class="grid" style="gap:14px">
      <label class="f">Usuário<input name="u" autocomplete="username" required autofocus placeholder="admin"></label>
      <label class="f">Senha<input name="p" type="password" autocomplete="current-password" required></label>
      <div class="form-error" id="loginErr"></div>
      <button class="btn primary block">Entrar</button>
    </form></div></div>`;
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = $('button', f);
    btn.disabled = true;
    $('#loginErr').textContent = '';
    const u = f.u.value.trim().toLowerCase();
    const email = u.includes('@') ? u : `${u}@${ADMIN_DOMAIN}`;
    const { data, error } = await sb.auth.signInWithPassword({ email, password: f.p.value });
    if (error) {
      $('#loginErr').textContent = 'Usuário ou senha inválidos.';
      btn.disabled = false;
      return;
    }
    user = data.user;
    startApp();
  };
}

// ---------- Estrutura do app ----------
const NAV = [
  ['dashboard', 'Painel', 'dash'],
  ['contratos', 'Contratos', 'file'],
  ['pagamentos', 'Pagamentos', 'cash'],
  ['clientes', 'Clientes', 'users'],
  ['veiculos', 'Veículos', 'car'],
  ['config', 'Configurações', 'cfg'],
];

function startApp() {
  app().innerHTML = `
    <div class="topbar-mobile no-print"><img src="assets/logo.png" alt="DS"><button id="menuBtn" aria-label="Menu">☰ Menu</button></div>
    <div class="app">
      <aside class="sidebar no-print" id="sidebar">
        <div class="brand"><img src="assets/logo.png" alt="DS Locações de Veículos"></div>
        <nav class="nav">${NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}">${ico(i)}<span>${l}</span></a>`).join('')}</nav>
        <div class="foot">Conectado como<br><b style="color:#ddd">${esc((user && user.email) || '')}</b>
          <button class="btn small" id="logoutBtn">${ico('out')} Sair</button></div>
      </aside>
      <main class="main" id="view"></main>
    </div>`;
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#logoutBtn').onclick = async () => { await sb.auth.signOut(); cfgCache = null; renderLogin(); };
  if (!location.hash || location.hash === '#') location.hash = '#/dashboard';
  route();
}

const routes = [
  [/^dashboard$/, viewDashboard],
  [/^clientes$/, viewClientes],
  [/^veiculos$/, viewVeiculos],
  [/^contratos$/, viewContratos],
  [/^contratos\/novo$/, viewContratoNovo],
  [/^contratos\/([\w-]+)\/imprimir$/, viewContratoImprimir],
  [/^contratos\/([\w-]+)$/, viewContratoDetalhe],
  [/^pagamentos$/, viewPagamentos],
  [/^config$/, viewConfig],
];

async function route() {
  if (!user || !view()) return;
  const path = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const first = path.split('/')[0];
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === first));
  $('#sidebar') && $('#sidebar').classList.remove('open');
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) {
      view().innerHTML = '<div class="empty muted">Carregando…</div>';
      try { await fn(...m.slice(1)); }
      catch (err) {
        console.error(err);
        view().innerHTML = `<div class="card"><h2>Ops, algo deu errado</h2><p class="muted">${esc(friendly(err))}</p>
          <p class="muted">Se for a primeira vez, confira se os scripts SQL da pasta <code>supabase</code> foram executados.</p></div>`;
      }
      window.scrollTo(0, 0);
      return;
    }
  }
  location.hash = '#/dashboard';
}
window.addEventListener('hashchange', route);

// ---------- Utilidades de pagamento ----------
const pstatus = (p) => (p.pago_em ? 'pago' : p.vencimento < todayISO() ? 'atrasado' : 'pendente');
const pbadge = (p) => {
  const s = pstatus(p);
  return `<span class="badge ${s === 'pago' ? 'green' : s === 'atrasado' ? 'red' : 'amber'}">${s === 'pago' ? 'Pago' : s === 'atrasado' ? 'Atrasado' : 'Pendente'}</span>`;
};
const TIPO = { semanal: 'Aluguel semanal', caucao: 'Caução', multa: 'Multa/taxa', outro: 'Outro' };

function gerarParcelas(contratoId, valor, inicio, qtd, partir = 1) {
  const rows = [];
  for (let i = 0; i < qtd; i++) {
    rows.push({
      contrato_id: contratoId, tipo: 'semanal', descricao: `Semana ${partir + i}`,
      valor, vencimento: addDays(inicio, 7 * i),
    });
  }
  return rows;
}

function registrarPagamento(id, depois) {
  modalForm({
    title: 'Registrar pagamento', submitLabel: 'Confirmar',
    fields: [{ name: 'pago_em', label: 'Data do pagamento', type: 'date', required: true, default: todayISO() }],
    onSave: async (d) => {
      await q(sb.from('pagamentos').update({ pago_em: d.pago_em }).eq('id', id));
      toast('Pagamento registrado.', 'ok');
      depois();
    },
  });
}

// ---------- Painel ----------
async function viewDashboard() {
  const [veic, ativos, pags] = await Promise.all([
    q(sb.from('veiculos').select('id,status')),
    q(sb.from('contratos').select('id').eq('status', 'ativo')),
    q(sb.from('pagamentos').select('*, contratos(id, numero, clientes(nome), veiculos(placa, marca_modelo))').order('vencimento')),
  ]);
  const hoje = todayISO();
  const mes = monthStartISO();
  const disp = veic.filter((v) => v.status === 'disponivel').length;
  const recebido = pags.filter((p) => p.pago_em && p.pago_em >= mes && p.tipo !== 'caucao').reduce((s, p) => s + Number(p.valor), 0);
  const atrasados = pags.filter((p) => !p.pago_em && p.vencimento < hoje);
  const totAtraso = atrasados.filter((p) => p.tipo !== 'caucao').reduce((s, p) => s + Number(p.valor), 0);
  const prox = pags.filter((p) => !p.pago_em && p.vencimento >= hoje && p.vencimento <= addDays(hoje, 7));

  const linha = (p) => {
    const c = p.contratos || {};
    return `<tr>
      <td><b>${esc(c.clientes ? c.clientes.nome : '-')}</b><div class="sub">${esc(c.veiculos ? c.veiculos.marca_modelo + ' · ' + c.veiculos.placa : '')}</div></td>
      <td>${fmtDate(p.vencimento)}<div class="sub">${esc(TIPO[p.tipo])}</div></td>
      <td>${brl(p.valor)}</td>
      <td class="actions"><button class="btn small" data-act="pagar" data-id="${p.id}">Registrar</button></td></tr>`;
  };

  view().innerHTML = `${pageHead('Painel', `<a class="btn primary" href="#/contratos/novo">${ico('plus')} Novo contrato</a>`)}
    <div class="grid stats">
      <div class="card stat gold"><div class="label">Contratos ativos</div><div class="value">${ativos.length}</div><div class="hint">em andamento</div></div>
      <div class="card stat"><div class="label">Veículos disponíveis</div><div class="value">${disp}<span class="muted" style="font-size:18px"> / ${veic.length}</span></div><div class="hint">prontos para alugar</div></div>
      <div class="card stat ok"><div class="label">Recebido no mês</div><div class="value">${brl(recebido)}</div><div class="hint">aluguéis e taxas pagos</div></div>
      <div class="card stat ${totAtraso > 0 ? 'warn' : ''}"><div class="label">Em atraso</div><div class="value">${brl(totAtraso)}</div><div class="hint">${atrasados.length} cobrança(s) vencida(s)</div></div>
    </div>
    <div class="grid two">
      <div><h2 style="margin-bottom:12px">Cobranças em atraso</h2>
        ${tableHTML(['Cliente / veículo', 'Vencimento', 'Valor', ''], atrasados.slice(0, 8).map(linha), 'Nenhuma cobrança em atraso. 👍')}</div>
      <div><h2 style="margin-bottom:12px">Vencem nos próximos 7 dias</h2>
        ${tableHTML(['Cliente / veículo', 'Vencimento', 'Valor', ''], prox.slice(0, 8).map(linha), 'Nada vencendo nos próximos dias.')}</div>
    </div>`;
  bindActs({ pagar: (id) => registrarPagamento(id, route) });
}

// ---------- Clientes ----------
const CLIENTE_FIELDS = [
  { name: 'nome', label: 'Nome completo', required: true, span: true },
  { name: 'cpf', label: 'CPF', required: true, mask: 'cpf', placeholder: '000.000.000-00' },
  { name: 'rg', label: 'RG' },
  { name: 'nacionalidade', label: 'Nacionalidade', default: 'brasileiro(a)' },
  { name: 'estado_civil', label: 'Estado civil', type: 'select', options: ['', 'solteiro(a)', 'casado(a)', 'divorciado(a)', 'viúvo(a)', 'união estável'] },
  { name: 'profissao', label: 'Profissão' },
  { name: 'telefone', label: 'Telefone / WhatsApp', required: true, mask: 'tel', placeholder: '(79) 99999-9999' },
  { name: 'cnh_numero', label: 'Nº da CNH', required: true },
  { name: 'cnh_categoria', label: 'Categoria da CNH', placeholder: 'B' },
  { name: 'cnh_validade', label: 'Validade da CNH', type: 'date' },
  { name: 'email', label: 'E-mail', type: 'email' },
  { name: 'endereco', label: 'Endereço completo', type: 'textarea', span: true },
  { name: 'observacoes', label: 'Observações', type: 'textarea', span: true },
];

async function viewClientes() {
  const rows = await q(sb.from('clientes').select('*').order('nome'));
  const mapa = Object.fromEntries(rows.map((r) => [r.id, r]));
  view().innerHTML = `${pageHead('Clientes', `<button class="btn primary" data-act="novo">${ico('plus')} Novo cliente</button>`)}
    <div class="toolbar"><input id="busca" placeholder="Buscar por nome, CPF ou telefone…" style="max-width:380px"></div>
    <div id="lista">${tableHTML(['Nome', 'CPF', 'Telefone', 'CNH', ''], rows.map((c) => `<tr>
      <td><b>${esc(c.nome)}</b></td><td>${esc(c.cpf)}</td><td>${esc(c.telefone || '')}</td>
      <td>${esc(c.cnh_numero || '')}<div class="sub">${c.cnh_validade ? 'val. ' + fmtDate(c.cnh_validade) : ''}</div></td>
      <td class="actions"><button class="btn small" data-act="editar" data-id="${c.id}">Editar</button>
      <button class="btn small danger" data-act="excluir" data-id="${c.id}">Excluir</button></td></tr>`), 'Nenhum cliente cadastrado ainda.')}</div>`;
  $('#busca').oninput = (e) => {
    const t = e.target.value.toLowerCase();
    view().querySelectorAll('tbody tr').forEach((tr) => { tr.style.display = tr.textContent.toLowerCase().includes(t) ? '' : 'none'; });
  };
  const salvar = (id) => async (d) => {
    if (id) await q(sb.from('clientes').update(d).eq('id', id));
    else await q(sb.from('clientes').insert(d));
    toast('Cliente salvo.', 'ok');
    route();
  };
  bindActs({
    novo: () => modalForm({ title: 'Novo cliente', fields: CLIENTE_FIELDS, onSave: salvar() }),
    editar: (id) => modalForm({ title: 'Editar cliente', fields: CLIENTE_FIELDS, values: mapa[id], onSave: salvar(id) }),
    excluir: async (id) => {
      if (!confirm(`Excluir o cliente ${mapa[id].nome}?`)) return;
      try { await q(sb.from('clientes').delete().eq('id', id)); toast('Cliente excluído.', 'ok'); route(); }
      catch (err) { toast(friendly(err), 'err'); }
    },
  });
}

// ---------- Veículos ----------
const VEICULO_FIELDS = [
  { name: 'marca_modelo', label: 'Marca / modelo', required: true, span: true, placeholder: 'Ex.: Chevrolet Onix 1.0' },
  { name: 'ano', label: 'Ano' },
  { name: 'cor', label: 'Cor' },
  { name: 'placa', label: 'Placa', required: true, mask: 'placa' },
  { name: 'renavam', label: 'Renavam' },
  { name: 'chassi', label: 'Chassi', span: true },
  { name: 'combustivel', label: 'Combustível', type: 'select', options: ['Flex', 'Gasolina', 'Álcool/Etanol'] },
  { name: 'km_atual', label: 'Quilometragem atual', type: 'number' },
  { name: 'status', label: 'Situação', type: 'select', options: [['disponivel', 'Disponível'], ['alugado', 'Alugado'], ['manutencao', 'Em manutenção']] },
  { name: 'observacoes', label: 'Observações', type: 'textarea', span: true },
];
const VSTATUS = { disponivel: ['green', 'Disponível'], alugado: ['amber', 'Alugado'], manutencao: ['gray', 'Manutenção'] };

async function viewVeiculos() {
  const rows = await q(sb.from('veiculos').select('*').order('marca_modelo'));
  const mapa = Object.fromEntries(rows.map((r) => [r.id, r]));
  view().innerHTML = `${pageHead('Veículos', `<button class="btn primary" data-act="novo">${ico('plus')} Novo veículo</button>`)}
    ${tableHTML(['Veículo', 'Placa', 'Combustível', 'Km', 'Situação', ''], rows.map((v) => `<tr>
      <td><b>${esc(v.marca_modelo)}</b><div class="sub">${esc([v.ano, v.cor].filter(Boolean).join(' · '))}</div></td>
      <td>${esc(v.placa)}</td><td>${esc(v.combustivel || '')}</td><td>${Number(v.km_atual || 0).toLocaleString('pt-BR')}</td>
      <td><span class="badge ${VSTATUS[v.status][0]}">${VSTATUS[v.status][1]}</span></td>
      <td class="actions"><button class="btn small" data-act="editar" data-id="${v.id}">Editar</button>
      <button class="btn small danger" data-act="excluir" data-id="${v.id}">Excluir</button></td></tr>`), 'Nenhum veículo cadastrado ainda.')}`;
  const salvar = (id) => async (d) => {
    if (id) await q(sb.from('veiculos').update(d).eq('id', id));
    else await q(sb.from('veiculos').insert(d));
    toast('Veículo salvo.', 'ok');
    route();
  };
  bindActs({
    novo: () => modalForm({ title: 'Novo veículo', fields: VEICULO_FIELDS, values: { status: 'disponivel' }, onSave: salvar() }),
    editar: (id) => modalForm({ title: 'Editar veículo', fields: VEICULO_FIELDS, values: mapa[id], onSave: salvar(id) }),
    excluir: async (id) => {
      if (!confirm(`Excluir o veículo ${mapa[id].marca_modelo} (${mapa[id].placa})?`)) return;
      try { await q(sb.from('veiculos').delete().eq('id', id)); toast('Veículo excluído.', 'ok'); route(); }
      catch (err) { toast(friendly(err), 'err'); }
    },
  });
}

// ---------- Contratos: lista ----------
async function viewContratos() {
  const rows = await q(sb.from('contratos').select('*, clientes(nome), veiculos(marca_modelo, placa)').order('created_at', { ascending: false }));
  view().innerHTML = `${pageHead('Contratos', `<a class="btn primary" href="#/contratos/novo">${ico('plus')} Novo contrato</a>`)}
    ${tableHTML(['Nº', 'Cliente', 'Veículo', 'Início', 'Semanal', 'Situação', ''], rows.map((c) => `<tr>
      <td>#${c.numero}</td><td><b>${esc(c.clientes ? c.clientes.nome : '-')}</b></td>
      <td>${esc(c.veiculos ? c.veiculos.marca_modelo : '-')}<div class="sub">${esc(c.veiculos ? c.veiculos.placa : '')}</div></td>
      <td>${fmtDate(c.data_inicio)}</td><td>${brl(c.valor_semanal)}</td>
      <td><span class="badge ${c.status === 'ativo' ? 'green' : 'gray'}">${c.status === 'ativo' ? 'Ativo' : 'Encerrado'}</span></td>
      <td class="actions"><a class="btn small" href="#/contratos/${c.id}">Detalhes</a>
      <a class="btn small" href="#/contratos/${c.id}/imprimir">${ico('print')} Contrato</a></td></tr>`), 'Nenhum contrato criado ainda.')}`;
}

// ---------- Contratos: novo ----------
async function viewContratoNovo() {
  const [clientes, veiculos, cfg] = await Promise.all([
    q(sb.from('clientes').select('id,nome,cpf').order('nome')),
    q(sb.from('veiculos').select('*').eq('status', 'disponivel').order('marca_modelo')),
    getCfg(),
  ]);
  if (!clientes.length || !veiculos.length) {
    view().innerHTML = `${pageHead('Novo contrato')}<div class="card"><p>Para criar um contrato você precisa de pelo menos
      <b>um cliente</b> e <b>um veículo disponível</b>.</p><div class="form-actions" style="justify-content:flex-start">
      <a class="btn ${clientes.length ? '' : 'primary'}" href="#/clientes">${clientes.length ? '✓ ' : ''}Clientes</a>
      <a class="btn ${veiculos.length ? '' : 'primary'}" href="#/veiculos">${veiculos.length ? '✓ ' : ''}Veículos</a></div></div>`;
    return;
  }
  const v0 = veiculos[0];
  const S = (title, fields, vals = {}) => `<div class="section-title">${title}</div><div class="form-grid">${fields.map((f) => fieldHTML(f, vals[f.name])).join('')}</div>`;
  const F1 = [
    { name: 'cliente_id', label: 'Cliente (locatário)', type: 'select', required: true, options: [['', 'Selecione…'], ...clientes.map((c) => [c.id, `${c.nome} – ${c.cpf}`])] },
    { name: 'veiculo_id', label: 'Veículo', type: 'select', required: true, options: veiculos.map((v) => [v.id, `${v.marca_modelo} – ${v.placa}`]) },
    { name: 'data_inicio', label: 'Data de início / entrega', type: 'date', required: true, default: todayISO() },
    { name: 'km_entrega', label: 'Km na entrega', type: 'number', default: v0.km_atual },
    { name: 'nivel_combustivel', label: 'Combustível na entrega', default: 'Tanque cheio' },
  ];
  const F2 = [
    { name: 'valor_semanal', label: 'Valor semanal (R$)', type: 'number', step: '0.01', required: true, default: cfg.valor_semanal },
    { name: 'dia_pagamento', label: 'Dia do pagamento semanal', type: 'select', options: [['', 'Selecione…'], ...DIAS] },
    { name: 'caucao_valor', label: 'Caução (R$)', type: 'number', step: '0.01', default: cfg.caucao_valor },
    { name: 'periodo_minimo_dias', label: 'Período mínimo (dias)', type: 'number', default: cfg.periodo_minimo_dias },
    { name: 'multa_devolucao_antecipada', label: 'Multa por devolução antecipada (R$)', type: 'number', step: '0.01', default: cfg.multa_devolucao_antecipada },
    { name: 'dias_atraso_rescisao', label: 'Dias de atraso que permitem rescisão', type: 'number', default: cfg.dias_atraso_rescisao },
    { name: 'aviso_previo_dias', label: 'Aviso prévio para encerrar (dias)', type: 'number', default: cfg.aviso_previo_dias },
    { name: 'pix_chave', label: 'Chave PIX', default: cfg.pix_chave },
    { name: 'pix_titular', label: 'Titular do PIX', default: cfg.pix_titular },
  ];
  const F3 = [
    { name: 'km_livre', label: 'Quilometragem livre (sem limite)', type: 'checkbox', default: true, span: true },
    { name: 'km_limite_semana', label: 'Limite de km por semana', type: 'number' },
    { name: 'km_excedente_valor', label: 'Valor por km excedente (R$)', type: 'number', step: '0.01' },
    { name: 'revisao_km', label: 'Revisão a cada (km)', type: 'number', default: cfg.revisao_km },
    { name: 'revisao_meses', label: 'Revisão a cada (meses)', type: 'number', default: cfg.revisao_meses },
  ];
  const F4 = [
    { name: 'tem_seguro', label: 'O veículo possui seguro', type: 'checkbox', span: true },
    { name: 'franquia_seguro', label: 'Franquia do seguro (R$)', type: 'number', step: '0.01', default: cfg.franquia_seguro },
    { name: 'taxa_multa_transito', label: 'Taxa administrativa por multa (R$)', type: 'number', step: '0.01', default: cfg.taxa_multa_transito },
    { name: 'taxa_limpeza_simples', label: 'Taxa de limpeza simples (R$)', type: 'number', step: '0.01', default: cfg.taxa_limpeza_simples },
    { name: 'taxa_limpeza_especial', label: 'Taxa de limpeza especial (R$)', type: 'number', step: '0.01', default: cfg.taxa_limpeza_especial },
  ];
  const F5 = [
    { name: 'condutor_nome', label: 'Condutor adicional – nome' },
    { name: 'condutor_cpf', label: 'Condutor adicional – CPF', mask: 'cpf' },
    { name: 'condutor_cnh', label: 'Condutor adicional – CNH' },
    { name: 'responsavel_nome', label: 'Responsável financeiro – nome' },
    { name: 'responsavel_cpf', label: 'Responsável financeiro – CPF', mask: 'cpf' },
  ];
  const F6 = [{ name: 'observacoes', label: 'Observações / avarias existentes na entrega', type: 'textarea', span: true }];
  const todos = [...F1, ...F2, ...F3, ...F4, ...F5, ...F6];

  view().innerHTML = `${pageHead('Novo contrato', `<a class="btn" href="#/contratos">${ico('back')} Voltar</a>`)}
    <div class="card"><form id="fContrato">
      ${S('Cliente e veículo', F1)}${S('Valores e pagamento', F2)}${S('Quilometragem e manutenção', F3)}
      ${S('Seguro e taxas', F4)}${S('Condutor adicional e responsável financeiro (opcionais)', F5)}${S('Vistoria', F6)}
      <div class="section-title">Cobranças</div>
      <div class="form-grid">
        <label class="check span2"><input type="checkbox" name="gerar" checked> Criar automaticamente as cobranças semanais (e a caução) no controle de pagamentos</label>
        <label class="f">Quantas semanas gerar agora?<input type="number" name="semanas" value="4" min="1" max="52"></label>
      </div>
      <div class="form-error" id="cErr"></div>
      <div class="form-actions"><a class="btn" href="#/contratos">Cancelar</a><button class="btn primary">Salvar e abrir contrato</button></div>
    </form></div>`;
  const form = $('#fContrato');
  form.elements.veiculo_id.onchange = () => {
    const v = veiculos.find((x) => x.id === form.elements.veiculo_id.value);
    if (v) form.elements.km_entrega.value = v.km_atual ?? '';
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('.btn.primary', form);
    btn.disabled = true;
    $('#cErr').textContent = '';
    try {
      const d = readForm(form, todos);
      const rec = await q(sb.from('contratos').insert({ ...d, status: 'ativo' }).select().single());
      await q(sb.from('veiculos').update({ status: 'alugado', km_atual: d.km_entrega ?? undefined }).eq('id', d.veiculo_id));
      if (form.elements.gerar.checked) {
        const semanas = Math.max(1, Math.min(52, parseInt(form.elements.semanas.value, 10) || 4));
        const pags = gerarParcelas(rec.id, d.valor_semanal, d.data_inicio, semanas);
        if (d.caucao_valor) pags.unshift({ contrato_id: rec.id, tipo: 'caucao', descricao: 'Caução', valor: d.caucao_valor, vencimento: d.data_inicio });
        await q(sb.from('pagamentos').insert(pags));
      }
      toast('Contrato criado.', 'ok');
      location.hash = `#/contratos/${rec.id}/imprimir`;
    } catch (err) {
      $('#cErr').textContent = friendly(err);
      btn.disabled = false;
    }
  };
}

// ---------- Contratos: detalhes ----------
async function carregarContrato(id) {
  const c = await q(sb.from('contratos').select('*, clientes(*), veiculos(*)').eq('id', id).single());
  return c;
}

async function viewContratoDetalhe(id) {
  const c = await carregarContrato(id);
  const pags = await q(sb.from('pagamentos').select('*').eq('contrato_id', id).order('vencimento'));
  const mapa = Object.fromEntries(pags.map((p) => [p.id, p]));
  const ativo = c.status === 'ativo';
  const pend = pags.filter((p) => !p.pago_em);
  view().innerHTML = `${pageHead(`Contrato #${c.numero}`, `
      <a class="btn" href="#/contratos">${ico('back')} Voltar</a>
      <a class="btn primary" href="#/contratos/${c.id}/imprimir">${ico('print')} Abrir contrato / imprimir</a>
      ${ativo ? '<button class="btn" data-act="encerrar">Encerrar contrato</button>' : ''}
      <button class="btn danger" data-act="excluir">Excluir</button>`)}
    <div class="card"><div class="kv">
      <div><div class="k">Situação</div><div class="v"><span class="badge ${ativo ? 'green' : 'gray'}">${ativo ? 'Ativo' : 'Encerrado'}</span></div></div>
      <div><div class="k">Cliente</div><div class="v">${esc(c.clientes.nome)}</div></div>
      <div><div class="k">Telefone</div><div class="v">${esc(c.clientes.telefone || '-')}</div></div>
      <div><div class="k">Veículo</div><div class="v">${esc(c.veiculos.marca_modelo)} · ${esc(c.veiculos.placa)}</div></div>
      <div><div class="k">Início</div><div class="v">${fmtDate(c.data_inicio)}</div></div>
      <div><div class="k">${c.data_fim ? 'Encerrado em' : 'Valor semanal'}</div><div class="v">${c.data_fim ? fmtDate(c.data_fim) : brl(c.valor_semanal)}</div></div>
      <div><div class="k">Caução</div><div class="v">${c.caucao_valor ? brl(c.caucao_valor) : '-'}</div></div>
      <div><div class="k">Pagamento</div><div class="v">${esc(c.dia_pagamento || '-')}</div></div>
    </div></div>
    <div class="page-head" style="margin-top:26px"><h2>Pagamentos</h2><div class="actions">
      <button class="btn small" data-act="mais">Gerar +4 semanas</button>
      <button class="btn small" data-act="avulso">${ico('plus')} Cobrança avulsa</button></div></div>
    ${tableHTML(['Descrição', 'Tipo', 'Vencimento', 'Valor', 'Situação', ''], pags.map((p) => `<tr>
      <td>${esc(p.descricao || '-')}</td><td>${esc(TIPO[p.tipo])}</td><td>${fmtDate(p.vencimento)}</td><td>${brl(p.valor)}</td>
      <td>${pbadge(p)}${p.pago_em ? `<div class="sub">em ${fmtDate(p.pago_em)}</div>` : ''}</td>
      <td class="actions">${p.pago_em
        ? `<button class="btn small" data-act="desfazer" data-id="${p.id}">Desfazer</button>`
        : `<button class="btn small" data-act="pagar" data-id="${p.id}">Registrar pagamento</button>`}
        <button class="btn small danger" data-act="delpag" data-id="${p.id}">×</button></td></tr>`), 'Nenhuma cobrança gerada.')}
    ${pend.length ? `<p class="muted" style="margin-top:10px">${pend.length} cobrança(s) em aberto.</p>` : ''}`;

  bindActs({
    pagar: (pid) => registrarPagamento(pid, route),
    desfazer: async (pid) => { await q(sb.from('pagamentos').update({ pago_em: null }).eq('id', pid)); route(); },
    delpag: async (pid) => {
      if (!confirm('Excluir esta cobrança?')) return;
      await q(sb.from('pagamentos').delete().eq('id', pid)); route();
    },
    mais: async () => {
      const semanais = pags.filter((p) => p.tipo === 'semanal');
      const ultima = semanais.length ? semanais[semanais.length - 1].vencimento : addDays(c.data_inicio, -7);
      await q(sb.from('pagamentos').insert(gerarParcelas(c.id, c.valor_semanal, addDays(ultima, 7), 4, semanais.length + 1)));
      toast('4 semanas adicionadas.', 'ok'); route();
    },
    avulso: () => modalForm({
      title: 'Cobrança avulsa', fields: [
        { name: 'tipo', label: 'Tipo', type: 'select', options: [['multa', 'Multa/taxa'], ['outro', 'Outro']] },
        { name: 'descricao', label: 'Descrição', required: true, placeholder: 'Ex.: Multa de trânsito, taxa de limpeza' },
        { name: 'valor', label: 'Valor (R$)', type: 'number', step: '0.01', required: true },
        { name: 'vencimento', label: 'Vencimento', type: 'date', required: true, default: todayISO() },
      ],
      onSave: async (d) => { await q(sb.from('pagamentos').insert({ ...d, contrato_id: c.id })); toast('Cobrança criada.', 'ok'); route(); },
    }),
    encerrar: () => modalForm({
      title: 'Encerrar contrato', submitLabel: 'Encerrar',
      intro: `Confira a vistoria de saída e o tanque cheio. ${c.caucao_valor ? `Lembrete: devolver a caução (${brl(c.caucao_valor)}) em até 10 dias úteis, descontados os débitos.` : ''} Cobranças em aberto continuam na lista de pagamentos.`,
      fields: [
        { name: 'data_fim', label: 'Data da devolução', type: 'date', required: true, default: todayISO() },
        { name: 'km_devolucao', label: 'Km na devolução', type: 'number', default: c.veiculos.km_atual },
      ],
      onSave: async (d) => {
        await q(sb.from('contratos').update({ status: 'encerrado', data_fim: d.data_fim }).eq('id', c.id));
        await q(sb.from('veiculos').update({ status: 'disponivel', km_atual: d.km_devolucao ?? c.veiculos.km_atual }).eq('id', c.veiculo_id));
        toast('Contrato encerrado. Veículo disponível.', 'ok'); route();
      },
    }),
    excluir: async () => {
      if (!confirm('Excluir este contrato e todas as suas cobranças? Isso não pode ser desfeito.')) return;
      try {
        await q(sb.from('contratos').delete().eq('id', c.id));
        if (ativo) await q(sb.from('veiculos').update({ status: 'disponivel' }).eq('id', c.veiculo_id));
        toast('Contrato excluído.', 'ok'); location.hash = '#/contratos';
      } catch (err) { toast(friendly(err), 'err'); }
    },
  });
}

// ---------- Contratos: impressão ----------
async function viewContratoImprimir(id) {
  const [c, cfg] = await Promise.all([carregarContrato(id), getCfg()]);
  view().innerHTML = `<div class="doc-toolbar no-print">
      <a class="btn" href="#/contratos/${id}">${ico('back')} Voltar</a>
      <button class="btn primary" id="btnPrint">${ico('print')} Imprimir / Salvar em PDF</button>
      <span class="muted" style="font-size:13px">Adicione as fotos do carro nos quadros da última página antes de imprimir. Para PDF, escolha “Salvar como PDF” na impressão.</span>
    </div>
    <article class="paper" id="paper">${renderContrato({ c, cli: c.clientes, vei: c.veiculos, loc: cfg })}</article>`;
  $('#btnPrint').onclick = () => window.print();
  document.querySelectorAll('.foto .box').forEach((box) => {
    const input = $('input', box);
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const img = document.createElement('img');
      img.src = URL.createObjectURL(file);
      img.alt = 'Foto do veículo';
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'rm no-print'; rm.textContent = 'Remover';
      rm.onclick = () => { img.remove(); rm.remove(); $('label', box).style.display = ''; input.value = ''; };
      $('label', box).style.display = 'none';
      box.append(img, rm);
    };
  });
}

// ---------- Pagamentos ----------
let filtroPag = 'abertos';
async function viewPagamentos() {
  const pags = await q(sb.from('pagamentos').select('*, contratos(id, numero, clientes(nome), veiculos(placa, marca_modelo))').order('vencimento'));
  const lista = pags.filter((p) => {
    const s = pstatus(p);
    if (filtroPag === 'abertos') return s !== 'pago';
    if (filtroPag === 'atrasados') return s === 'atrasado';
    if (filtroPag === 'pagos') return s === 'pago';
    return true;
  });
  if (filtroPag === 'pagos') lista.reverse();
  const tab = (k, l) => `<button class="${filtroPag === k ? 'on' : ''}" data-tab="${k}">${l}</button>`;
  const total = lista.reduce((s, p) => s + Number(p.valor), 0);
  view().innerHTML = `${pageHead('Pagamentos')}
    <div class="toolbar"><div class="tabs">${tab('abertos', 'Em aberto')}${tab('atrasados', 'Atrasados')}${tab('pagos', 'Pagos')}${tab('todos', 'Todos')}</div>
      <span class="muted">${lista.length} item(ns) · ${brl(total)}</span></div>
    ${tableHTML(['Cliente / veículo', 'Descrição', 'Vencimento', 'Valor', 'Situação', ''], lista.map((p) => {
      const c = p.contratos || {};
      return `<tr><td><b>${esc(c.clientes ? c.clientes.nome : '-')}</b><div class="sub">${esc(c.veiculos ? c.veiculos.marca_modelo + ' · ' + c.veiculos.placa : '')}</div></td>
        <td>${esc(p.descricao || TIPO[p.tipo])}<div class="sub">${esc(TIPO[p.tipo])}</div></td><td>${fmtDate(p.vencimento)}</td><td>${brl(p.valor)}</td>
        <td>${pbadge(p)}${p.pago_em ? `<div class="sub">em ${fmtDate(p.pago_em)}</div>` : ''}</td>
        <td class="actions">${p.pago_em ? '' : `<button class="btn small" data-act="pagar" data-id="${p.id}">Registrar pagamento</button>`}
        ${c.id ? `<a class="btn small" href="#/contratos/${c.id}">Contrato</a>` : ''}</td></tr>`;
    }), 'Nada por aqui.')}`;
  view().querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { filtroPag = b.dataset.tab; route(); }; });
  bindActs({ pagar: (id) => registrarPagamento(id, route) });
}

// ---------- Configurações ----------
const LOC_FIELDS = [
  { name: 'nome', label: 'Nome da empresa', required: true, span: true },
  { name: 'doc', label: 'CNPJ ou CPF' },
  { name: 'telefone', label: 'Telefone / WhatsApp', mask: 'tel' },
  { name: 'endereco', label: 'Endereço da empresa', span: true },
  { name: 'representante', label: 'Representante (quem assina)' },
  { name: 'rep_cpf', label: 'CPF do representante', mask: 'cpf' },
  { name: 'pix_chave', label: 'Chave PIX para recebimento' },
  { name: 'pix_titular', label: 'Titular do PIX' },
];
const PAD_FIELDS = [
  { name: 'valor_semanal', label: 'Valor semanal padrão (R$)', type: 'number', step: '0.01' },
  { name: 'caucao_valor', label: 'Caução padrão (R$)', type: 'number', step: '0.01' },
  { name: 'periodo_minimo_dias', label: 'Período mínimo (dias)', type: 'number' },
  { name: 'multa_devolucao_antecipada', label: 'Multa por devolução antecipada (R$)', type: 'number', step: '0.01' },
  { name: 'dias_atraso_rescisao', label: 'Dias de atraso para rescisão', type: 'number' },
  { name: 'aviso_previo_dias', label: 'Aviso prévio (dias)', type: 'number' },
  { name: 'revisao_km', label: 'Revisão a cada (km)', type: 'number' },
  { name: 'revisao_meses', label: 'Revisão a cada (meses)', type: 'number' },
  { name: 'franquia_seguro', label: 'Franquia do seguro (R$)', type: 'number', step: '0.01' },
  { name: 'taxa_multa_transito', label: 'Taxa por multa de trânsito (R$)', type: 'number', step: '0.01' },
  { name: 'taxa_limpeza_simples', label: 'Limpeza simples (R$)', type: 'number', step: '0.01' },
  { name: 'taxa_limpeza_especial', label: 'Limpeza especial (R$)', type: 'number', step: '0.01' },
];

async function viewConfig() {
  const cfg = await getCfg(true);
  view().innerHTML = `${pageHead('Configurações')}
    <div class="card"><h2>Dados da locadora</h2><p class="muted" style="margin-top:-6px">Aparecem no contrato.</p>
      <form id="fLoc"><div class="form-grid">${LOC_FIELDS.map((f) => fieldHTML(f, cfg[f.name])).join('')}</div>
      <div class="form-actions"><button class="btn primary">Salvar dados</button></div></form></div>
    <div class="card"><h2>Valores padrão do contrato</h2><p class="muted" style="margin-top:-6px">Preenchem automaticamente os novos contratos (você pode mudar em cada um).</p>
      <form id="fPad"><div class="form-grid three">${PAD_FIELDS.map((f) => fieldHTML(f, cfg[f.name])).join('')}</div>
      <div class="form-actions"><button class="btn primary">Salvar padrões</button></div></form></div>
    <div class="card"><h2>Alterar senha</h2>
      <form id="fSenha"><div class="form-grid">
        <label class="f">Nova senha<input type="password" name="s1" minlength="8" required autocomplete="new-password"></label>
        <label class="f">Repita a nova senha<input type="password" name="s2" minlength="8" required autocomplete="new-password"></label></div>
      <div class="form-error" id="sErr"></div>
      <div class="form-actions"><button class="btn primary">Alterar senha</button></div></form></div>
    <div class="card"><h2>Backup dos dados</h2><p class="muted" style="margin-top:-6px">Baixa um arquivo com clientes, veículos, contratos e pagamentos. Guarde em local seguro (contém dados pessoais).</p>
      <button class="btn" id="btnBackup">Baixar backup (JSON)</button></div>`;
  const salvarCfg = (fields, form) => async (e) => {
    e.preventDefault();
    try {
      const novo = { ...cfgCache, ...readForm(form, fields) };
      await q(sb.from('configuracoes').upsert({ chave: 'config', valor: novo }));
      cfgCache = { ...DEFAULTS, ...novo };
      toast('Configurações salvas.', 'ok');
    } catch (err) { toast(friendly(err), 'err'); }
  };
  $('#fLoc').onsubmit = salvarCfg(LOC_FIELDS, $('#fLoc'));
  $('#fPad').onsubmit = salvarCfg(PAD_FIELDS, $('#fPad'));
  $('#fSenha').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    $('#sErr').textContent = '';
    if (f.s1.value !== f.s2.value) { $('#sErr').textContent = 'As senhas não conferem.'; return; }
    const { error } = await sb.auth.updateUser({ password: f.s1.value });
    if (error) { $('#sErr').textContent = error.message; return; }
    f.reset();
    toast('Senha alterada com sucesso.', 'ok');
  };
  $('#btnBackup').onclick = async () => {
    try {
      const [clientes, veiculos, contratos, pagamentos] = await Promise.all(
        ['clientes', 'veiculos', 'contratos', 'pagamentos'].map((t) => q(sb.from(t).select('*')))
      );
      const blob = new Blob([JSON.stringify({ gerado_em: new Date().toISOString(), clientes, veiculos, contratos, pagamentos }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `backup-ds-locacoes-${todayISO()}.json`;
      a.click();
    } catch (err) { toast(friendly(err), 'err'); }
  };
}

// ---------- Início ----------
async function boot() {
  if (!CFG.SUPABASE_URL || CFG.SUPABASE_URL.includes('COLE_AQUI') || !CFG.SUPABASE_ANON_KEY || CFG.SUPABASE_ANON_KEY.includes('COLE_AQUI')) {
    renderSetup();
    return;
  }
  sb = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  sb.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_OUT') { user = null; renderLogin(); } });
  const { data } = await sb.auth.getSession();
  if (data && data.session) { user = data.session.user; startApp(); }
  else renderLogin();
}
boot();
