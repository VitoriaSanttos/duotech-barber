/* ═══════════════════════════════════════════════
   v63-arrastar.js · Arrastar cliente na agenda (visão Dia)
   - Computador: clique, segure e arraste o horário para outra coluna (outro barbeiro)
     ou para outro horário na mesma coluna. Solta e confirma.
   - Celular: segure o horário por meio segundo até ele "levantar" e arraste.
   - Encaixa de 10 em 10 minutos. Avisa se bater com outro cliente ou bloqueio.
   - Não arrasta atendimento finalizado ou falta.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const ALTURA_SLOT = 22, PASSO = 10, ENCAIXE = 10;   // v110: mesmo tamanho da grade do agenda.js (22px = 10 min)
const PX_MIN = ALTURA_SLOT / PASSO;
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const idDoEvento = el => ((el.getAttribute('onclick') || '').match(/agendaAbrir\('([^']+)'\)/) || [])[1];
const infoColuna = col => {
  const m = (col.getAttribute('onclick') || '').match(/agendaClicarHorario\(event,'([^']*)','([^']+)',(\d+)\)/);
  return m ? { barb: m[1], dia: m[2], horaIni: Number(m[3]) } : null;
};
const nomeBarb = id => { try { const b = obterBarbeiros().find(x => x.id === id); return b ? b.nome : 'Sem preferência'; } catch (_) { return ''; } };
const pode = x => x && !['concluido', 'finalizado', 'faltou', 'cancelado'].includes(x.status);

let D = null, SUPRIMIR = false;

function iniciar(ev, x, alvo, px, py){
  const r = alvo.getBoundingClientRect();
  const fantasma = alvo.cloneNode(true);
  fantasma.removeAttribute('onclick');
  Object.assign(fantasma.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
    zIndex: 9999, opacity: '.88', pointerEvents: 'none', boxShadow: '0 10px 28px rgba(0,0,0,.35)', transform: 'scale(1.03)', transition: 'none' });
  document.body.appendChild(fantasma);
  alvo.style.opacity = '.3';
  const marca = document.createElement('div');
  Object.assign(marca.style, { position: 'absolute', left: '3px', right: '3px', border: '2px dashed var(--accent,#c9a227)', borderRadius: '8px',
    background: 'rgba(201,162,39,.12)', zIndex: 5, pointerEvents: 'none', display: 'none' });
  const etiqueta = document.createElement('div');
  Object.assign(etiqueta.style, { position: 'fixed', zIndex: 10000, background: '#111', color: '#fff', padding: '4px 8px', borderRadius: '8px',
    fontSize: '.78rem', pointerEvents: 'none', whiteSpace: 'nowrap' });
  document.body.appendChild(etiqueta);
  D = { x, alvo, fantasma, marca, etiqueta, dx: px - r.left, dy: py - r.top, dur: x.fim - x.ini, destino: null, ativo: true };
  document.body.style.userSelect = 'none';
  mover(px, py);
}

function mover(px, py){
  if (!D) return;
  D.fantasma.style.left = (px - D.dx) + 'px';
  D.fantasma.style.top = (py - D.dy) + 'px';
  // descobre a coluna embaixo do dedo/mouse
  D.fantasma.style.display = 'none';
  const sob = document.elementFromPoint(px, py);
  D.fantasma.style.display = '';
  const col = sob && sob.closest('.ag-col');
  const info = col && infoColuna(col);
  if (!info) { D.destino = null; D.marca.style.display = 'none'; D.etiqueta.style.display = 'none'; return; }
  const topo = py - D.dy - col.getBoundingClientRect().top;
  let ini = info.horaIni * 60 + Math.round(topo / PX_MIN / ENCAIXE) * ENCAIXE;
  ini = Math.max(info.horaIni * 60, Math.min(ini, 23 * 60 + 50 - D.dur));
  D.destino = { col, barb: info.barb, dia: info.dia, ini };
  if (D.marca.parentElement !== col) col.appendChild(D.marca);
  Object.assign(D.marca.style, { display: '', top: ((ini - info.horaIni * 60) * PX_MIN) + 'px', height: Math.max(D.dur * PX_MIN - 3, 24) + 'px' });
  D.etiqueta.style.display = '';
  D.etiqueta.textContent = `${hhmm(ini)} · ${nomeBarb(info.barb)}`;
  D.etiqueta.style.left = (px + 14) + 'px'; D.etiqueta.style.top = (py - 34) + 'px';
  // rolagem automática perto das bordas
  const w = document.querySelector('.ag-dia-wrap');
  if (w) { const wr = w.getBoundingClientRect();
    if (py < wr.top + 40) w.scrollTop -= 12; else if (py > wr.bottom - 40) w.scrollTop += 12;
    if (px < wr.left + 40) w.scrollLeft -= 12; else if (px > wr.right - 40) w.scrollLeft += 12; }
}

function limpar(){
  if (!D) return;
  D.fantasma.remove(); D.marca.remove(); D.etiqueta.remove();
  D.alvo.style.opacity = '';
  document.body.style.userSelect = '';
}

async function soltar(){
  if (!D) return;
  const { x, destino, dur } = D; limpar(); D = null;
  SUPRIMIR = true; setTimeout(() => { SUPRIMIR = false; }, 350);
  if (!destino) return;
  const mesmoBarb = (destino.barb || '') === (x.barbeiro || '');
  if (mesmoBarb && destino.dia === x.data && destino.ini === x.ini) return;   // soltou no mesmo lugar
  const R = window.AGENDA_REAL || {};
  const fim = destino.ini + dur;
  const choque = (R.itens || []).filter(o => o.id !== x.id && o.data === destino.dia && (o.barbeiro || '') === (destino.barb || '')
    && !['cancelado', 'faltou'].includes(o.status) && o.ini < fim && destino.ini < o.fim);
  const bloq = (R.bloqueios || []).filter(b => b.data === destino.dia && (!b.barbeiro || b.barbeiro === destino.barb) && b.ini < fim && destino.ini < b.fim);
  let msg = `Mover ${x.cliente} (${x.servico})\n\nDe: ${hhmm(x.ini)} · ${nomeBarb(x.barbeiro)}\nPara: ${hhmm(destino.ini)} · ${nomeBarb(destino.barb)}`;
  if (choque.length) msg += `\n\nAtenção: bate com ${choque.map(o => `${o.cliente} (${hhmm(o.ini)})`).join(', ')}.`;
  if (bloq.length) msg += `\n\nAtenção: esse horário está bloqueado${bloq[0].motivo ? ' (' + bloq[0].motivo + ')' : ''}.`;
  if (!confirm(msg + '\n\nConfirmar?')) return;
  try {
    const [y, m, d] = destino.dia.split('-').map(Number);
    const ini = new Date(y, m - 1, d, Math.floor(destino.ini / 60), destino.ini % 60);
    const durMs = new Date(x.raw.fim) - new Date(x.raw.inicio);
    const nova = { inicio: ini.toISOString(), fim: new Date(ini.getTime() + durMs).toISOString(), barbeiro_id: destino.barb || null };
    const { error } = await (await Equipe.sb()).from('agendamentos').update(nova).eq('id', x.id);
    if (error) throw error;
    DB.toast(`${x.cliente} foi para ${nomeBarb(destino.barb)} às ${hhmm(destino.ini)}`, 'sucesso');
    navegar('agenda');
  } catch (e) { DB.toast('Não consegui mover: ' + (e.message || e), 'erro', 6000); }
}

/* ── mouse (computador) ── */
let pend = null;
document.addEventListener('pointerdown', ev => {
  if (ev.pointerType === 'touch' || ev.button !== 0) return;
  const el = ev.target.closest('.ag-dia .ag-ev'); if (!el) return;
  const x = window.AGENDA_REAL && AGENDA_REAL.porId && AGENDA_REAL.porId[idDoEvento(el)];
  if (!pode(x)) return;
  pend = { el, x, sx: ev.clientX, sy: ev.clientY };
});
document.addEventListener('pointermove', ev => {
  if (D) { mover(ev.clientX, ev.clientY); return; }
  if (pend && Math.hypot(ev.clientX - pend.sx, ev.clientY - pend.sy) > 6) { iniciar(ev, pend.x, pend.el, pend.sx, pend.sy); mover(ev.clientX, ev.clientY); pend = null; }
});
document.addEventListener('pointerup', () => { pend = null; if (D) soltar(); });

/* ── toque (celular): segurar meio segundo e arrastar ── */
let toque = null;
document.addEventListener('touchstart', ev => {
  const el = ev.target.closest('.ag-dia .ag-ev'); if (!el || ev.touches.length !== 1) return;
  const x = window.AGENDA_REAL && AGENDA_REAL.porId && AGENDA_REAL.porId[idDoEvento(el)];
  if (!pode(x)) return;
  const t = ev.touches[0];
  toque = { el, x, sx: t.clientX, sy: t.clientY, timer: setTimeout(() => {
    if (!toque) return;
    try { navigator.vibrate && navigator.vibrate(30); } catch (_) {}
    iniciar(ev, toque.x, toque.el, toque.sx, toque.sy);
  }, 450) };
}, { passive: true });
document.addEventListener('touchmove', ev => {
  const t = ev.touches[0];
  if (D) { ev.preventDefault(); mover(t.clientX, t.clientY); return; }
  if (toque && Math.hypot(t.clientX - toque.sx, t.clientY - toque.sy) > 10) { clearTimeout(toque.timer); toque = null; }   // está rolando a tela
}, { passive: false });
const fimToque = () => { if (toque) { clearTimeout(toque.timer); toque = null; } if (D) soltar(); };
document.addEventListener('touchend', fimToque);
document.addEventListener('touchcancel', () => { if (toque) { clearTimeout(toque.timer); toque = null; } if (D) { limpar(); D = null; } });
document.addEventListener('contextmenu', ev => { if (D || toque) ev.preventDefault(); });

/* depois de arrastar, o clique não abre a ficha do cliente */
document.addEventListener('click', ev => { if (SUPRIMIR && ev.target.closest('.ag-dia')) { ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && D) { limpar(); D = null; } });

/* dica na agenda */
const st = document.createElement('style');
st.textContent = '.ag-dia .ag-ev{cursor:grab;-webkit-touch-callout:none}.ag-dia .ag-ev:active{cursor:grabbing}';
document.head.appendChild(st);
})();
