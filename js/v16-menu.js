/* ═══════════════════════════════════════════════
   v16-menu.js · grupos do menu lateral que abrem e fecham
   Toque no nome do grupo (Dia a dia, Clube Gold, Gestão, Mordomia,
   Propósito, Configurar) para abrir ou fechar. O painel lembra a escolha
   e abre sozinho o grupo da tela em que você está.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const slug = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
const ler = k => { try { return localStorage.getItem('tp_grupo_' + k); } catch(_){ return null; } };
const gravar = (k, v) => { try { localStorage.setItem('tp_grupo_' + k, v ? '1' : '0'); } catch(_){} };

function montar(){
  document.querySelectorAll('aside nav .sidebar-label').forEach(lab => {
    if (lab.dataset.v16) return;
    const ul = lab.nextElementSibling; if (!ul || ul.tagName !== 'UL') return;
    const k = slug(lab.textContent), id = 'grp-' + k, nome = lab.textContent.trim();
    lab.dataset.v16 = '1'; ul.id = id;
    lab.innerHTML = `<button class="v16-grupo" aria-expanded="true" aria-controls="${id}"><span>${nome}</span><i class="bi bi-chevron-down"></i></button>`;
    const salvo = ler(k), aberto = salvo === null ? k === 'dia-a-dia' : salvo === '1';
    abrir(lab, aberto);
    lab.querySelector('button').addEventListener('click', () => { const a = lab.querySelector('button').getAttribute('aria-expanded') !== 'true'; abrir(lab, a); gravar(k, a); });
  });
}
function abrir(lab, sim){
  const b = lab.querySelector('button'), ul = lab.nextElementSibling;
  b.setAttribute('aria-expanded', sim); ul.hidden = !sim; lab.classList.toggle('fechado', !sim);
}
/* abre o grupo da tela atual */
function mostrarAtual(tela){
  const a = document.querySelector(`aside nav [data-nav="${tela}"]`); if (!a) return;
  const ul = a.closest('ul'), lab = ul && ul.previousElementSibling;
  if (lab && lab.dataset.v16 && ul.hidden) abrir(lab, true);
  if (tela === 'planos' && window.v15Submenu) v15Submenu(true);
}
montar();
const original = window.navegar;
window.navegar = function(tela, p){ const r = original.apply(this, arguments); try { mostrarAtual(tela); } catch(_){} return r; };
window.v16Menu = { abrirTudo(){ document.querySelectorAll('aside nav .sidebar-label[data-v16]').forEach(l => abrir(l, true)); } };
})();
