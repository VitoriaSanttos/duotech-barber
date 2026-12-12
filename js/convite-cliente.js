/* ═══════════════════════════════════════════════
   convite-cliente.js · versão 20 no app do cliente
   Link de convite (?convite=CÓDIGO) que a barbearia manda no WhatsApp:
   o cliente que veio de outro sistema (ou do balcão) cria a senha e já
   entra, vê o plano dele e pode passar a mensalidade para o cartão.
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc, moeda } = TP;
const QS = new URLSearchParams(location.search);
const COD = (QS.get('convite') || '').trim().toUpperCase();
if (!COD) return;
const SLUG = CONFIG.BARBEARIA_SLUG;
const dataBR = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '';
const semConvite = () => { const u = new URL(location.href); u.searchParams.delete('convite'); u.searchParams.set('aba', 'conta'); return u.pathname + u.search; };
let C = null;

function folha(){
  const nomeCasa = (E.P && E.P.nome) || 'a barbearia';
  if (C.erro) return TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Convite</h3><p>${esc(C.erro)}</p>`);
  if (C.usado) return TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Você já tem conta 🙌</h3><p>Entre com o seu WhatsApp (final ${esc(C.final)}) e a senha que você criou.</p>
    <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-cv="entrar">Entrar</button>`);
  const p = C.plano;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Olá, ${esc(C.nome)}! 👋</h3>
    <p>${esc(nomeCasa)} agora tem app próprio. Crie sua senha para agendar, ver seus pontos${p ? ' e o seu plano' : ''} por aqui.</p>
    ${p ? `<div class="cv-plano"><i class="bi bi-gem"></i><div><b>${esc(p.nome)}</b><span>${moeda(p.valor)} por mês${p.vence ? ` · em dia até ${dataBR(p.vence)}` : ''}</span><small>Seu plano continua do mesmo jeito.</small></div></div>` : ''}
    <form id="cvForm" novalidate>
      <div class="campo"><label>WhatsApp</label><input value="final ${esc(C.final)}" disabled></div>
      <div class="campo"><label for="cvSenha">Crie uma senha (mínimo 6)</label><input id="cvSenha" type="password" minlength="6" autocomplete="new-password" required></div>
      <div class="campo"><label for="cvSenha2">Repita a senha</label><input id="cvSenha2" type="password" minlength="6" autocomplete="new-password" required></div>
      <label class="aceite"><input type="checkbox" id="cvAceite"> <span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
      <p class="erro" id="cvErro" role="alert"></p>
      <button class="btn btn-ouro btn-largo" type="submit"><i class="bi bi-check2-circle"></i> Criar senha e entrar</button>
    </form>`);
}
async function ativar(form){
  const s1 = form.querySelector('#cvSenha').value, s2 = form.querySelector('#cvSenha2').value, er = form.querySelector('#cvErro'), btn = form.querySelector('button');
  const msg = t => { er.textContent = t; er.classList.add('on'); };
  if (s1.length < 6) return msg('A senha precisa ter pelo menos 6 caracteres.');
  if (s1 !== s2) return msg('As duas senhas estão diferentes.');
  if (!form.querySelector('#cvAceite').checked) return msg('Marque que leu e aceita os Termos e a Política de privacidade.');
  btn.disabled = true;
  const r = await API.chamar('cliente_convite_ativar', { p_codigo: COD, p_senha: s1 }).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (!r || r.erro) return msg(r ? r.erro : 'Não deu certo.');
  try { localStorage.setItem('barber_conta_' + SLUG, JSON.stringify({ token: r.token, nome: r.nome })); } catch(_){}
  try { localStorage.setItem('tp_convite_ok', C.plano && C.plano.cobranca !== 'asaas' && C.cartao ? 'cartao' : '1'); } catch(_){}
  location.replace(semConvite());
}

document.addEventListener('submit', ev => { if (ev.target.id === 'cvForm') { ev.preventDefault(); ativar(ev.target); } });
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-cv]'); if (!el) return;
  if (el.dataset.cv === 'entrar') { history.replaceState(null, '', semConvite()); TP.fecharFolha(); setTimeout(() => TP.abrirLogin('Entre com o seu WhatsApp e a senha.'), 50); }
});

(function esperar(n){
  if (E.P && API.chamar) {
    if (E.conta) { history.replaceState(null, '', semConvite()); return; }
    API.chamar('link_convite', { p_codigo: COD }).then(r => { C = r || { erro: 'Convite não encontrado.' }; folha(); }).catch(() => { C = { erro: 'Sem conexão. Tente de novo.' }; folha(); });
    return;
  }
  if (n < 80) setTimeout(() => esperar(n + 1), 250);
})(0);
})();
