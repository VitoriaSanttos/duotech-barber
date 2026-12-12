/* ═══════════════════════════════════════════════════════════
   v106-foco.js · o cursor não sai do campo
   1) Quando a tela é montada de novo (buscar cliente, filtrar,
      salvar nota ou tarefa na ficha), o campo em que a pessoa
      estava digitando volta com o cursor piscando no mesmo lugar.
   2) Clicar num espaço vazio da mesma caixa ou janela não tira
      o cursor do campo.
   3) Janelas não fecham com clique no fundo escuro (modais.js):
      só no X, em Cancelar ou com a tecla Esc (aqui).
   4) Ao abrir uma janela no computador, o cursor já vai para o
      primeiro campo (no celular não, para não abrir o teclado).
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  const CAMPO = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=file]):not([type=hidden]):not([type=range]):not([type=color]), textarea';
  const CLICAVEL = 'input, textarea, select, button, a, label, option, summary, [onclick], [contenteditable], [tabindex], [role=button], [draggable=true], .overlay, iframe, canvas, video';
  const CAIXA = '.modal, .v15-janela, [role=dialog], .section-box, form';
  const JANELA_ABERTA = '.overlay.aberto';
  const PRAZO = 8000; // até 8 s depois de mexer no campo (a busca no banco pode demorar)

  const ehCampo = el => !!(el && el.nodeType === 1 && el.matches && el.matches(CAMPO) && !el.disabled && !el.readOnly);
  const visivel = el => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));

  /* ── 1) lembrar o campo em uso e devolver o cursor depois que a tela é refeita ── */
  let ult = null; // { el, id, name, ph, ini, fim, ativo, quando }

  function lembrar(el){
    if (!ehCampo(el)) return;
    let ini = null, fim = null;
    try { ini = el.selectionStart; fim = el.selectionEnd; } catch (_) {}
    ult = { el, id: el.id || '', name: el.name || '', ph: el.getAttribute('placeholder') || '',
            tag: el.tagName, ini, fim, valor: el.value, ativo: true, quando: Date.now() };
  }
  ['focusin', 'input', 'keyup', 'select', 'click'].forEach(t =>
    document.addEventListener(t, e => { if (ehCampo(e.target)) lembrar(e.target); }, true));

  /* clicar fora: se for um botão da mesma caixa (ex.: Buscar, + da nota), continua valendo;
     se for em outro lugar (outra aba, outro menu), a pessoa saiu do campo de propósito */
  document.addEventListener('pointerdown', e => {
    if (!ult || ehCampo(e.target)) return;
    const caixa = ult.el.isConnected && ult.el.closest(CAIXA);
    ult.ativo = !!(caixa && caixa.contains(e.target));
    if (ult.ativo) ult.quando = Date.now();
  }, true);
  document.addEventListener('keydown', e => {
    if (ult && e.target === ult.el && e.key === 'Enter') ult.quando = Date.now();
  }, true);

  function acharNovo(){
    let el = null;
    if (ult.id) el = document.getElementById(ult.id);
    if (!el && ult.name) el = document.querySelector(`${ult.tag}[name="${ult.name.replace(/"/g, '\\"')}"]`);
    if (!el && ult.ph) el = [...document.querySelectorAll(ult.tag)].find(x => x.getAttribute('placeholder') === ult.ph) || null;
    return el && el !== ult.el && ehCampo(el) && visivel(el) ? el : null;
  }

  function devolver(){
    if (!ult || !ult.ativo || ult.el.isConnected) return;
    if (Date.now() - ult.quando > PRAZO) { ult.ativo = false; return; }
    const atual = document.activeElement;
    if (atual && atual !== document.body && atual.isConnected && ehCampo(atual)) return; // a pessoa já está em outro campo
    const novo = acharNovo();
    if (!novo) return;
    const antes = ult, n = novo.value.length;
    const mesmo = novo.value === antes.valor && antes.ini != null;
    try { novo.focus({ preventScroll: true }); } catch (_) { novo.focus(); }
    try { novo.setSelectionRange(mesmo ? Math.min(antes.ini, n) : n, mesmo ? Math.min(antes.fim, n) : n); } catch (_) {}
    lembrar(novo);
  }

  /* ── 4) janela aberta: cursor no primeiro campo ── */
  const MOUSE = !window.matchMedia || window.matchMedia('(pointer: fine)').matches; // no celular não abre o teclado sozinho
  function focarJanela(j){
    if (!MOUSE || !j || (document.activeElement && j.contains(document.activeElement) && ehCampo(document.activeElement))) return;
    const c = [...j.querySelectorAll(CAMPO)].find(x => visivel(x) && !x.disabled && !x.readOnly && !x.closest('[hidden]'));
    if (!c) return;
    try { c.focus({ preventScroll: true }); } catch (_) { c.focus(); }
    try { const n = c.value.length; c.setSelectionRange(n, n); } catch (_) {}
  }

  let agendado = false;
  const abertas = new WeakSet();
  const obs = new MutationObserver(lista => {
    lista.forEach(m => {
      if (m.type === 'attributes' && m.target.matches && m.target.matches(JANELA_ABERTA) && !abertas.has(m.target)) {
        abertas.add(m.target);
        setTimeout(() => focarJanela(m.target), 60);
      }
      if (m.type === 'attributes' && m.target.matches && m.target.matches('.overlay') && !m.target.classList.contains('aberto')) abertas.delete(m.target);
    });
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; devolver(); });
  });
  function ligar(){
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar);

  /* ── 2) clique em espaço vazio da mesma caixa não tira o cursor ── */
  document.addEventListener('mousedown', e => {
    const atual = document.activeElement;
    if (!ehCampo(atual) || e.button !== 0) return;
    const t = e.target;
    if (!t || !t.closest || t.closest(CLICAVEL)) return;
    const caixa = atual.closest(CAIXA);
    if (caixa && caixa.contains(t)) e.preventDefault();
  }, true);

  /* ── 3) Esc fecha a janela de cima (o clique no fundo escuro já não fecha: modais.js) ── */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const abertas = [...document.querySelectorAll(JANELA_ABERTA)];
    const j = abertas[abertas.length - 1];
    if (!j) return;
    e.preventDefault();
    if (typeof window.fecharModal === 'function' && j.id) window.fecharModal(j.id);
    else { j.classList.remove('aberto'); document.body.style.overflow = ''; }
  });
})();
