/* ═══════════════════════════════════════════════
   pedido-status.js · versão 21 (app e site)
   Linha do tempo do pedido da loja, como em loja online:
   Pedido feito → Aceito → Separado/Pronto → Saiu para entrega → Entregue
═══════════════════════════════════════════════ */
(function(){
'use strict';
const FUSO = 'America/Sao_Paulo';
const quando = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: FUSO }).replace(',', ' ·') : '';
const diaTxt = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) : '';
const ORDEM = ['novo', 'aceito', 'separado', 'saiu', 'entregue'];

function passos(p){
  const ent = p.entrega === 'entrega';
  const L = [['novo', 'Pedido feito', p.criado_em, 'bi-receipt'], ['aceito', 'Aceito pela barbearia', p.aceito_em, 'bi-hand-thumbs-up'],
    ['separado', ent ? 'Pedido separado' : 'Pronto para retirar', p.separado_em, 'bi-box-seam']];
  if (ent) L.push(['saiu', 'Saiu para entrega', p.saiu_em, 'bi-truck']);
  L.push(['entregue', ent ? 'Entregue' : 'Retirado', p.entregue_em, 'bi-check2-circle']);
  return L;
}
function html(p, moeda, esc){
  if (p.status === 'cancelado') return `<div class="ps ps-cancel"><i class="bi bi-x-circle"></i> Pedido cancelado</div>`;
  const atual = ORDEM.indexOf(p.status), L = passos(p);
  return `<ol class="ps">${L.map(([k, t, em, ic]) => { const i = ORDEM.indexOf(k), feito = i <= atual, agora = i === atual;
    return `<li class="${feito ? 'ok' : ''} ${agora ? 'agora' : ''}"><span class="ps-bola"><i class="bi ${feito ? (agora && k !== 'entregue' ? ic : 'bi-check-lg') : ic}"></i></span>
      <span class="ps-tx"><b>${t}</b>${feito && em ? `<small>${quando(em)}</small>` : !feito && k === 'saiu' && p.dia ? `<small>previsto: ${diaTxt(p.dia)}</small>` : ''}</span></li>`; }).join('')}</ol>
    ${p.entrega === 'entrega' ? `<p class="ps-end"><i class="bi bi-geo-alt"></i> ${esc(p.endereco || '')}${p.cidade ? ' · ' + esc(p.cidade) : ''}${p.dia ? `<br><i class="bi bi-calendar3"></i> Entrega: ${diaTxt(p.dia)}` : ''}</p>` : ''}`;
}
const aberto = p => ['novo', 'aceito', 'separado', 'saiu'].includes(p.status);
window.PEDIDO_STATUS = { html, aberto, diaTxt };
})();
