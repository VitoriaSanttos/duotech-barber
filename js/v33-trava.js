/* ═══════════════════════════════════════════════
   v33-trava.js · Senha do financeiro (só o dono)
   As telas de dinheiro pedem uma senha numérica (4 a 8 números) que só o dono sabe.
   A senha é conferida no banco (guardada com criptografia, 5 erros = 5 minutos de espera).
   Depois de digitada, fica liberada por 15 minutos sem uso; recarregar a página tranca de novo.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { janela, fechar, rpc, REAL, esc } = V15;
// telas protegidas: para mudar, é só editar esta lista
const TRAVADAS = ['financeiro', 'contas', 'comissoes', 'pote', 'relatorios', 'lucro', 'meta', 'precojusto', 'reajuste', 'inicio', 'dono', 'recebiveis', 'backup'];
const MIN15 = 15 * 60e3;
let ate = 0;
const aberto = () => Date.now() < ate;
const orig = window.navegar;
const $ = id => document.getElementById(id);
const toast = (m, t) => { try { DB.toast(m, t || 'aviso', 5000); } catch (_) {} };

window.navegar = function(tela, params){
  if (!REAL || !TRAVADAS.includes(tela)) return orig(tela, params);
  if (aberto()) { ate = Date.now() + MIN15; return orig(tela, params); }
  pedir(tela, params);
};
window.travarFinanceiro = () => { ate = 0; };

const TIT = '<i class="bi bi-lock-fill"></i> Área protegida';
const liberar = (tela, params) => { ate = Date.now() + MIN15; fechar(); orig(tela, params); };
const erroEm = m => { const e = $('pinErro'); if (e) e.textContent = m || ''; };
const enter = (ids, fn) => ids.forEach(i => { const el = $(i); if (el) el.addEventListener('keydown', ev => { if (ev.key === 'Enter') fn(); }); });

async function pedir(tela, params){
  let st;
  try { st = await rpc('pin_financeiro_status'); }
  catch (e) { toast('Não foi possível conferir a senha agora. Tente de novo.', 'erro'); return; }
  if (!st.definido) { if (st.dono) return criar(tela, params); janela(TIT, '<p class="text-sm">O dono ainda não criou a senha do financeiro. Peça para ele entrar e criar.</p>'); return; }
  janela(TIT, `<p class="text-sm" style="margin-bottom:10px">Digite a senha do financeiro para entrar.</p>
    <div class="campo"><label for="pinV">Senha</label><input id="pinV" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>
    <p id="pinErro" class="text-sm" style="color:var(--vermelho);min-height:18px"></p>
    <button class="btn-modal primario" id="pinOk"><i class="bi bi-unlock"></i> Entrar</button>
    ${st.dono ? '<p class="text-sm text-muted" style="margin-top:10px"><a href="#" id="pinTroca">Trocar a senha</a></p>' : ''}`);
  setTimeout(() => { const i = $('pinV'); if (i) i.focus(); }, 50);
  const ok = async () => {
    const btn = $('pinOk'); btn.disabled = true; erroEm('');
    try {
      const r = await rpc('pin_financeiro_verificar', { p_pin: $('pinV').value });
      if (r && r.ok) { liberar(tela, params); return; }
      erroEm((r && r.erro) || 'Senha errada.'); $('pinV').value = '';
    } catch (e) { erroEm('Não deu certo. Tente de novo.'); }
    btn.disabled = false;
  };
  $('pinOk').onclick = ok; enter(['pinV'], ok);
  if ($('pinTroca')) $('pinTroca').onclick = ev => { ev.preventDefault(); trocar(tela, params); };
}

function criar(tela, params){
  janela(TIT, `<p class="text-sm" style="margin-bottom:10px"><b>Crie a senha do financeiro.</b> Só o dono vai saber. Use de 4 a 8 números.</p>
    <div class="campo"><label for="pinN">Nova senha</label><input id="pinN" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>
    <div class="campo"><label for="pinC">Repita a senha</label><input id="pinC" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>
    <p id="pinErro" class="text-sm" style="color:var(--vermelho);min-height:18px"></p>
    <button class="btn-modal primario" id="pinOk"><i class="bi bi-check2"></i> Criar senha</button>`);
  const ok = async () => {
    if ($('pinN').value !== $('pinC').value) { erroEm('As senhas não são iguais.'); return; }
    const btn = $('pinOk'); btn.disabled = true; erroEm('');
    try {
      const r = await rpc('pin_financeiro_definir', { p_novo: $('pinN').value });
      if (r && r.ok) { toast('Senha criada. Guarde bem: só o dono sabe.', 'sucesso'); liberar(tela, params); return; }
      erroEm((r && r.erro) || 'Não deu certo.');
    } catch (e) { erroEm('Não deu certo. Tente de novo.'); }
    btn.disabled = false;
  };
  $('pinOk').onclick = ok; enter(['pinN', 'pinC'], ok);
}

function trocar(tela, params){
  janela(TIT, `<p class="text-sm" style="margin-bottom:10px"><b>Trocar a senha do financeiro.</b></p>
    <div class="campo"><label for="pinA">Senha atual</label><input id="pinA" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>
    <div class="campo"><label for="pinN">Nova senha (4 a 8 números)</label><input id="pinN" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>
    <p id="pinErro" class="text-sm" style="color:var(--vermelho);min-height:18px"></p>
    <button class="btn-modal primario" id="pinOk"><i class="bi bi-check2"></i> Trocar senha</button>`);
  const ok = async () => {
    const btn = $('pinOk'); btn.disabled = true; erroEm('');
    try {
      const r = await rpc('pin_financeiro_definir', { p_novo: $('pinN').value, p_atual: $('pinA').value });
      if (r && r.ok) { toast('Senha trocada.', 'sucesso'); liberar(tela, params); return; }
      erroEm((r && r.erro) || 'Não deu certo.');
    } catch (e) { erroEm('Não deu certo. Tente de novo.'); }
    btn.disabled = false;
  };
  $('pinOk').onclick = ok; enter(['pinA', 'pinN'], ok);
}
})();
