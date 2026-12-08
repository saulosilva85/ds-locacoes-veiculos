// Funções utilitárias

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const brl = (n) =>
  Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const num = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export const fmtDate = (d) => {
  if (!d) return '';
  const [y, m, dd] = String(d).slice(0, 10).split('-');
  return `${dd}/${m}/${y}`;
};

const pad = (n) => String(n).padStart(2, '0');
export const todayISO = () => {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
};
export const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const monthStartISO = () => {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-01`;
};

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const dataPorExtenso = (iso) => {
  if (!iso) return '____ de ______________________ de ________';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
};

// ---------- Número por extenso (pt-BR) ----------
const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function ate999(n) {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const parts = [];
  if (c) parts.push(C[c]);
  if (r) {
    if (r < 20) parts.push(U[r]);
    else {
      const d = Math.floor(r / 10);
      const u = r % 10;
      parts.push(D[d] + (u ? ' e ' + U[u] : ''));
    }
  }
  return parts.join(' e ');
}

export function inteiroExtenso(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const mi = Math.floor(n / 1e6);
  const mil = Math.floor((n % 1e6) / 1000);
  const r = n % 1000;
  const partes = [];
  if (mi) partes.push({ t: ate999(mi) + (mi === 1 ? ' milhão' : ' milhões'), v: mi * 1e6 });
  if (mil) partes.push({ t: mil === 1 ? 'mil' : ate999(mil) + ' mil', v: mil * 1000 });
  if (r) partes.push({ t: ate999(r), v: r });
  let out = partes[0].t;
  for (let i = 1; i < partes.length; i++) {
    const ultimo = i === partes.length - 1;
    const v = partes[i].v;
    out += (ultimo && (v < 100 || v % 100 === 0) ? ' e ' : ' ') + partes[i].t;
  }
  return out;
}

export function reaisExtenso(v) {
  v = Math.round(Number(v || 0) * 100) / 100;
  const reais = Math.floor(v);
  const cent = Math.round((v - reais) * 100);
  const partes = [];
  if (reais > 0) partes.push(`${inteiroExtenso(reais)} ${reais === 1 ? 'real' : 'reais'}`);
  if (cent > 0) partes.push(`${inteiroExtenso(cent)} ${cent === 1 ? 'centavo' : 'centavos'}`);
  return partes.length ? partes.join(' e ') : 'zero reais';
}

// ---------- Máscaras ----------
export function maskCPF(v) {
  const d = String(v).replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}
export function maskTel(v) {
  const d = String(v).replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
export function maskPlaca(v) {
  return String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

// ---------- Toast ----------
export function toast(msg, tipo = '') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = 'toasts';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}
