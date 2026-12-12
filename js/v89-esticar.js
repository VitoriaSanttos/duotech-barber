/* ═══════════════════════════════════════════════
   v89-esticar.js · Esticar o horário na agenda (visão Dia)
   - Puxe a barrinha de baixo do agendamento para baixo (ou para cima)
     para aumentar ou diminuir o tempo. Ex.: 10:00–10:30 vira 10:00–11:00.
   - Encaixa de 5 em 5 minutos, mínimo 10 minutos.
   - Funciona no mouse e no celular (no celular é só tocar na barrinha e arrastar).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const ALTURA_SLOT = 22, PASSO = 10, ENCAIXE = 5, MIN = 10, ZONA = 10;   // v110: 22px = 10 min, igual ao agenda.js
const PX_MIN = ALTURA_SLOT / PASSO;
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const idDoEvento = el => ((el.getAttribute('onclick') || '').match(/agendaAbrir\('([^']+)'\)/) || [])[1];
const pode = x => x && !['concluido', 'finalizado', 'faltou', 'cancelado'].includes(x.status);

let E = null, SUPRIMIR = false;

function naBarra(el, py){ const r = el.getBoundingClientRect(); return py >= r.bottom - ZONA && py <= r.bottom + 2; }
function itemDe(el){ const R = window.AGENDA_REAL; return R && R.porId && R.porId[idDoEvento(el)]; }

function comecar(el, x, py){
  const r = el.getBoundingClientRect();
  const etiqueta = document.createElement('div');
  Object.assign(etiqueta.style, { position: 'fixed', zIndex: 10000, background: '#111', color: '#fff', padding: '4px 8px', borderRadius: '8px',
    fontSize: '.78rem', pointerEvents: 'none', whiteSpace: 'nowrap' });
  document.body.appendChild(etiqueta);
  E = { el, x, py0: py, h0: r.height, fim: x.fim, etiqueta, altOrig: el.style.height };
  el.classList.add('esticando');
  document.body.style.userSelect = 'none'; document.body.style.cursor = 'ns-resize';
  mexer(py, r.left + r.width / 2);
}
function mexer(py, px){
  if (!E) return;
  const dMin = Math.round(((py - E.py0) / PX_MIN) / ENCAIXE) * ENCAIXE;
  let fim = E.x.fim + dMin;
  fim = Math.max(E.x.ini + MIN, Math.min(fim, 23 * 60 + 55));
  E.fim = fim;
  E.el.style.height = Math.max((fim - E.x.ini) * PX_MIN - 3, 20) + 'px';
  const dur = fim - E.x.ini;
  E.etiqueta.textContent = `${hhmm(E.x.ini)} – ${hhmm(fim)} · ${dur} min`;
  const r = E.el.getBoundingClientRect();
  E.etiqueta.style.left = ((px || r.left) + 12) + 'px'; E.etiqueta.style.top = (r.bottom - 8) + 'px';
  const w = document.querySelector('.ag-dia-wrap');
  if (w) { const wr = w.getBoundingClientRect(); if (py > wr.bottom - 40) w.scrollTop += 10; else if (py < wr.top + 40) w.scrollTop -= 10; }
}
function desfazer(){ if (!E) return; E.el.style.height = E.altOrig; fechar(); }
function fechar(){ if (!E) return; E.etiqueta.remove(); E.el.classList.remove('esticando'); document.body.style.userSelect = ''; document.body.style.cursor = ''; E = null; }

async function soltar(){
  if (!E) return;
  const { x, fim } = E;
  SUPRIMIR = true; setTimeout(() => { SUPRIMIR = false; }, 400);
  if (fim === x.fim) { desfazer(); return; }
  const R = window.AGENDA_REAL || {};
  const choque = (R.itens || []).filter(o => o.id !== x.id && o.data === x.data && (o.barbeiro || '') === (x.barbeiro || '')
    && !['cancelado', 'faltou'].includes(o.status) && o.ini < fim && x.ini < o.fim);
  const bloq = (R.bloqueios || []).filter(b => b.data === x.data && (!b.barbeiro || b.barbeiro === x.barbeiro) && b.ini < fim && x.ini < b.fim);
  let msg = `${x.cliente} (${x.servico})\n\nDe: ${hhmm(x.ini)} – ${hhmm(x.fim)}\nPara: ${hhmm(x.ini)} – ${hhmm(fim)} (${fim - x.ini} min)`;
  if (choque.length) msg += `\n\nAtenção: vai encostar em ${choque.map(o => `${o.cliente} (${hhmm(o.ini)})`).join(', ')}.`;
  if (bloq.length) msg += `\n\nAtenção: entra num horário bloqueado${bloq[0].motivo ? ' (' + bloq[0].motivo + ')' : ''}.`;
  if (!confirm(msg + '\n\nConfirmar?')) { desfazer(); return; }
  fechar();
  try {
    const ini = new Date(x.raw.inicio);
    const novoFim = new Date(ini.getTime() + (fim - x.ini) * 60000).toISOString();
    const { error } = await (await Equipe.sb()).from('agendamentos').update({ fim: novoFim }).eq('id', x.id);
    if (error) throw error;
    DB.toast(`${x.cliente}: agora até ${hhmm(fim)}`, 'sucesso');
    navegar('agenda');
  } catch (e) { DB.toast('Não consegui mudar o horário: ' + (e.message || e), 'erro', 6000); navegar('agenda'); }
}

/* mouse: a fase de captura roda antes do "arrastar" (v63), então a barrinha não move o cliente */
document.addEventListener('pointerdown', ev => {
  if (ev.pointerType === 'touch' || ev.button !== 0) return;
  const el = ev.target.closest('.ag-dia .ag-ev'); if (!el || !naBarra(el, ev.clientY)) return;
  const x = itemDe(el); if (!pode(x)) return;
  ev.stopPropagation(); ev.preventDefault();
  comecar(el, x, ev.clientY);
}, true);
document.addEventListener('pointermove', ev => {
  if (E) { mexer(ev.clientY, ev.clientX); return; }
  if (ev.pointerType === 'touch') return;
  const el = ev.target.closest && ev.target.closest('.ag-dia .ag-ev');
  if (el) el.style.cursor = naBarra(el, ev.clientY) && pode(itemDe(el)) ? 'ns-resize' : '';
}, true);
document.addEventListener('pointerup', ev => { if (E) { ev.stopPropagation(); soltar(); } }, true);

/* celular: tocar na barrinha e arrastar (sem precisar segurar) */
document.addEventListener('touchstart', ev => {
  if (ev.touches.length !== 1) return;
  const t = ev.touches[0];
  const el = ev.target.closest('.ag-dia .ag-ev'); if (!el || !naBarra(el, t.clientY - 4)) return;
  const x = itemDe(el); if (!pode(x)) return;
  ev.stopPropagation();
  comecar(el, x, t.clientY);
}, { capture: true, passive: true });
document.addEventListener('touchmove', ev => { if (!E) return; ev.preventDefault(); ev.stopPropagation(); const t = ev.touches[0]; mexer(t.clientY, t.clientX); }, { capture: true, passive: false });
document.addEventListener('touchend', ev => { if (E) { ev.stopPropagation(); soltar(); } }, true);
document.addEventListener('touchcancel', () => desfazer(), true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && E) desfazer(); });
document.addEventListener('click', ev => { if (SUPRIMIR && ev.target.closest('.ag-dia')) { ev.stopPropagation(); ev.preventDefault(); } }, true);

/* a barrinha (aparece embaixo de cada horário) */
const st = document.createElement('style');
st.textContent = `.ag-dia .ag-ev::after{content:'';position:absolute;left:50%;bottom:2px;width:26px;height:4px;margin-left:-13px;border-radius:3px;background:currentColor;opacity:.25;pointer-events:none}
.ag-dia .ag-ev:hover::after{opacity:.55}
@media (pointer:coarse){.ag-dia .ag-ev::after{width:34px;height:5px;margin-left:-17px;opacity:.4}}
.ag-dia .ag-ev.esticando{z-index:6;outline:2px dashed var(--accent,#c9a227);outline-offset:1px;transition:none}`;
document.head.appendChild(st);
})();
