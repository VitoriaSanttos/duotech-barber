/* ═══════════════════════════════════════════════
   v67-busca-menu.js · Pesquisar no menu
   Campo "Pesquisar no menu" no topo do menu lateral (e no "Mais" do celular).
   Digite parte do nome (sem acento, tanto faz maiúscula) e o menu mostra só o que combina.
   Enter abre o primeiro resultado. Esc limpa.
   Também acha por palavras-chave: "comissão" acha Pote e Equipe, "senha" acha Logins etc.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// apelidos: o que a pessoa costuma digitar → tela
const APELIDOS = {
  agenda: 'horario horarios marcar agendar livre livres', financeiro: 'dinheiro caixa entrada saida faturamento',
  comissoes: 'comissao comissoes equipe barbeiros pagar pagamento vale', pote: 'pote fichas assinantes comissao pagamento barbeiros',
  logins: 'senha acesso login barbeiro', clientes: 'cliente cadastro telefone whatsapp', planos: 'clube gold assinatura plano assinantes',
  crm: 'crm ligar retorno recepcao', campanhas: 'mensagem whatsapp disparo', estoque: 'produto produtos estoque',
  relatorios: 'relatorio relatorios numeros', personalizar: 'dados barbearia logo endereco', cadastros: 'servicos servico precos preco',
  asaasmig: 'asaas cobranca cartao migrar cashpag', confirmacoes: 'confirmar confirmacao lembrete',
};

function montar(){
  const nav = document.querySelector('.sidebar nav');
  if (!nav || document.getElementById('buscaMenu')) return;
  const box = document.createElement('div');
  box.style.cssText = 'padding:8px 14px 4px;position:sticky;top:0;z-index:2;background:inherit';
  box.innerHTML = `<div style="position:relative"><i class="bi bi-search" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);opacity:.5;font-size:.85rem"></i>
    <input id="buscaMenu" type="search" placeholder="Pesquisar no menu" autocomplete="off" aria-label="Pesquisar no menu"
      style="width:100%;padding:8px 10px 8px 30px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:inherit;font-size:.82rem"></div>
    <div id="buscaMenuVazio" class="text-sm" style="display:none;padding:8px 4px;opacity:.6">Nada encontrado.</div>`;
  nav.parentElement.insertBefore(box, nav);
  const inp = box.querySelector('input');
  inp.addEventListener('input', () => filtrar(inp.value));
  inp.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { inp.value = ''; filtrar(''); inp.blur(); }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      const a = [...document.querySelectorAll('.sidebar nav li')].find(li => li.style.display !== 'none' && !li.hidden && li.dataset.buscaOculto !== '1');
      const link = a && a.querySelector('a'); if (link) { link.click(); inp.value = ''; filtrar(''); }
    }
  });
  // atalho: Ctrl+K ou "/" foca a busca
  document.addEventListener('keydown', ev => {
    const alvo = ev.target, digitando = alvo && /INPUT|TEXTAREA|SELECT/.test(alvo.tagName);
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' || (!digitando && ev.key === '/')) { ev.preventDefault(); inp.focus(); inp.select(); }
  });
}

function combina(a, q){
  const texto = norm(a.textContent), nav = a.dataset.nav || a.dataset.cad || '';
  const extra = norm(APELIDOS[nav] || '');
  return q.split(/\s+/).every(p => texto.includes(p) || extra.includes(p) || norm(nav).includes(p));
}

function filtrar(valor){
  const q = norm(valor);
  const nav = document.querySelector('.sidebar nav'); if (!nav) return;
  let achou = 0;
  nav.querySelectorAll('li').forEach(li => {
    const a = li.querySelector('a'); if (!a) return;
    if (!q) { if (li.dataset.buscaOculto === '1') li.style.removeProperty('display'); li.dataset.buscaOculto = ''; return; }
    // respeita itens escondidos por permissão (ex.: CRM)
    if (li.style.display === 'none' && li.dataset.buscaOculto !== '1') return;
    const ok = combina(a, q);
    li.dataset.buscaOculto = ok ? '' : '1';
    li.style.display = ok ? '' : 'none';
    if (ok) { achou++; if (li.hidden) li.hidden = false; }
  });
  // grupos fechados (Gestão, Configurações...): abre enquanto pesquisa e volta como estava depois
  nav.querySelectorAll('ul').forEach(ul => {
    if (q) {
      if (ul.dataset.antesHidden === undefined) ul.dataset.antesHidden = ul.hidden ? '1' : '0';
      ul.hidden = ![...ul.querySelectorAll('li')].some(li => li.style.display !== 'none' && !li.hidden);
    } else if (ul.dataset.antesHidden !== undefined) { ul.hidden = ul.dataset.antesHidden === '1'; delete ul.dataset.antesHidden; }
  });
  // títulos e separadores: some quem ficou sem item
  nav.querySelectorAll('.sidebar-label, .sidebar-sep').forEach(el => {
    if (!q) { el.style.removeProperty('display'); return; }
    let ul = el.nextElementSibling; while (ul && ul.tagName !== 'UL') ul = ul.nextElementSibling;
    const tem = ul && [...ul.querySelectorAll('li')].some(li => li.style.display !== 'none' && !li.hidden);
    el.style.display = el.classList.contains('sidebar-sep') ? 'none' : (tem ? '' : 'none');
  });
  if (!q) { try { if (window.v15Submenu) v15Submenu(localStorage.getItem('tp_sub_clube') === '1'); } catch (_) {} }
  const v = document.getElementById('buscaMenuVazio'); if (v) v.style.display = q && !achou ? '' : 'none';
}

/* celular: busca dentro do "Mais" */
function montarMais(){
  const g = document.querySelector('#menu-mais .menu-mais-grade');
  if (!g || document.getElementById('buscaMais')) return;
  const inp = document.createElement('input');
  inp.id = 'buscaMais'; inp.type = 'search'; inp.placeholder = 'Pesquisar no menu'; inp.autocomplete = 'off';
  inp.style.cssText = 'width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:inherit;margin-bottom:10px';
  g.parentElement.insertBefore(inp, g);
  inp.addEventListener('input', () => {
    const q = norm(inp.value);
    g.querySelectorAll('a').forEach(a => { a.style.display = !q || combina(a, q) ? '' : 'none'; });
  });
}

function iniciar(){ montar(); montarMais(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
setTimeout(iniciar, 2000);
})();
