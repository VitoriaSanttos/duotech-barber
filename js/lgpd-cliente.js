/* ═══════════════════════════════════════════════
   lgpd-cliente.js · versão 22 no app do cliente
   Minha conta → Privacidade e seus dados: termos, política de privacidade,
   "Baixar meus dados" e "Excluir minha conta" (direitos da LGPD).
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc } = TP;
let ST = null, TOK = null;
const chamar = (n, a) => API.chamar(n, Object.assign({ p_token: E.conta && E.conta.token }, a || {})).catch(e => ({ erro: e.message }));

async function carregar(){ ST = await chamar('cliente_termos_status'); if (ST && ST.sair) ST = null; if (E.aba === 'conta') TP.desenhar(); }
function html(){
  if (!E.conta) return '';
  if (E.conta.token !== TOK) { TOK = E.conta.token; ST = null; carregar(); }
  return `${ST && ST.aceito === false ? `<div class="lista" style="border:1.5px solid var(--ouro)"><h4>Termos e privacidade</h4>
      <div class="item"><div class="ic"><i class="bi bi-shield-check"></i></div><div class="tx"><b>Publicamos os Termos de uso e a Política de privacidade</b>
      <span>Explicam como usamos seus dados (LGPD). <a href="termos.html" target="_blank" rel="noopener">Ler</a></span></div>
      <button class="btn btn-ouro" data-lg="aceitar">Aceito</button></div></div>` : ''}
    <div class="lista"><h4>Privacidade e seus dados</h4>
      <a class="item" href="termos.html#termos" target="_blank" rel="noopener"><div class="ic"><i class="bi bi-file-text"></i></div><div class="tx"><b>Termos de uso</b><span>Regras do app, dos planos e da loja</span></div></a>
      <a class="item" href="termos.html#privacidade" target="_blank" rel="noopener"><div class="ic"><i class="bi bi-shield-lock"></i></div><div class="tx"><b>Política de privacidade (LGPD)</b><span>Quais dados usamos e por quê</span></div></a>
      <button class="item" data-lg="baixar"><div class="ic"><i class="bi bi-download"></i></div><div class="tx"><b>Baixar meus dados</b><span>Um arquivo com tudo o que temos sobre você</span></div></button>
      <button class="item" data-lg="excluir"><div class="ic"><i class="bi bi-person-x"></i></div><div class="tx"><b>Excluir minha conta</b><span>Apaga seus dados pessoais do app</span></div></button>
    </div>`;
}
async function baixar(el){
  el.disabled = true; const r = await chamar('cliente_meus_dados'); el.disabled = false;
  if (!r || r.erro) return TP.toast((r && r.erro) || 'Não deu certo.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
  a.download = 'meus-dados-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
  TP.toast('Arquivo baixado.');
}
function excluir(){
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Excluir minha conta</h3>
    <p>Vamos apagar seu nome, WhatsApp, e-mail, aniversário, endereço e senha. Seus pontos e o código de indicação deixam de valer.</p>
    <p class="aviso" style="text-align:left">O histórico de pagamentos fica guardado sem o seu nome, porque a lei obriga. Se tiver plano ativo, horário marcado ou pedido em andamento, resolva antes com a barbearia.</p>
    <div class="campo" style="margin-top:10px"><label for="lgConf">Digite EXCLUIR para confirmar</label><input id="lgConf" autocomplete="off" style="text-transform:uppercase"></div>
    <button class="btn btn-preto btn-largo" data-lg="excluir-ok">Excluir minha conta</button>`);
}
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-lg]'); if (!el) return;
  const a = el.dataset.lg;
  if (a === 'aceitar') { el.disabled = true; const r = await chamar('cliente_aceitar_termos'); if (r && r.ok) { ST = { aceito: true }; TP.toast('Obrigado!'); TP.desenhar(); } else el.disabled = false; }
  if (a === 'baixar') baixar(el);
  if (a === 'excluir') excluir();
  if (a === 'excluir-ok') {
    el.disabled = true; const r = await chamar('cliente_excluir_conta', { p_confirma: document.getElementById('lgConf').value });
    if (!r || r.erro) { el.disabled = false; return TP.toast((r && r.erro) || 'Não deu certo.'); }
    try { localStorage.removeItem('barber_conta_' + CONFIG.BARBEARIA_SLUG); localStorage.removeItem('barber_dados'); localStorage.removeItem('tp_sacola'); } catch(_){}
    TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-check2-circle"></i></div><h3>Conta excluída</h3><p>Seus dados pessoais foram apagados. Obrigado por ter sido nosso cliente.</p></div>`);
    setTimeout(() => location.replace(location.pathname), 2500);
  }
});
(function esperar(n){
  const P = window.PACC;
  if (P && P.htmlConta) { const c0 = P.htmlConta; P.htmlConta = () => c0() + html(); return; }
  if (n < 80) setTimeout(() => esperar(n + 1), 250);
})(0);
})();
