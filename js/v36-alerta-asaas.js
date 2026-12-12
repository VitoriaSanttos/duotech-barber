/* ═══════════════════════════════════════════════
   v36-alerta-asaas.js · alerta permanente de renovações para trazer ao Asaas
   Mostra uma faixa fixa (todas as telas), um número no menu "Passar para o Asaas" e um aviso no Início
   com quem vence nos próximos 7 dias (ou já venceu) e ainda não pagou pelo Asaas.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, dataBR, rpc, REAL } = V15;
if (!REAL) return;
let A = null;
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

function calcular(d){
  const hoje = d.hoje, lim = somaDias(hoje, 7);
  const pend = d.itens.filter(x => !x.pago_asaas && !x.cashpag && x.vence && x.vence <= lim);
  const vencidos = pend.filter(x => x.vence < hoje), hojeL = pend.filter(x => x.vence === hoje);
  const semLink = pend.filter(x => !x.tem_asaas);
  const aguardando = pend.filter(x => x.tem_asaas);
  return { hoje, pend, vencidos, hojeL, semLink, aguardando,
    total: d.itens.filter(x => !x.pago_asaas && !x.cashpag).length };
}
function texto(a){
  if (!a.pend.length) return a.total ? `Nenhuma renovação nos próximos 7 dias. Faltam ${a.total} assinantes para trazer ao Asaas.` : 'Todos os assinantes já pagam pelo Asaas.';
  const p = [];
  if (a.vencidos.length) p.push(`${a.vencidos.length} vencido(s)`);
  if (a.hojeL.length) p.push(`${a.hojeL.length} vence(m) hoje`);
  const prox = a.pend.length - a.vencidos.length - a.hojeL.length;
  if (prox) p.push(`${prox} nos próximos 7 dias`);
  return `${a.pend.length} renovação(ões) para trazer ao Asaas: ${p.join(', ')}. ${a.semLink.length ? a.semLink.length + ' ainda sem link enviado.' : ''}`;
}
function faixa(){
  let el = document.getElementById('alertaAsaas');
  if (!el) {
    if (!document.getElementById('alertaAsaasCss')) {
      const st = document.createElement('style'); st.id = 'alertaAsaasCss';
      st.textContent = '#alertaAsaas{position:fixed;left:246px;bottom:16px;z-index:120;max-width:330px;padding:10px 34px 10px 14px;border-radius:12px;font-size:.78rem;font-weight:700;line-height:1.3;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35);cursor:pointer}'
        + '#alertaAsaas a{color:#fff;text-decoration:none}#alertaAsaas button{position:absolute;right:6px;top:4px;background:none;border:0;color:#fff;font-size:1.1rem;line-height:1;cursor:pointer;opacity:.85}'
        + '@media(max-width:900px){#alertaAsaas{left:10px;right:10px;max-width:none;bottom:74px}}';
      document.head.appendChild(st);
    }
    el = document.createElement('div'); el.id = 'alertaAsaas';
    el.onclick = e => { if (e.target.closest('button')) return; navegar('asaasmig'); };
    document.body.appendChild(el); }
  if (!A) { el.style.display = 'none'; return; }
  const urg = A.vencidos.length + A.hojeL.length > 0;
  const assina = new Date().toDateString() + '|' + A.pend.length;
  let fechado = false; try { fechado = localStorage.getItem('tp_alerta_asaas_off') === assina; } catch (_) {}
  el.style.display = (A.pend.length || A.total) && !fechado ? '' : 'none';
  el.style.background = A.pend.length ? (urg ? '#c0392b' : '#b8860b') : '#2b2b2b';
  el.innerHTML = `<i class="bi bi-arrow-left-right"></i> ${esc(texto(A))}<button type="button" aria-label="Fechar aviso" title="Fechar (volta amanhã ou se mudar)">&times;</button>`;
  el.querySelector('button').onclick = () => { try { localStorage.setItem('tp_alerta_asaas_off', assina); } catch (_) {} el.style.display = 'none'; };
  document.querySelectorAll('[data-nav="asaasmig"]').forEach(a => {
    let b = a.querySelector('.am-badge');
    if (!A.pend.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'am-badge'; b.style.cssText = 'background:#e74c3c;color:#fff;border-radius:10px;font-size:.68rem;font-weight:800;padding:1px 7px;margin-left:6px'; a.appendChild(b); }
    b.textContent = A.pend.length;
  });
}
async function atualizar(){
  try { A = calcular(await rpc('migracao_assinantes')); } catch (_) { return; }
  faixa();
}
window.ALERTA_ASAAS = { atualizar, get(){ return A; } };

/* aviso no Início, com os nomes de quem vence primeiro */
const origInicio = TELAS.inicio;
if (typeof origInicio === 'function') TELAS.inicio = (p) => {
  const r = origInicio(p);
  const juntar = async h => {
    if (typeof h !== 'string') return h;
    await atualizar();
    if (!A || !A.pend.length) return h;
    const lista = A.pend.slice(0, 6).map(x => `<div class="v15-rank"><div><strong>${esc(x.cliente)}</strong><small>${esc(x.plano)} · vence ${esc(dataBR(x.vence))}${x.tem_asaas ? ' · link enviado' : ' · falta enviar o link'}</small></div></div>`).join('');
    return `<div class="section-box" style="border-left:4px solid #c0392b"><div class="box-tit"><i class="bi bi-bell"></i> Renovações para trazer ao Asaas</div>
      <p class="text-sm" style="margin:0 0 8px">${esc(texto(A))}</p>${lista}
      <button class="btn-topo primario" style="margin-top:8px" onclick="navegar('asaasmig')">Abrir "Passar para o Asaas"</button></div>` + h;
  };
  return r && r.then ? r.then(juntar) : juntar(r);
};
setTimeout(atualizar, 2500); setInterval(atualizar, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
})();
