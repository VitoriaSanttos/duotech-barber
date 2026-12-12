/* ═══════════════════════════════════════════════
   v15-base.js · ajudantes das telas da versão 15
   (Clube Gold, Financeiro, Contas, Visão do dia, Relatórios,
    Comissões, Clube de pontos, Meta, Lucro real, Preço justo,
    Reajuste, Frequência)
═══════════════════════════════════════════════ */
(function(){
'use strict';
const esc = DB.esc, moeda = DB.moeda;
const REAL = !CONFIG.MODO_DEMO;
const FORMAS = { dinheiro:'Dinheiro', pix:'Pix', cartao_credito:'Crédito', cartao_debito:'Débito', asaas:'Asaas', cashpag:'CashPag', boleto:'Boleto', plano:'Plano', cortesia:'Cortesia', outros:'Outros' };
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const sb = () => Equipe.sb();

const hojeISO = () => { const d = new Date(Date.now() - 3 * 36e5); return d.toISOString().slice(0, 10); };
const mesAtual = () => hojeISO().slice(0, 7);
const somaMes = (m, n) => { const [a, b] = m.split('-').map(Number); const d = new Date(a, b - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const nomeMes = m => { const [a, b] = m.split('-').map(Number); return `${MESES[b - 1]} de ${a}`; };
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const dataBR = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit' }) : '—';
const dataLonga = d => new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { weekday:'short', day:'2-digit', month:'short' });
const num = v => Number(v || 0);
const numBR = v => Number(String(v ?? '').trim().replace(/\./g, '').replace(',', '.'));
const pct = v => v == null ? '—' : String(Number(v).toFixed(1)).replace('.', ',') + '%';
const primeiro = n => String(n || '').trim().split(' ')[0];
const per = n => ({ 2: 'bimestre', 3: 'trimestre', 6: 'semestre', 12: 'ano' })[Number(n)] || 'mês';

async function rpc(fn, args){
  const { data, error } = await (await sb()).rpc(fn, args || {});
  if (error) throw error;
  return data;
}
async function acao(fn, args, btn, ok){
  if (btn) btn.disabled = true;
  try {
    const data = await rpc(fn, args);
    if (data && data.erro) { DB.toast(data.erro, 'aviso', 5500); if (btn) btn.disabled = false; return null; }
    if (ok) DB.toast(ok, 'sucesso');
    return data || {};
  } catch(e){ DB.toast(erro(e), 'erro', 5500); if (btn) btn.disabled = false; return null; }
}
async function funcao(nome, corpo, btn){
  if (btn) btn.disabled = true;
  try {
    const cli = await sb();
    // v69: manda o login junto de forma explícita (sem isso algumas funções respondiam "Entre no painel primeiro")
    let headers = {};
    try { const { data: ss } = await cli.auth.getSession(); if (ss && ss.session && ss.session.access_token) headers = { Authorization: 'Bearer ' + ss.session.access_token }; } catch(_){}
    const { data, error } = await cli.functions.invoke(nome, { body: corpo, headers });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); if (j && j.erro) msg = j.erro; } catch(_){}
      throw new Error(msg);
    }
    if (data && data.erro) { DB.toast(data.erro, 'aviso', 6500); if (btn) btn.disabled = false; return null; }
    return data || {};
  } catch(e){ DB.toast(erro(e), 'erro', 6500); if (btn) btn.disabled = false; return null; }
}
function erro(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if (/Só o administrador/.test(m)) return 'Só o administrador da barbearia pode ver isto.';
  if (/Could not find the function|does not exist/i.test(m)) return 'Falta rodar o SQL da versão 15 no Supabase.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet.';
  return window.erroEquipe ? erroEquipe(e) : (m || 'Erro inesperado.');
}
/* tela que depende do banco: carrega e desenha, com mensagem amigável se falhar */
function tela(nome, carregar, desenhar){
  if (!REAL) return `<div class="section-box v15-demo"><i class="bi bi-info-circle"></i> <b>${esc(nome)}</b> usa os números de verdade da barbearia.
    Entre com o login da barbearia para ver. <br><small>Na demonstração, use o painel de exemplo enviado pela DuoTech.</small></div>`;
  return (async () => {
    let d;
    try { d = await carregar(); }
    catch(e){ return `<div class="section-box v15-demo"><i class="bi bi-exclamation-triangle"></i> Não foi possível abrir <b>${esc(nome)}</b>.<br><small>${esc(erro(e))}</small></div>`; }
    try { return desenhar(d); }
    catch(e){ console.error(e); return `<div class="section-box">Erro ao montar a tela: ${esc(e.message)}</div>`; }
  })();
}
function janela(titulo, corpo, larga){
  let o = document.getElementById('modal-v15');
  if (!o) { o = document.createElement('div'); o.className = 'overlay'; o.id = 'modal-v15'; document.body.appendChild(o); }
  o.innerHTML = `<div class="modal${larga ? ' v15-larga' : ''}"><div class="modal-topo"><h3>${titulo}</h3><button class="btn-fechar" onclick="fecharModal('modal-v15')" aria-label="Fechar">×</button></div>${corpo}</div>`;
  _abrirModal('modal-v15');
}
const fechar = () => fecharModal('modal-v15');
const kpi = (rot, val, sub, cls) => `<div class="v14-kpi ${cls || ''}"><span>${rot}</span><b>${val}</b>${sub ? (Array.isArray(sub) ? sub : [sub]).map(s => `<small>${s}</small>`).join('') : ''}</div>`;
const wa = (num, msg) => num ? `<a class="v14-wa" href="${DB.linkWa(msg, num)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="bi bi-whatsapp"></i></a>` : '';
const vazio = t => `<p class="text-sm text-muted v15-vazio"><i class="bi bi-check2-circle"></i> ${t}</p>`;
const abas = (tela, atual, itens) => `<div class="v15-abas" role="tablist">${itens.map(([k, t, n]) =>
  `<button role="tab" class="${k === atual ? 'ativo' : ''}" aria-selected="${k === atual}" onclick="navegar('${tela}',{aba:'${k}'})">${t}${n ? ` <em>${n}</em>` : ''}</button>`).join('')}</div>`;
const seletorMes = (tela, mes, extra) => `<div class="v15-mes">
  <button aria-label="Mês anterior" onclick="navegar('${tela}',Object.assign({mes:'${somaMes(mes, -1)}'},${extra || '{}'}))"><i class="bi bi-chevron-left"></i></button>
  <strong>${maiuscula(nomeMes(mes))}</strong>
  <button aria-label="Próximo mês" onclick="navegar('${tela}',Object.assign({mes:'${somaMes(mes, 1)}'},${extra || '{}'}))"><i class="bi bi-chevron-right"></i></button></div>`;
/* barras simples: lista [{rot, val, destaque}] */
function barras(lista, opc = {}){
  const max = Math.max(...lista.map(x => num(x.val)), 1);
  return `<div class="v15-barras${opc.densas ? ' densas' : ''}">${lista.map(x => `<div class="v15-bar${x.destaque ? ' destaque' : ''}" title="${esc(x.rot)}: ${moeda(x.val)}">
    <i style="height:${Math.max(num(x.val) / max * 100, num(x.val) > 0 ? 3 : 0)}%"></i><span>${esc(x.rot)}</span></div>`).join('')}</div>`;
}
/* linhas com barra horizontal: [{rot, val, sub}] */
function ranking(lista, fmt = moeda){
  const max = Math.max(...lista.map(x => num(x.val)), 1);
  return lista.length ? lista.map(x => `<div class="v15-rank"><div><strong>${esc(x.rot)}</strong>${x.sub ? `<small>${x.sub}</small>` : ''}</div>
    <div class="v15-rank-v"><div class="v14-barra"><i style="width:${num(x.val) / max * 100}%"></i></div><b>${fmt(x.val)}</b></div></div>`).join('') : vazio('Nada neste período.');
}
function baixarCSV(nome, linhas){
  const txt = linhas.map(l => l.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

window.V15 = { esc, moeda, REAL, FORMAS, hojeISO, mesAtual, somaMes, nomeMes, dataBR, dataLonga, num, numBR, pct, primeiro, per,
  rpc, acao, funcao, erro, tela, janela, fechar, kpi, wa, vazio, abas, seletorMes, barras, ranking, baixarCSV };

Object.assign(TITULOS, {
  planos:'Clube Gold', financeiro:'Financeiro', contas:'Contas a pagar e receber', visao:'Visão do dia', relatorios:'Relatórios',
  comissoes:'Equipe e comissões', fidelidade:'Clube de pontos', meta:'Meta com propósito', lucro:'Lucro real', precojusto:'Preço justo',
  reajuste:'Reajuste', frequencia:'Frequência',
});
})();
