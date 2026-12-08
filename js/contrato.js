// Modelo do contrato de locação. Gera o HTML já preenchido com os dados do cadastro.
import { esc, brl, fmtDate, dataPorExtenso, inteiroExtenso, reaisExtenso } from './util.js';

export const FOTO_LABELS = [
  'FRENTE', 'TRASEIRA', 'LATERAL ESQUERDA', 'LATERAL DIREITA', 'INTERIOR (BANCOS)', 'PAINEL (KM E COMBUSTÍVEL)',
];

const has = (v) => v !== null && v !== undefined && String(v).trim() !== '';

export function renderContrato({ c, cli, vei, loc }) {
  loc = loc || {};
  cli = cli || {};
  vei = vei || {};

  // valor preenchido (em destaque) ou linha em branco
  const F = (v, n = 22) => (has(v) ? `<span class="fv">${esc(v)}</span>` : '_'.repeat(n));
  const money = (v) => (has(v) ? `<span class="fv">${brl(v)}</span>` : 'R$ ____________');
  const moneyExt = (v) =>
    has(v)
      ? `<span class="fv">${brl(v)} (${reaisExtenso(v)})</span>`
      : 'R$ ____________ (______________________________)';
  const dias = (v) => (has(v) ? `<span class="fv">${esc(v)} (${inteiroExtenso(v)})</span>` : '______ (____)');
  const chk = (b) => (b ? '( <b>X</b> )' : '(&nbsp;&nbsp;&nbsp;)');
  const cl = (t) => `<div class="cl">${t}</div>`;
  const it = (n, html) => `<p><b class="n">${n}</b> ${html}</p>`;

  const semanal = Number(c.valor_semanal || 0);
  const mensalMedio = Math.round(((semanal * 52) / 12) * 100) / 100;
  const diario = Math.round((semanal / 7) * 100) / 100;

  const dia = c.dia_pagamento;
  const diaTxt = has(dia)
    ? `${/-feira$/.test(dia) ? 'toda' : 'todo'} <span class="fv">${esc(dia)}</span>`
    : 'todo(a) ______________-feira';

  const comb = String(vei.combustivel || '').toLowerCase();
  const combLinha = `${chk(/á?lcool|etanol/.test(comb) && !/flex/.test(comb))} Álcool/Etanol &nbsp;&nbsp; ${chk(/gasolina/.test(comb) && !/flex/.test(comb))} Gasolina &nbsp;&nbsp; ${chk(/flex/.test(comb))} Flex`;

  const linhaTabela = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;

  const condutorTxt = has(c.condutor_nome)
    ? `${chk(false)} Não há &nbsp;&nbsp; ${chk(true)} Nome: ${F(c.condutor_nome)} CPF: ${F(c.condutor_cpf, 14)} CNH: ${F(c.condutor_cnh, 14)}`
    : `${chk(true)} Não há &nbsp;&nbsp; ${chk(false)} Nome: ______________________________ CPF: ________________ CNH: ________________`;

  const kmTxt = `${chk(c.km_livre)} livre, sem limite &nbsp;&nbsp; ${chk(!c.km_livre)} limitada a ${
    !c.km_livre && has(c.km_limite_semana) ? `<span class="fv">${esc(c.km_limite_semana)}</span>` : '______'
  } km por semana`;

  const seguroTxt = `${chk(c.tem_seguro)} mantém seguro do veículo, com franquia de ${
    c.tem_seguro ? money(c.franquia_seguro) : 'R$ ____________'
  } a ser paga pelo(a) LOCATÁRIO(A) em qualquer sinistro em que haja culpa dele(a) &nbsp;&nbsp; ${chk(!c.tem_seguro)} não mantém seguro do veículo`;

  const html = [];

  html.push(`<img class="doc-logo" src="assets/logo-print.png" alt="DS Locações de Veículos">`);
  html.push(`<h1 class="doc-title">Contrato de Locação de Veículo Automotor</h1>`);
  if (c.numero) html.push(`<p style="text-align:center;font-size:9.5pt;margin-bottom:4mm">Contrato nº ${esc(c.numero)}</p>`);

  html.push(cl('IDENTIFICAÇÃO DAS PARTES'));
  html.push(
    `<p><b>LOCADORA:</b> ${F(loc.nome || 'DS LOCAÇÕES DE VEÍCULOS')}, inscrita no CNPJ/CPF nº ${F(loc.doc)}, com sede/endereço na ${F(loc.endereco, 40)}, neste ato representada por ${F(loc.representante)}, CPF nº ${F(loc.rep_cpf, 16)}, telefone/WhatsApp ${F(loc.telefone, 16)}, doravante denominada simplesmente LOCADORA.</p>`
  );
  html.push(
    `<p><b>LOCATÁRIO(A):</b> ${F(cli.nome, 40)}, nacionalidade ${F(cli.nacionalidade, 14)}, estado civil ${F(cli.estado_civil, 14)}, profissão ${F(cli.profissao, 14)}, CPF nº ${F(cli.cpf, 16)}, RG nº ${F(cli.rg, 16)}, CNH nº ${F(cli.cnh_numero, 16)} (categoria ${F(cli.cnh_categoria, 4)}, validade ${F(fmtDate(cli.cnh_validade), 10)}), residente e domiciliado(a) na ${F(cli.endereco, 40)}, telefone/WhatsApp ${F(cli.telefone, 16)}, doravante denominado(a) simplesmente LOCATÁRIO(A).</p>`
  );
  html.push(`<p>As partes acima identificadas têm entre si justo e contratado o presente Contrato de Locação de Veículo, que se regerá pelas cláusulas e condições a seguir.</p>`);

  // 1
  html.push(cl('CLÁUSULA 1ª – DO OBJETO'));
  html.push(it('1.1', 'O presente contrato tem por objeto a locação do veículo descrito abaixo, de propriedade da LOCADORA, para uso exclusivo do(a) LOCATÁRIO(A) em suas atividades profissionais lícitas.'));
  html.push(`<table class="dados"><tbody>
    ${linhaTabela('Marca / Modelo', F(vei.marca_modelo, 30))}
    ${linhaTabela('Ano / Cor', `${F(vei.ano, 8)} / ${F(vei.cor, 14)}`)}
    ${linhaTabela('Placa', F(vei.placa, 14))}
    ${linhaTabela('Renavam', F(vei.renavam, 20))}
    ${linhaTabela('Chassi', F(vei.chassi, 24))}
    ${linhaTabela('Combustível', combLinha)}
    ${linhaTabela('Quilometragem na entrega', has(c.km_entrega) ? `<span class="fv">${Number(c.km_entrega).toLocaleString('pt-BR')} km</span>` : '__________________ km')}
    ${linhaTabela('Nível de combustível na entrega', F(c.nivel_combustivel, 24))}
  </tbody></table>`);
  html.push(it('1.2', 'O veículo é entregue ao(à) LOCATÁRIO(A) limpo, com o tanque cheio, em perfeito estado de conservação e funcionamento, com todos os equipamentos e documentos exigidos por lei, conforme Termo de Vistoria e fotos do ANEXO I, que fazem parte integrante deste contrato e foram conferidos e aceitos pelo(a) LOCATÁRIO(A) no ato da entrega.'));
  html.push(it('1.3', 'Acompanham o veículo: documento (CRLV), chave reserva, estepe, macaco, chave de roda e triângulo de sinalização, salvo se indicado de forma diversa no Termo de Vistoria. O(A) LOCATÁRIO(A) não poderá retirar nenhum desses itens do veículo.'));

  // 2
  html.push(cl('CLÁUSULA 2ª – DOS DOCUMENTOS E DA ANÁLISE CADASTRAL'));
  html.push(it('2.1', 'Para a assinatura deste contrato, o(a) LOCATÁRIO(A) apresenta, em original, CNH válida, RG e CPF, além de comprovante de residência atualizado, e autoriza a LOCADORA a manter cópia desses documentos e fotografia do(a) LOCATÁRIO(A) em seus arquivos.'));
  html.push(it('2.2', 'O(A) LOCATÁRIO(A) autoriza a LOCADORA a realizar análise cadastral e consultas a órgãos de proteção ao crédito (como SPC e Serasa) a qualquer momento. A LOCADORA poderá recusar a locação ou rescindir o contrato se houver risco identificado ou informação falsa.'));
  html.push(it('2.3', 'Somente o(a) LOCATÁRIO(A) poderá conduzir o veículo, salvo condutor adicional previamente aprovado pela LOCADORA e identificado por escrito no campo abaixo. O(A) LOCATÁRIO(A) responde integralmente pelos atos do condutor adicional.'));
  html.push(`<p><b>Condutor adicional autorizado:</b> ${condutorTxt}</p>`);

  // 3
  html.push(cl('CLÁUSULA 3ª – DO PRAZO'));
  html.push(it('3.1', `O presente contrato é celebrado por prazo indeterminado, com início em ${has(c.data_inicio) ? `<span class="fv">${fmtDate(c.data_inicio)}</span>` : '____/____/________'}, e período mínimo de ${dias(c.periodo_minimo_dias)} dias.`));
  html.push(it('3.2', `A devolução do veículo antes do período mínimo sujeita o(a) LOCATÁRIO(A) ao pagamento de multa de ${money(c.multa_devolucao_antecipada)}, salvo se a rescisão decorrer de culpa da LOCADORA.`));

  // 4
  html.push(cl('CLÁUSULA 4ª – DO VALOR E DA FORMA DE PAGAMENTO'));
  html.push(it('4.1', `Pela locação do veículo, o(a) LOCATÁRIO(A) pagará à LOCADORA o valor de <span class="fv">${brl(semanal)} (${reaisExtenso(semanal)})</span> por semana, o que equivale ao valor mensal médio de <span class="fv">${brl(mensalMedio)} (${reaisExtenso(mensalMedio)})</span>, calculado pela média de 52 semanas por ano divididas em 12 meses. A cobrança efetiva é sempre semanal.`));
  html.push(it('4.2', `O pagamento semanal deverá ser realizado de forma antecipada, até ${diaTxt} de cada semana, por meio de PIX para a chave ${F(c.pix_chave, 28)}, em nome de ${F(c.pix_titular, 28)}, ou outra forma previamente combinada por escrito.`));
  html.push(it('4.3', `O primeiro pagamento será realizado no ato da entrega do veículo, em ${has(c.data_inicio) ? `<span class="fv">${fmtDate(c.data_inicio)}</span>` : '____/____/________'}.`));
  html.push(it('4.4', 'O atraso no pagamento de qualquer parcela sujeitará o(a) LOCATÁRIO(A) a multa de 2% (dois por cento) sobre o valor da parcela em atraso, acrescida de juros de mora de 1% (um por cento) ao mês, calculados proporcionalmente aos dias de atraso.'));
  html.push(it('4.5', `O atraso superior a ${dias(c.dias_atraso_rescisao)} dias no pagamento de qualquer parcela autoriza a LOCADORA a rescindir imediatamente este contrato e a retomar o veículo, sem necessidade de notificação prévia, sem prejuízo da cobrança dos valores em aberto.`));
  html.push(it('4.6', 'O pagamento da parcela semanal não depende do faturamento ou dos ganhos do(a) LOCATÁRIO(A), sendo devido integralmente mesmo que o veículo permaneça parado por escolha ou culpa do(a) LOCATÁRIO(A).'));
  html.push(it('4.7', 'O valor da locação poderá ser reajustado mediante comunicação prévia por escrito (inclusive por WhatsApp) com antecedência mínima de 30 (trinta) dias. Se o(a) LOCATÁRIO(A) não concordar com o novo valor, poderá encerrar o contrato sem multa, devolvendo o veículo nos termos da Cláusula 11ª.'));
  html.push(it('4.8', 'Os débitos decorrentes deste contrato (aluguel, multas, indenizações, despesas reembolsáveis e demais valores) serão cobrados mesmo que apurados após o encerramento da locação, e o recibo do último pagamento não significa quitação de débitos futuramente apurados.'));

  // 5
  html.push(cl('CLÁUSULA 5ª – DA CAUÇÃO E DO RESPONSÁVEL FINANCEIRO'));
  html.push(it('5.1', `Para garantia do cumprimento das obrigações deste contrato, o(a) LOCATÁRIO(A) entrega à LOCADORA, neste ato, o valor de ${moneyExt(c.caucao_valor)} a título de caução, sem incidência de juros ou correção.`));
  html.push(it('5.2', 'A caução não se confunde com aluguel antecipado nem limita a responsabilidade do(a) LOCATÁRIO(A). A LOCADORA poderá utilizá-la para quitar parcelas em atraso, multas de trânsito, danos ao veículo, falta de combustível, taxas de limpeza e quaisquer outros débitos, ficando o(a) LOCATÁRIO(A) obrigado(a) a complementá-la em caso de utilização durante a vigência do contrato.'));
  html.push(it('5.3', 'A caução, ou o saldo remanescente, será devolvida em até 10 (dez) dias úteis contados da devolução do veículo e da conferência da vistoria de saída, por PIX para conta de titularidade do(a) LOCATÁRIO(A), descontados os débitos existentes. Multas e débitos apurados posteriormente permanecem de responsabilidade do(a) LOCATÁRIO(A) e poderão ser cobrados mesmo após a devolução da caução.'));
  html.push(it('5.4', 'Quando indicado ao final deste contrato, o(a) RESPONSÁVEL FINANCEIRO(A) assume, como devedor(a) solidário(a), com renúncia ao benefício de ordem, todos os débitos decorrentes deste contrato, caso o(a) LOCATÁRIO(A) não os pague.'));

  // 6
  html.push(cl('CLÁUSULA 6ª – DO USO DO VEÍCULO'));
  html.push(it('6.1', 'O veículo será utilizado com zelo e de acordo com as normas de trânsito. O(A) LOCATÁRIO(A) é o(a) único(a) responsável por sua guarda, não podendo emprestá-lo, cedê-lo, sublocá-lo ou permitir que seja conduzido por terceiros não autorizados na Cláusula 2ª.'));
  html.push(it('6.2', 'O(A) LOCATÁRIO(A) declara possuir CNH válida e na categoria adequada, bem como estar apto(a) e regular para o exercício de sua atividade profissional, comprometendo-se a manter tais condições durante toda a vigência do contrato. A perda, suspensão ou vencimento do direito de dirigir deve ser comunicada imediatamente à LOCADORA e autoriza a rescisão do contrato.'));
  html.push(it('6.3', 'É expressamente proibido: (a) dirigir sob efeito de álcool ou substâncias entorpecentes, ou recusar-se a realizar teste de embriaguez solicitado pelas autoridades; (b) transportar cargas ilícitas, sem nota fiscal, explosivos ou inflamáveis, ou exceder a capacidade de passageiros ou de carga do veículo; (c) participar de corridas, “rachas” ou competições; (d) trafegar em praias, dunas, areia, mangues, estradas não liberadas ao trânsito ou em locais alagados; (e) transportar crianças sem os dispositivos de retenção adequados; (f) circular com luz de advertência de óleo ou de temperatura acesa no painel; (g) adulterar ou violar hodômetro, lacres ou equipamentos do veículo; (h) deixar o veículo com a chave na ignição, destravado ou em local ermo; (i) realizar modificações mecânicas ou estéticas, instalar películas, adesivos ou equipamentos sem autorização da LOCADORA; (j) levar o veículo para fora do estado de Sergipe sem autorização prévia da LOCADORA e do território nacional em nenhuma hipótese.'));
  html.push(it('6.4', 'A LOCADORA poderá instalar rastreador e equipamento de telemetria no veículo, o que é autorizado pelo(a) LOCATÁRIO(A), para fins de localização, segurança, verificação de quilometragem e de mau uso. É proibido remover, bloquear ou danificar o equipamento. Em caso de inadimplência, uso indevido ou suspeita de apropriação do veículo, a LOCADORA poderá bloquear a partida do veículo quando ele estiver parado e em local seguro.'));
  html.push(it('6.5', 'A LOCADORA poderá, mediante aviso prévio, inspecionar o veículo a qualquer momento, devendo o(a) LOCATÁRIO(A) apresentá-lo no local e horário indicados.'));

  // 7
  html.push(cl('CLÁUSULA 7ª – DA QUILOMETRAGEM'));
  html.push(it('7.1', `Quilometragem: ${kmTxt}.`));
  html.push(it('7.2', `Se houver limite, cada km excedente será cobrado a ${!c.km_livre && has(c.km_excedente_valor) ? money(c.km_excedente_valor) : 'R$ ________'} e apurado semanalmente pelo hodômetro e pela telemetria, sem acúmulo de saldo de uma semana para a outra. A violação ou quebra do hodômetro por culpa do(a) LOCATÁRIO(A) autoriza a LOCADORA a cobrar, por estimativa, a média de 200 (duzentos) km por dia de locação.`));

  // 8
  html.push(cl('CLÁUSULA 8ª – DAS DESPESAS, MANUTENÇÃO E CONSERVAÇÃO'));
  html.push(it('8.1', 'Correm por conta do(a) LOCATÁRIO(A): combustível, lavagem e limpeza, calibragem e troca de pneus por avaria, reposição de itens de uso (palhetas, lâmpadas, fusíveis), pedágios, tags, estacionamentos, taxas ambientais e quaisquer despesas decorrentes do uso diário do veículo.'));
  html.push(it('8.2', 'Correm por conta da LOCADORA: IPVA, licenciamento anual e as revisões periódicas conforme o manual do fabricante.'));
  html.push(it('8.3', `O(A) LOCATÁRIO(A) deverá apresentar o veículo para revisão no local, dia e horário indicados pela LOCADORA, a cada ${has(c.revisao_km) ? `<span class="fv">${esc(c.revisao_km)}</span>` : '______'} km ou ${has(c.revisao_meses) ? `<span class="fv">${esc(c.revisao_meses)}</span>` : '______'} meses, o que ocorrer primeiro. É proibido realizar reparos, trocas de peças ou serviços no veículo sem autorização prévia da LOCADORA, salvo emergência devidamente comprovada.`));
  html.push(it('8.4', 'Em caso de defeito mecânico ou elétrico, o(a) LOCATÁRIO(A) deverá comunicar a LOCADORA imediatamente e parar de utilizar o veículo se houver risco. Se o defeito não decorrer de mau uso, negligência ou falta de revisão, a LOCADORA providenciará o reparo e o aluguel semanal será suspenso proporcionalmente aos dias em que o veículo permanecer indisponível por período superior a 48 (quarenta e oito) horas.'));
  html.push(it('8.5', 'Correm por conta do(a) LOCATÁRIO(A), além do aluguel: danos decorrentes de mau uso ou negligência; despesas com reboque quando o chamado decorrer de acidente, uso inadequado ou falta de combustível; apreensão do veículo, incluindo pátio, taxas e honorários de despachante ou advogado; segunda via de chave, documentos ou placas perdidos ou extraviados.'));

  // 9
  html.push(cl('CLÁUSULA 9ª – DAS MULTAS E INFRAÇÕES DE TRÂNSITO'));
  html.push(it('9.1', 'O(A) LOCATÁRIO(A) é o(a) único(a) responsável por todas as multas, pontuações e penalidades de trânsito ocorridas durante o período em que o veículo estiver em sua posse, ainda que a notificação chegue em data posterior ao término do contrato.'));
  html.push(it('9.2', 'A LOCADORA indicará o(a) LOCATÁRIO(A) como condutor infrator junto aos órgãos de trânsito, nos termos do art. 257 do Código de Trânsito Brasileiro, e o(a) LOCATÁRIO(A) se compromete a fornecer imediatamente os documentos necessários. A falta de colaboração obriga o(a) LOCATÁRIO(A) a arcar com a multa e seus acréscimos legais.'));
  html.push(it('9.3', `As multas pagas pela LOCADORA serão reembolsadas pelo(a) LOCATÁRIO(A) em até 7 (sete) dias, acrescidas de taxa administrativa de ${money(c.taxa_multa_transito)} por infração, podendo ser descontadas da caução. Se o(a) LOCATÁRIO(A) recorrer e o recurso for provido, a LOCADORA restituirá o valor após o órgão de trânsito devolvê-lo.`));

  // 10
  html.push(cl('CLÁUSULA 10ª – DOS ACIDENTES, FURTO, ROUBO E SEGURO'));
  html.push(it('10.1', 'Em caso de acidente de trânsito, colisão ou qualquer outro sinistro envolvendo o veículo, o(a) LOCATÁRIO(A) fica expressamente <b>PROIBIDO(A) de se evadir do local</b>, devendo permanecer no local do fato até a chegada das autoridades competentes, prestar socorro às vítimas, se houver, e acionar os serviços de emergência (SAMU 192, Polícia Militar 190 e/ou órgão de trânsito local).'));
  html.push(it('10.2', 'O(A) LOCATÁRIO(A) deverá, ainda: (a) comunicar a LOCADORA imediatamente, por telefone ou WhatsApp, e em qualquer caso em até 6 (seis) horas; (b) registrar o Boletim de Ocorrência no prazo máximo de 24 (vinte e quatro) horas; (c) fotografar o local, o veículo e os veículos envolvidos, bem como colher dados e contato dos demais envolvidos e de testemunhas; (d) não assumir culpa nem realizar acordos verbais ou financeiros com terceiros sem autorização da LOCADORA.'));
  html.push(it('10.3', 'A evasão do local do acidente, a omissão de socorro ou a falta de comunicação imediata à LOCADORA constituem infração gravíssima deste contrato, ensejam a rescisão imediata e tornam o(a) LOCATÁRIO(A) integralmente responsável por todos os danos causados ao veículo da LOCADORA e a terceiros, sem prejuízo das sanções civis e penais cabíveis.'));
  html.push(it('10.4', `Os danos causados ao veículo, aos bens ou às pessoas em decorrência de acidente por culpa do(a) LOCATÁRIO(A), inclusive os decorrentes de embriaguez, uso de entorpecentes ou descumprimento deste contrato, serão de responsabilidade exclusiva do(a) LOCATÁRIO(A), que arcará com o custo integral do conserto e dos lucros cessantes da LOCADORA pelo tempo em que o veículo ficar parado para reparo, calculados com base no valor diário da locação (${brl(semanal)} ÷ 7 = ${brl(diario)}).`));
  html.push(it('10.5', 'Em caso de furto ou roubo, o(a) LOCATÁRIO(A) deverá registrar Boletim de Ocorrência imediatamente e comunicar a LOCADORA em até 2 (duas) horas após o fato. Constatada negligência (veículo deixado destravado, chave deixada no veículo, entrega a terceiros etc.), o(a) LOCATÁRIO(A) responderá pelos prejuízos.'));
  html.push(it('10.6', 'Em caso de perda total, furto ou roubo por culpa do(a) LOCATÁRIO(A), este(a) ressarcirá a LOCADORA pelo valor de mercado do veículo (Tabela FIPE vigente à época do fato), acrescido de IPVA e licenciamento proporcionais, deduzido o valor eventualmente pago pela seguradora.'));
  html.push(it('10.7', `A LOCADORA: ${seguroTxt}. O(A) LOCATÁRIO(A) perde qualquer benefício decorrente do seguro, respondendo integralmente pelos prejuízos, se o sinistro ocorrer em razão de embriaguez, uso de entorpecentes, condução por pessoa não autorizada ou não habilitada, ou por descumprimento dos prazos e deveres da cláusula 10.2.`));
  html.push(it('10.8', 'Durante o período em que o veículo estiver parado em razão de acidente, avaria por mau uso, apreensão por infração ou qualquer ato imputável ao(à) LOCATÁRIO(A), a locação continuará sendo devida.'));

  // 11
  html.push(cl('CLÁUSULA 11ª – DA DEVOLUÇÃO DO VEÍCULO E DO COMBUSTÍVEL'));
  html.push(it('11.1', 'Ao término do contrato, por qualquer motivo, o(a) LOCATÁRIO(A) deverá devolver o veículo no endereço da LOCADORA ou em outro local por ela indicado, no mesmo estado de conservação, limpeza e funcionamento em que o recebeu, conforme o ANEXO I, ressalvado o desgaste natural decorrente do uso normal, juntamente com documentos, chaves e acessórios. A devolução só é válida quando o veículo for expressamente recebido pela LOCADORA.'));
  html.push(it('11.2', 'O veículo deverá ser devolvido com o <b>TANQUE CHEIO</b>, com o mesmo tipo de combustível (álcool/etanol ou gasolina) indicado neste contrato.'));
  html.push(it('11.3', 'Caso o veículo seja devolvido com o tanque abaixo do nível exigido, a LOCADORA realizará o abastecimento e cobrará do(a) LOCATÁRIO(A) o valor correspondente ao combustível faltante, podendo descontá-lo da caução.'));
  html.push(it('11.4', `Se o veículo for devolvido sujo, a LOCADORA cobrará taxa de limpeza de ${money(c.taxa_limpeza_simples)} (limpeza simples) ou ${money(c.taxa_limpeza_especial)} (limpeza especial, em casos de lama, areia, odores fortes, pelos de animais ou sujeira excessiva).`));
  html.push(it('11.5', 'No ato da devolução será realizada nova vistoria, comparada às fotos e ao Termo de Vistoria do ANEXO I. Os danos e avarias constatados que não constem na vistoria de entrega serão de responsabilidade do(a) LOCATÁRIO(A), que deverá ressarcir a LOCADORA pelo valor do reparo.'));
  html.push(it('11.6', `A não devolução do veículo na data acordada ou após a rescisão sujeitará o(a) LOCATÁRIO(A) ao pagamento de aluguel proporcional diário (${brl(semanal)} ÷ 7 = ${brl(diario)}) por dia de atraso. O atraso superior a 24 (vinte e quatro) horas, após notificação, poderá caracterizar apropriação indébita, autorizando a LOCADORA a adotar as medidas cíveis e criminais cabíveis, inclusive busca e apreensão e reintegração de posse, com todas as despesas por conta do(a) LOCATÁRIO(A).`));

  // 12
  html.push(cl('CLÁUSULA 12ª – DA RESCISÃO'));
  html.push(it('12.1', `Cumprido o período mínimo da cláusula 3.1, qualquer das partes poderá encerrar este contrato, sem ônus, mediante aviso prévio por escrito (inclusive por WhatsApp) com antecedência mínima de ${dias(c.aviso_previo_dias)} dias.`));
  html.push(it('12.2', 'Se o(a) LOCATÁRIO(A) optar por encerrar o contrato, deverá devolver o veículo na data combinada, com o <b>tanque cheio</b>, limpo e nas condições previstas na Cláusula 11ª, e estar com todos os pagamentos e multas quitados.'));
  html.push(it('12.3', 'A LOCADORA poderá rescindir o contrato imediatamente, sem aviso prévio, nos casos de: (a) atraso de pagamento nos termos da cláusula 4.5; (b) uso do veículo em desacordo com este contrato; (c) empréstimo ou sublocação a terceiros; (d) evasão do local de acidente; (e) condução sob efeito de álcool ou drogas; (f) suspensão, cassação ou vencimento da CNH; (g) falsidade de informações ou documentos apresentados; (h) uso do veículo para prática de atos ilícitos; (i) apreensão do veículo por qualquer autoridade; (j) retirada ou bloqueio do rastreador.'));
  html.push(it('12.4', 'Havendo rescisão por culpa do(a) LOCATÁRIO(A), fica ele(a) obrigado(a) a devolver o veículo imediatamente no local indicado pela LOCADORA, sob pena de busca e apreensão.'));

  // 13..15
  html.push(cl('CLÁUSULA 13ª – DA NATUREZA DO CONTRATO'));
  html.push(it('13.1', 'Este contrato tem natureza exclusivamente civil/comercial de locação de bem móvel. Não existe entre as partes qualquer vínculo empregatício, societário ou de representação. O(A) LOCATÁRIO(A) atua de forma autônoma e é responsável por seus ganhos, tributos, contribuições previdenciárias e demais obrigações decorrentes de sua atividade profissional, não possuindo a LOCADORA qualquer ingerência ou responsabilidade sobre tais relações.'));

  html.push(cl('CLÁUSULA 14ª – DISPOSIÇÕES GERAIS'));
  html.push(it('14.1', 'O(A) LOCATÁRIO(A) declara ter lido, compreendido e concordado com todas as cláusulas deste contrato, bem como ter vistoriado o veículo e recebido em perfeitas condições, conforme o ANEXO I.'));
  html.push(it('14.2', 'Qualquer alteração deste contrato deverá ser feita por escrito e assinada por ambas as partes, ou confirmada por mensagem de WhatsApp. A tolerância de uma parte quanto ao descumprimento de qualquer cláusula não implica renúncia ou novação.'));
  html.push(it('14.3', 'O(A) LOCATÁRIO(A) autoriza a LOCADORA a utilizar seus dados pessoais, inclusive localização do veículo, para fins de execução deste contrato, cobrança e cumprimento de obrigações legais, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018).'));
  html.push(it('14.4', 'As partes reconhecem este contrato, assinado por duas testemunhas, como título executivo extrajudicial quanto às obrigações de pagar quantia certa nele previstas, e reconhecem a validade de assinatura eletrônica, se utilizada.'));
  html.push(it('14.5', 'Este contrato poderá ser assinado em duas vias de igual teor, ficando uma com cada parte.'));

  html.push(cl('CLÁUSULA 15ª – DO FORO'));
  html.push('<p>As partes elegem o foro da Comarca de Aracaju/SE para dirimir quaisquer dúvidas ou litígios decorrentes deste contrato, com renúncia a qualquer outro, por mais privilegiado que seja.</p>');

  html.push(`<p class="data-local">Aracaju/SE, ${has(c.data_inicio) ? `<span class="fv">${dataPorExtenso(c.data_inicio)}</span>` : '____ de ______________________ de ________'}.</p>`);

  html.push(`<div class="assinaturas">
    <div class="ass">${esc(loc.nome || 'DS LOCAÇÕES DE VEÍCULOS')}<small>LOCADORA</small></div>
    <div class="ass">${has(cli.nome) ? esc(cli.nome) : 'LOCATÁRIO(A)'}<small>LOCATÁRIO(A)${has(cli.cpf) ? ' – CPF ' + esc(cli.cpf) : ''}</small></div>
    <div class="ass">RESPONSÁVEL FINANCEIRO(A) (se houver)<small>Nome: ${F(c.responsavel_nome, 16)} CPF: ${F(c.responsavel_cpf, 12)}</small></div>
    <div class="ass vazio"></div>
    <div class="ass">TESTEMUNHA 1<small>Nome: _______________ CPF: ___________</small></div>
    <div class="ass">TESTEMUNHA 2<small>Nome: _______________ CPF: ___________</small></div>
  </div>`);

  // ANEXO I – última página
  html.push(`<section class="anexo">
    <h2>ANEXO I – TERMO DE VISTORIA FOTOGRÁFICA</h2>
    <p class="linha">Veículo: ${F(vei.marca_modelo, 18)} &nbsp; Placa: ${F(vei.placa, 8)} &nbsp; Data: ${has(c.data_inicio) ? `<span class="fv">${fmtDate(c.data_inicio)}</span>` : '____/____/________'} &nbsp; Km: ${has(c.km_entrega) ? `<span class="fv">${Number(c.km_entrega).toLocaleString('pt-BR')}</span>` : '________'} &nbsp; Combustível: ${F(c.nivel_combustivel, 12)}</p>
    <p class="nota">As fotos abaixo registram o estado do veículo no momento da ENTREGA ao(à) LOCATÁRIO(A). Na DEVOLUÇÃO, o veículo deverá estar nas mesmas condições, ressalvado o desgaste natural.</p>
    <div class="fotos">
      ${FOTO_LABELS.map(
        (l, i) => `<div class="foto"><div class="rot">${l}</div><div class="box" data-slot="${i}"><label>＋ Clique para adicionar a foto<input type="file" accept="image/*"></label></div></div>`
      ).join('')}
    </div>
    <p style="margin-top:3mm;font-size:9.5pt;text-align:left"><b>Observações / avarias existentes na entrega:</b> ${has(c.observacoes) ? esc(c.observacoes) : '______________________________________________________________'}</p>
    <div class="assinaturas" style="margin-top:6mm">
      <div class="ass">LOCADORA – ${esc(loc.nome || 'DS Locações de Veículos')}</div>
      <div class="ass">LOCATÁRIO(A)</div>
    </div>
  </section>`);

  return html.join('\n');
}
