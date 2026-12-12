/* v55 · esconder / mostrar o menu lateral (a escolha fica guardada neste aparelho) */
(function(){
  const CH = 'menuLateralOculto';
  const lerSalvo = () => { try { return localStorage.getItem(CH) === '1'; } catch (_) { return false; } };
  const gravar = v => { try { localStorage.setItem(CH, v ? '1' : '0'); } catch (_) {} };
  function aplicar(oculto){
    document.body.classList.toggle('menu-oculto', !!oculto);
    const b = document.getElementById('btnMenuLateral');
    if (b) { b.setAttribute('aria-pressed', oculto ? 'true' : 'false'); b.title = oculto ? 'Mostrar o menu lateral' : 'Esconder o menu lateral'; }
  }
  window.alternarMenuLateral = function(){
    const oculto = !document.body.classList.contains('menu-oculto');
    aplicar(oculto); gravar(oculto);
  };
  document.addEventListener('DOMContentLoaded', () => aplicar(lerSalvo()));
  if (document.readyState !== 'loading') aplicar(lerSalvo());
})();
