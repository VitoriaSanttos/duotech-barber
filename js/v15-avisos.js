/* ═══════════════════════════════════════════════
   v15-avisos.js · Aviso de agendamento novo no painel
   Quando um cliente marca pelo app, aparece na hora (até 30 segundos):
   cliente, serviço, dia, hora e barbeiro. Com som, sininho no topo e,
   se o painel estiver em segundo plano, aviso do navegador.
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (CONFIG.MODO_DEMO) return;
const esc = DB.esc, moeda = DB.moeda;
const CHAVE = 'tp_avisos_desde', LISTA = 'tp_avisos_lista';
let rodando = false, timer = null, recentes = [];
try { recentes = JSON.parse(localStorage.getItem(LISTA) || '[]'); } catch(_){}

const diaTxt = d => {
  const x = new Date(d + 'T12:00:00'), h = new Date(); h.setHours(12, 0, 0, 0);
  const dif = Math.round((x - h) / 864e5);
  if (dif === 0) return 'hoje';
  if (dif === 1) return 'amanhã';
  return x.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
};

/* sininho no topo */
function sininho(){
  if (document.getElementById('v15Sino')) return;
  const acoes = document.querySelector('.topo-acoes'); if (!acoes) return;
  acoes.insertAdjacentHTML('afterbegin', `<button class="btn-topo v15-sino" id="v15Sino" onclick="AVISOS.lista()" aria-label="Agendamentos e confirmações" title="Agendamentos e confirmações">
    <i class="bi bi-bell"></i><em id="v15SinoN" hidden>0</em></button>`);
  contar();
}
function contar(){
  const n = recentes.filter(x => !x.visto).length, el = document.getElementById('v15SinoN');
  if (el) { el.hidden = !n; el.textContent = n > 9 ? '9+' : n; }
}
function som(){
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), t = a.currentTime;
    [[880, 0], [1175, .16]].forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = f; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .35);
      o.start(t + d); o.stop(t + d + .4); });
  } catch(_){}
}
function cartao(a){
  let box = document.getElementById('v15Avisos');
  if (!box) { box = document.createElement('div'); box.id = 'v15Avisos'; box.className = 'v15-avisos'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const el = document.createElement('div'); el.className = 'v15-aviso';
  el.innerHTML = a.confirmou ? `<div class="v15-aviso-ic" style="background:#dcfce7;color:#16a34a"><i class="bi bi-check2-circle"></i></div>
    <div class="v15-aviso-tx"><span>Confirmou o horário pelo link</span>
      <strong>${esc(a.cliente)}${a.plano ? ' <i class="bi bi-gem" title="Clube Gold"></i>' : ''}</strong>
      <p><b>${diaTxt(a.dia)}, ${esc(a.hora)}</b> · ${esc(a.servico || '')}</p>
      <p><i class="bi bi-person"></i> com <b>${esc(a.barbeiro)}</b></p>
      <div class="v15-aviso-bt"><button onclick="AVISOS.ver('${a.dia}','${a.id}',this)">Ver na agenda</button><button onclick="AVISOS.fechar(this)">Ok</button></div></div>`
  : a.emergencia ? `<div class="v15-aviso-ic emerg"><i class="bi bi-lightning-charge-fill"></i></div>
    <div class="v15-aviso-tx"><span>Pedido de corte emergência</span>
      <strong>${esc(a.cliente)}</strong>
      <p><b>${diaTxt(a.dia)}, ${esc(a.hora)}</b> · ${esc(a.faixa || '')}</p>
      <p>${esc(a.servico || '')} · ${esc(a.barbeiro)}${a.valor ? ' · ' + moeda(a.valor) : ''}</p>
      <div class="v15-aviso-bt"><button onclick="AVISOS.ver('${a.dia}','${a.id}',this,true)">Responder</button><button onclick="AVISOS.fechar(this)">Depois</button></div></div>`
  : `<div class="v15-aviso-ic"><i class="bi bi-calendar-plus"></i></div>
    <div class="v15-aviso-tx"><span>Novo agendamento pelo app</span>
      <strong>${esc(a.cliente)}${a.plano ? ' <i class="bi bi-gem" title="Clube Gold"></i>' : ''}</strong>
      <p><b>${diaTxt(a.dia)}, ${esc(a.hora)}</b> · ${esc(a.servico || '')}</p>
      <p><i class="bi bi-person"></i> com <b>${esc(a.barbeiro)}</b>${a.valor ? ' · ' + moeda(a.valor) : ''}</p>
      <div class="v15-aviso-bt"><button onclick="AVISOS.ver('${a.dia}','${a.id}',this)">Ver na agenda</button><button onclick="AVISOS.fechar(this)">Ok</button></div></div>`;
  box.prepend(el);
  setTimeout(() => el.classList.add('on'), 20);
  while (box.children.length > 4) box.lastChild.remove();
}
function avisarNavegador(a){
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { new Notification(a.confirmou ? 'Horário confirmado' : 'Novo agendamento', { body: `${a.cliente} · ${diaTxt(a.dia)}, ${a.hora} · com ${a.barbeiro}`, icon: CONFIG.SIMBOLO || CONFIG.LOGO || '', tag: a.id }); } catch(_){}
}

async function checar(){
  if (rodando) return; rodando = true;
  try {
    const c = await Equipe.sb();
    const { data: s } = await c.auth.getSession();
    if (!s || !s.session) return;
    sininho();
    let desde = null; try { desde = localStorage.getItem(CHAVE); } catch(_){}
    const { data, error } = await c.rpc('agenda_novos', { p_desde: desde || new Date().toISOString() });
    if (error || !data) return;
    try { localStorage.setItem(CHAVE, data.agora); } catch(_){}
    const novos = [...(data.novos || []), ...(data.confirmacoes || []), ...(data.emergencias || [])].filter(a => !recentes.some(r => r.id === a.id));
    if (!novos.length) return;
    novos.forEach(a => { cartao(a); avisarNavegador(a); recentes.unshift({ ...a, visto: false }); });
    recentes = recentes.slice(0, 30);
    try { localStorage.setItem(LISTA, JSON.stringify(recentes)); } catch(_){}
    contar(); som();
    if (window._telaAtual === 'agenda' && window.agendaInvalidar) { agendaInvalidar(); navegar('agenda'); }
    if (window._telaAtual === 'emergencia' && novos.some(a => a.emergencia)) navegar('emergencia');
    if (window._telaAtual === 'visao' || window._telaAtual === 'inicio') navegar(window._telaAtual);
  } catch(_){ /* sem internet ou sem login: tenta de novo depois */ }
  finally { rodando = false; }
}

const AVISOS = window.AVISOS = {
  guardar(x){
    if (recentes.some(r => r.id === x.id)) return;
    recentes.unshift({ id: x.id, desmarcou: true, cliente: x.nome || 'Cliente', texto: x.texto || '', dia: x.dia, hora: '', criado_em: x.em || new Date().toISOString(), visto: false });
    recentes = recentes.slice(0, 30); try { localStorage.setItem(LISTA, JSON.stringify(recentes)); } catch(_){}
    sininho(); contar();
  },
  fechar(btn){ const el = btn.closest('.v15-aviso'); el.classList.remove('on'); setTimeout(() => el.remove(), 250); },
  ver(dia, id, btn, emerg){
    if (btn) AVISOS.fechar(btn);
    recentes.forEach(r => { if (r.id === id) r.visto = true; }); contar();
    try { localStorage.setItem(LISTA, JSON.stringify(recentes)); } catch(_){}
    fecharModal('modal-v15');
    if (emerg || (recentes.find(r => r.id === id) || {}).emergencia) { navegar('emergencia'); return; }
    navegar('agenda'); setTimeout(() => { if (window.agendaIrDia) agendaIrDia(dia); }, 300);
  },
  lista(){
    recentes.forEach(r => r.visto = true); contar();
    try { localStorage.setItem(LISTA, JSON.stringify(recentes)); } catch(_){}
    const pode = 'Notification' in window && Notification.permission === 'default';
    V15.janela('<i class="bi bi-bell"></i> Agendamentos e desmarcações', `
      ${recentes.length ? recentes.map(a => a.desmarcou ? `<button class="v14-escolha" onclick="AVISOS.ver('${a.dia}','${a.id}')">
        <b><i class="bi bi-calendar-x" style="color:#dc2626"></i></b><span>${esc(a.cliente)}<small>Desmarcou · ${esc(a.texto)}</small></span><i class="bi bi-chevron-right"></i></button>` : `<button class="v14-escolha" onclick="AVISOS.ver('${a.dia}','${a.id}')">
        <b>${esc(a.hora)}</b><span>${a.emergencia ? '<i class="bi bi-lightning-charge-fill" style="color:var(--accent)"></i> ' : a.confirmou ? '<i class="bi bi-check2-circle" style="color:#16a34a"></i> ' : ''}${esc(a.cliente)}<small>${a.emergencia ? 'Corte emergência · ' : a.confirmou ? 'Confirmou pelo link · ' : ''}${diaTxt(a.dia)} · ${esc(a.servico || '')} · com ${esc(a.barbeiro)}</small></span><i class="bi bi-chevron-right"></i></button>`).join('')
        : '<p class="text-sm text-muted">Nenhum agendamento novo, confirmação ou desmarcação nas últimas 24 horas.</p>'}
      ${pode ? `<button class="btn-modal secundario" style="margin-top:12px" onclick="AVISOS.permitir()"><i class="bi bi-bell"></i> Avisar também quando o painel estiver minimizado</button>` : ''}
      <p class="text-sm text-muted" style="margin-top:10px">O painel confere a cada 30 segundos enquanto estiver aberto.</p>`);
  },
  permitir(){ Notification.requestPermission().then(r => DB.toast(r === 'granted' ? 'Pronto! O navegador vai avisar.' : 'O navegador não liberou os avisos.', r === 'granted' ? 'sucesso' : 'aviso')); },
};
/* limpa avisos antigos (mais de 24 horas) */
recentes = recentes.filter(r => Date.now() - new Date(r.criado_em).getTime() < 864e5);

timer = setInterval(checar, 30000);
setTimeout(checar, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checar(); });
})();
