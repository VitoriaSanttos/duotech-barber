/* ═══════════════════════════════════════════════
   v36-recados.js · (1) trava do Financeiro  (2) Recados entre recepção e administrador
   (1) Financeiro, Contas, Relatórios e Equipe/comissões só abrem para quem tem perfis.financeiro = true
       (o servidor também bloqueia: financeiro_*, contas_listar, relatorio).
   (2) "Recados": conversa interna dentro do sistema, com aviso de não lidos e marcação de urgente.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, rpc, acao, tela, vazio, REAL } = V15;

/* ═══ 1. TRAVA DO FINANCEIRO ═══ */
const TRAVADAS = ['financeiro', 'contas', 'relatorios', 'comissoes', 'repasse', 'pote', 'dono', 'recebiveis'];
let FIN = null;
const esconderFin = () => TRAVADAS.forEach(k => document.querySelectorAll(`[data-nav="${k}"]`).forEach(a => {
  const li = a.closest('li') || a; li.style.display = FIN === false ? 'none' : ''; }));
async function checarFin(){
  if (!REAL) { FIN = true; return; }
  try { FIN = !!(await rpc('fin_acesso')); } catch (_) { FIN = false; }
  esconderFin();
}
TRAVADAS.forEach(k => {
  const orig = TELAS[k]; if (typeof orig !== 'function') return;
  TELAS[k] = (p) => FIN === false
    ? tela('Área restrita', async () => ({}), () => `<div class="section-box"><div class="box-tit"><i class="bi bi-lock"></i> Área do administrador</div>
        <p>Esta parte do sistema é de uso do Thiago. Se precisar de algum número, deixe um recado para ele.</p>
        <button class="btn-topo primario" onclick="navegar('recados')"><i class="bi bi-chat-dots"></i> Deixar recado</button></div>`)
    : orig(p);
});
setTimeout(checarFin, 1200); setTimeout(checarFin, 5000);
/* v67: confere de novo enquanto não liberar (login feito depois de abrir a página) */
setInterval(() => { if (FIN !== true) checarFin(); }, 8000);

/* ═══ 2. RECADOS ═══ */
let TIMER = null, URG = false;
const hora = iso => { const d = new Date(iso), h = new Date(), mesmo = d.toDateString() === h.toDateString();
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return mesmo ? hm : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hm}`; };
const bolha = m => `<div class="rc-l ${m.meu ? 'meu' : ''}"><div class="rc-b ${m.urgente ? 'urg' : ''}">
  ${m.meu ? '' : `<b>${esc(m.de_nome)}</b>`}${m.urgente ? '<span class="rc-u">URGENTE</span>' : ''}
  <p>${esc(m.texto).replace(/\n/g, '<br>')}</p>
  <small>${hora(m.criado_em)}${m.meu ? (m.visto ? ' · visto' : ' · enviado') : ''}</small></div></div>`;

TELAS.recados = () => tela('Recados', () => rpc('recados_listar'), L => {
  rpc('recados_lidos').then(() => badge()).catch(() => {});
  clearInterval(TIMER); TIMER = setInterval(atualizar, 20000);
  return `<style>
.rc-wrap{display:flex;flex-direction:column;gap:8px;max-height:58vh;overflow:auto;padding:4px 2px 10px}
.rc-l{display:flex}.rc-l.meu{justify-content:flex-end}
.rc-b{max-width:82%;background:var(--card,#1d1d1d);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:8px 12px}
.rc-l.meu .rc-b{background:rgba(212,175,55,.14);border-color:rgba(212,175,55,.35)}
.rc-b.urg{border-color:#c0392b}.rc-b b{display:block;font-size:.78rem;opacity:.8;margin-bottom:2px}
.rc-b p{margin:0;font-size:.95rem;word-break:break-word}.rc-b small{display:block;margin-top:4px;font-size:.7rem;opacity:.6;text-align:right}
.rc-u{font-size:.65rem;font-weight:800;color:#e74c3c;margin-left:6px}
.rc-form{display:flex;flex-direction:column;gap:8px;margin-top:8px}.rc-form textarea{width:100%;min-height:70px}
</style>
<div class="section-box"><p class="text-sm text-muted" style="margin:0 0 8px">Conversa interna entre a recepção e o administrador. Só quem entra no painel vê. Não é o WhatsApp dos clientes.</p>
<div class="rc-wrap" id="rcLista">${L.length ? L.map(bolha).join('') : vazio('Nenhum recado ainda. Escreva o primeiro abaixo.')}</div>
<div class="rc-form"><textarea id="rcTxt" maxlength="1500" placeholder="Escreva o recado. Ex.: Cliente Paulo pediu desconto no plano, pode liberar?"></textarea>
<label class="v15-check"><input type="checkbox" id="rcUrg"> Marcar como urgente</label>
<button class="btn-topo primario" onclick="RECADOS.enviar(this)"><i class="bi bi-send"></i> Enviar recado</button></div></div>`;
});

async function atualizar(){
  const el = document.getElementById('rcLista');
  if (!el) { clearInterval(TIMER); return; }
  try { const L = await rpc('recados_listar'); el.innerHTML = L.length ? L.map(bolha).join('') : vazio('Nenhum recado ainda.');
    el.scrollTop = el.scrollHeight; rpc('recados_lidos').then(() => badge()); } catch (_) {}
}
window.RECADOS = {
  async enviar(btn){
    const t = document.getElementById('rcTxt'); if (!t.value.trim()) return DB.toast('Escreva o recado.', 'aviso');
    const ok = await acao('recados_enviar', { p_texto: t.value, p_urgente: document.getElementById('rcUrg').checked }, btn, 'Recado enviado.');
    if (ok) { t.value = ''; document.getElementById('rcUrg').checked = false; atualizar(); }
  }
};

/* aviso de não lidos no menu */
async function badge(){
  if (!REAL) return;
  let n = 0; try { n = Number(await rpc('recados_novos')) || 0; } catch (_) { return; }
  document.querySelectorAll('[data-nav="recados"]').forEach(a => {
    let b = a.querySelector('.rc-badge');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'rc-badge'; b.style.cssText = 'background:#e74c3c;color:#fff;border-radius:10px;font-size:.68rem;font-weight:800;padding:1px 7px;margin-left:6px'; a.appendChild(b); }
    b.textContent = n;
  });
}
setTimeout(badge, 2000); setInterval(badge, 45000);
})();
