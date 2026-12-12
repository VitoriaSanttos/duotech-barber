/* ═══════════════════════════════════════════════
   loja-site.js · versão 21 · Loja direto no site (sem trocar de tela)
   Vitrine → sacola → entrar/criar conta (mesma conta do app) → retirar ou
   receber em casa (cidade, dia, rua, número, bairro) → pagar na entrega,
   Pix ou cartão → acompanhar o pedido passo a passo (como em loja online).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const SLUG = CONFIG.BARBEARIA_SLUG, CHAVE = 'barber_conta_' + SLUG, FUSO = 'America/Sao_Paulo';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const moeda = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ORDEM = ['Finalizadores', 'Cabelo', 'Barba', 'Perfumaria', 'Acessórios'];
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
let sb = null, L = {}, EMP = {}, C = null, cat = 'Todos', conta = null, sacola = {}, timer = null, todos = false;
try { conta = JSON.parse(localStorage.getItem(CHAVE)); } catch(_){}
try { sacola = JSON.parse(localStorage.getItem('tp_sacola') || '{}'); } catch(_){}
const guardar = () => { try { localStorage.setItem('tp_sacola', JSON.stringify(sacola)); } catch(_){} };
const salvarConta = c => { try { c ? localStorage.setItem(CHAVE, JSON.stringify(c)) : localStorage.removeItem(CHAVE); } catch(_){} conta = c; };

async function rpc(nome, args){
  if (!sb) {
    if (!window.supabase) await new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js'; s.onload = ok; s.onerror = falha; document.head.appendChild(s); });
    sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON, { auth: { persistSession: false } });
  }
  const { data, error } = await sb.rpc(nome, Object.assign({ p_slug: SLUG }, args || {}));
  if (error) throw new Error('Não deu certo agora. Tente de novo.');
  return data;
}
const comToken = a => Object.assign({ p_token: conta && conta.token }, a);
function toast(m){ document.querySelectorAll('.ls-toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'ls-toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3800); }
const abrir = h => { $('#lsFolha').innerHTML = `<button class="ls-x" data-ls="fechar" aria-label="Fechar"><i class="bi bi-x-lg"></i></button>` + h; $('#lsFundo').classList.add('on'); document.body.style.overflow = 'hidden'; };
const fechar = () => { $('#lsFundo').classList.remove('on'); document.body.style.overflow = ''; if (timer) { clearInterval(timer); timer = null; } };

/* ───────── preços ───────── */
const desc = () => (C && C.plano && C.plano.status === 'ativo' && Number(C.plano.desc_produtos)) || 0;
const preco = p => desc() ? Math.round(p.preco * (100 - desc())) / 100 : Number(p.preco);
const V = () => (L.vitrine || []);
const qtd = () => Object.values(sacola).reduce((a, n) => a + n, 0);
const subtotal = () => V().reduce((a, p) => a + (sacola[p.id] || 0) * preco(p), 0);

/* ───────── vitrine ───────── */
function desenhar(){
  const box = $('[data-s="loja"]'); if (!box) return;
  const cats = [...new Set(V().map(p => p.categoria || 'Produtos'))].sort((a, b) => ((ORDEM.indexOf(a) + 1) || 50) - ((ORDEM.indexOf(b) + 1) || 50));
  const pos = c => (ORDEM.indexOf(c) + 1) || 50;
  const lista = V().filter(p => cat === 'Todos' || (p.categoria || 'Produtos') === cat)
    .sort((x, y) => pos(x.categoria) - pos(y.categoria) || (y.disponivel - x.disponivel) || x.nome.localeCompare(y.nome)), a = Number(L.assinante_pct) || 0;
  box.innerHTML = `<div class="ls-chips">${['Todos', ...cats].map(c => `<button class="${c === cat ? 'sel' : ''}" data-ls="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
      ${conta ? `<button class="ls-meus" data-ls="meus"><i class="bi bi-box-seam"></i> Meus pedidos</button>` : ''}</div>
    <div class="ls-grade">${lista.slice(0, todos || cat !== 'Todos' ? 999 : (innerWidth >= 1000 ? 12 : 8)).map(p => `<div class="ls-item ${p.disponivel ? '' : 'esg'}">
      <div class="ls-foto">${p.foto_url ? `<img src="${esc(p.foto_url)}" alt="${esc(p.nome)}" loading="lazy">` : '<span>TP</span>'}</div>
      <div class="ls-info"><b>${esc(p.nome)}</b><small>${esc(p.descricao || '')}</small></div>
      <div class="ls-precos">${desc() ? `<em><s>${moeda(p.preco)}</s> ${moeda(preco(p))}</em><small>seu preço de assinante</small>` : `<em>${moeda(p.preco)}</em>${a ? `<small>Assinante paga ${moeda(Math.round(p.preco * (100 - a)) / 100)}</small>` : '<small>&nbsp;</small>'}`}</div>
      ${!p.disponivel ? '<span class="ls-esg">Esgotado</span>' : sacola[p.id] ? `<div class="ls-qtd"><button data-ls="menos" data-v="${p.id}" aria-label="Tirar um">−</button><span>${sacola[p.id]}</span><button data-ls="mais" data-v="${p.id}" aria-label="Mais um">+</button></div>`
        : `<button class="btn btn-ouro ls-add" data-ls="mais" data-v="${p.id}"><i class="bi bi-bag-plus"></i> Adicionar</button>`}</div>`).join('')}</div>
    ${!todos && cat === 'Todos' && lista.length > (innerWidth >= 1000 ? 12 : 8) ? `<div class="ls-mais"><button class="btn btn-linha" data-ls="todos">Ver todos os ${lista.length} produtos</button></div>` : ''}`;
  const n = qtd(), bar = $('#lsBarra');
  bar.hidden = !n;
  if (n) bar.innerHTML = `<div class="cx"><span><b>${n} item(ns)</b> · ${moeda(subtotal())}</span><button class="btn btn-ouro" data-ls="finalizar">Finalizar pedido <i class="bi bi-arrow-right"></i></button></div>`;
}

/* ───────── conta (mesma do app) ───────── */
function folhaLogin(modo){
  abrir(`<h3>${modo === 'criar' ? 'Criar conta' : 'Entrar para comprar'}</h3>
    <p class="ls-p">É a mesma conta do app de agendamento: WhatsApp e senha.</p>
    <div class="ls-abas"><button class="${modo !== 'criar' ? 'sel' : ''}" data-ls="login" data-v="entrar">Já tenho conta</button><button class="${modo === 'criar' ? 'sel' : ''}" data-ls="login" data-v="criar">Criar conta</button></div>
    <form id="lsLogin" data-modo="${modo || 'entrar'}" novalidate>
      ${modo === 'criar' ? '<label>Nome<input id="lsNome" maxlength="80" autocomplete="name"></label>' : ''}
      <label>WhatsApp<input id="lsWa" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="(16) 99999-9999"></label>
      <label>Senha<input id="lsSenha" type="password" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" placeholder="${modo === 'criar' ? 'mínimo 6 caracteres' : ''}"></label>
      ${modo === 'criar' ? '<label class="ls-aceite"><input type="checkbox" id="lsAceite"> <span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>' : ''}
      <p class="ls-erro" id="lsErro"></p>
      <button class="btn btn-ouro ls-largo" type="submit">${modo === 'criar' ? 'Criar conta e continuar' : 'Entrar e continuar'}</button>
    </form>`);
}
async function enviarLogin(f){
  const er = $('#lsErro'), b = f.querySelector('button'), modo = f.dataset.modo; er.textContent = '';
  if (modo === 'criar' && !$('#lsAceite').checked) { er.textContent = 'Marque que leu e aceita os Termos e a Política de privacidade.'; return; }
  b.disabled = true;
  const r = await (modo === 'criar' ? rpc('cliente_cadastrar', { p_nome: $('#lsNome').value, p_whatsapp: $('#lsWa').value, p_senha: $('#lsSenha').value, p_nascimento: null })
    : rpc('cliente_entrar', { p_whatsapp: $('#lsWa').value, p_senha: $('#lsSenha').value })).catch(e => ({ erro: e.message }));
  b.disabled = false;
  if (!r || r.erro) { er.textContent = r ? r.erro : 'Não deu certo.'; return; }
  salvarConta({ token: r.token, nome: r.nome }); await carregarConta(); desenhar(); checkout();
}
async function carregarConta(){
  if (!conta) { C = null; return; }
  const r = await rpc('cliente_loja', comToken({})).catch(() => null);
  if (r && r.sair) { salvarConta(null); C = null; return; }
  if (r && !r.erro) C = r;
}

/* ───────── fechar pedido ───────── */
function proxDatas(c, n){
  const out = [], agora = new Date(new Date().toLocaleString('en-US', { timeZone: FUSO })), d = new Date(agora);
  const horaAgora = agora.getHours(); d.setHours(12, 0, 0, 0);
  const corte = c && (L.entrega || {}).corte, ini = corte != null && corte !== '' && horaAgora >= Number(corte) ? 1 : 0;
  for (let i = ini; i < 22 && out.length < n; i++) { const x = new Date(d); x.setDate(d.getDate() + i);
    if (!c || !c.dias || !c.dias.length || c.dias.includes(x.getDay())) out.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0')); }
  return out;
}
function checkout(){
  if (!conta) return folhaLogin('entrar');
  const EN = L.entrega || {}, ret = EN.retirada !== false, ent = !!EN.ativo && (EN.cidades || []).length, end = (C && C.endereco) || {};
  const temPix = !!(EMP.pix_chave && EMP.pix_tipo);
  abrir(`<h3>Seu pedido</h3>
    <div class="ls-itens">${V().filter(p => sacola[p.id]).map(p => `<div><span>${sacola[p.id]}x ${esc(p.nome)}</span><b>${moeda(sacola[p.id] * preco(p))}</b></div>`).join('')}</div>
    ${desc() ? `<p class="ls-p">Já com ${desc()}% de desconto de assinante.</p>` : ''}
    <h4>Como você quer receber?</h4>
    <div class="ls-opcs">${ret ? `<label><input type="radio" name="lsEnt" value="retirada" ${ret ? 'checked' : ''}><span><b>Retirar na barbearia</b><small>sem taxa</small></span></label>` : ''}
      ${ent ? `<label><input type="radio" name="lsEnt" value="entrega" ${ret ? '' : 'checked'}><span><b>Receber em casa</b><small>${esc((EN.cidades || []).map(c => c.cidade).join(' ou '))}</small></span></label>` : ''}</div>
    ${ent ? `<div id="lsEnd" ${ret ? 'hidden' : ''}>
      <label>Cidade<select id="lsCid">${(EN.cidades || []).map(c => `<option value="${esc(c.cidade)}" ${end.cidade === c.cidade ? 'selected' : ''}>${esc(c.cidade)} · ${Number(c.taxa) ? 'taxa ' + moeda(c.taxa) : 'sem taxa'}</option>`).join('')}</select></label>
      <label>Dia da entrega<select id="lsDia"></select><small id="lsDiasTx"></small></label>
      <div class="ls-duas"><label>Rua<input id="lsRua" maxlength="90" autocomplete="address-line1" value="${esc(end.rua || '')}"></label><label>Número<input id="lsNum" maxlength="12" inputmode="numeric" value="${esc(end.numero || '')}"></label></div>
      <label>Bairro<input id="lsBai" maxlength="60" value="${esc(end.bairro || '')}"></label>
      <label>Complemento ou referência (opcional)<input id="lsComp" maxlength="90" value="${esc(end.complemento || '')}"></label>
      ${EN.aviso ? `<p class="ls-p">${esc(EN.aviso)}</p>` : ''}</div>` : ''}
    <div class="ls-tot"><div><span>Produtos</span><b>${moeda(subtotal())}</b></div><div id="lsTaxaL" hidden><span>Entrega</span><b id="lsTaxa"></b></div><div class="g"><span>Total</span><b id="lsTotal">${moeda(subtotal())}</b></div></div>
    <h4>Pagamento</h4>
    <div class="ls-opcs"><label><input type="radio" name="lsPag" value="balcao" checked><span><b id="lsPagTx">Pagar na retirada</b><small id="lsPagSub">dinheiro, Pix ou cartão no balcão</small></span></label>
      ${temPix ? '<label><input type="radio" name="lsPag" value="pix"><span><b>Pix agora</b><small>QR Code na hora</small></span></label>' : ''}
      ${L.cartao ? '<label><input type="radio" name="lsPag" value="cartao"><span><b>Cartão agora</b><small>página segura do Asaas</small></span></label>' : ''}</div>
    <label id="lsCpfC" hidden>CPF (só na primeira vez, vai só para o Asaas)<input id="lsCpf" inputmode="numeric" maxlength="14"></label>
    <label>Recado (opcional)<input id="lsObs" maxlength="200"></label>
    <button class="btn btn-ouro ls-largo" data-ls="pedir">Fazer pedido</button>
    <p class="ls-p" style="text-align:center;margin-top:8px">Comprando como ${esc((conta.nome || '').split(' ')[0])} · <a href="#" data-ls="sair">não é você?</a></p>`);
  atualizarTotal();
}
function atualizarTotal(){
  const EN = L.entrega || {}, ent = (document.querySelector('input[name=lsEnt]:checked') || {}).value === 'entrega';
  const box = $('#lsEnd'); if (box) box.hidden = !ent;
  const c = ent ? (EN.cidades || []).find(x => x.cidade === ($('#lsCid') || {}).value) : null;
  if (c && $('#lsDia')) {
    const atual = $('#lsDia').value, hoje = proxDatas(null, 1)[0];
    $('#lsDia').innerHTML = proxDatas(c, 6).map(d => `<option value="${d}" ${d === atual ? 'selected' : ''}>${d === hoje ? 'Hoje, ' : ''}${PEDIDO_STATUS.diaTxt(d)}</option>`).join('');
    $('#lsDiasTx').textContent = c.dias && c.dias.length && c.dias.length < 7 ? `Entregamos em ${c.cidade}: ${c.dias.map(x => DSEM[x]).join(', ')}.` : '';
  }
  const sub = subtotal(), taxa = c ? (EN.gratis_acima && sub >= Number(EN.gratis_acima) ? 0 : Number(c.taxa) || 0) : 0;
  if ($('#lsTaxaL')) { $('#lsTaxaL').hidden = !ent; $('#lsTaxa').textContent = taxa ? moeda(taxa) : 'grátis'; $('#lsTotal').textContent = moeda(sub + taxa); }
  if ($('#lsPagTx')) { $('#lsPagTx').textContent = ent ? 'Pagar na entrega' : 'Pagar na retirada'; $('#lsPagSub').textContent = ent ? 'dinheiro, Pix ou cartão na maquininha' : 'dinheiro, Pix ou cartão no balcão'; }
  const f = (document.querySelector('input[name=lsPag]:checked') || {}).value; if ($('#lsCpfC')) $('#lsCpfC').hidden = f !== 'cartao';
}
async function pedir(btn){
  const tipo = (document.querySelector('input[name=lsEnt]:checked') || {}).value || 'retirada', forma = (document.querySelector('input[name=lsPag]:checked') || {}).value || 'balcao';
  const entrega = tipo === 'entrega' ? { tipo, cidade: $('#lsCid').value, dia: $('#lsDia').value, rua: $('#lsRua').value, numero: $('#lsNum').value, bairro: $('#lsBai').value, complemento: $('#lsComp').value } : { tipo };
  if (tipo === 'entrega' && (!entrega.rua.trim() || !entrega.bairro.trim())) { toast('Digite a rua e o bairro da entrega.'); return; }
  btn.disabled = true; btn.textContent = 'Enviando…';
  const r = await rpc('cliente_pedido_criar', comToken({ p_itens: Object.entries(sacola).map(([id, q]) => ({ id, qtd: q })), p_pagamento: forma === 'balcao' ? 'balcao' : forma === 'pix' ? 'pix' : 'cartao', p_obs: $('#lsObs').value, p_entrega: entrega })).catch(e => ({ erro: e.message }));
  btn.disabled = false; btn.textContent = 'Fazer pedido';
  if (r && r.sair) { salvarConta(null); return folhaLogin('entrar'); }
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo.'); return; }
  sacola = {}; guardar(); await carregarConta(); desenhar();
  if (forma === 'pix') return folhaPix(r);
  if (forma === 'cartao') return cartao(r, btn);
  sucesso(r);
}
function sucesso(r, extra){
  abrir(`<div class="ls-ok"><i class="bi bi-bag-check-fill"></i><h3>Pedido feito!</h3>
    <p class="ls-p">Total ${moeda(r.total)}${Number(r.taxa) ? ` (entrega ${moeda(r.taxa)})` : ''}. ${r.entrega === 'entrega' ? `Entrega: ${PEDIDO_STATUS.diaTxt(r.dia)}.` : 'Retire na barbearia quando avisarmos que está pronto.'} ${extra || ''}</p>
    <button class="btn btn-ouro ls-largo" data-ls="meus"><i class="bi bi-box-seam"></i> Acompanhar meu pedido</button></div>`);
}
function folhaPix(r){
  const cod = PIX.payload({ tipo: EMP.pix_tipo, chave: EMP.pix_chave, nome: EMP.pix_nome || EMP.nome, cidade: EMP.pix_cidade || 'BRASIL', valor: Number(r.total),
    txid: 'PED' + String(r.id).replace(/-/g, '').slice(0, 16), descricao: 'Loja' });
  abrir(`<h3>Pix do pedido</h3><div class="ls-pix-v">${moeda(r.total)}</div><div class="ls-qr">${PIX.qrSvg(cod)}</div>
    <code class="ls-cola" id="lsCola">${esc(cod)}</code>
    <button class="btn btn-ouro ls-largo" data-ls="copiar"><i class="bi bi-copy"></i> Copiar código Pix</button>
    <button class="btn btn-linha ls-largo" data-ls="paguei" data-v="${r.id}" style="margin-top:8px"><i class="bi bi-check2-circle"></i> Já paguei</button>`);
  window._lsUltimo = r;
}
async function cartao(r, btn){
  let j; try { const resp = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
    body: JSON.stringify({ acao: 'cliente_cobrar', slug: SLUG, token: conta.token, tipo: 'pedido', id: r.id, cpf: ($('#lsCpf') || {}).value || '' }) }); j = await resp.json(); } catch(_){ j = { erro: 'Sem conexão.' }; }
  if (j && j.link) { window.open(j.link, '_blank', 'noopener'); return sucesso(r, 'Pague na página do Asaas: a confirmação chega sozinha.'); }
  sucesso(r, `Não abriu o cartão (${esc((j && j.erro) || 'erro')}). Você pode pagar na ${r.entrega === 'entrega' ? 'entrega' : 'retirada'}.`);
}
async function meus(){
  if (!conta) return folhaLogin('entrar');
  await carregarConta();
  const P = (C && C.pedidos) || [];
  abrir(`<h3>Meus pedidos</h3>${P.map(p => `<div class="ls-ped"><div class="ls-ped-top"><b>${moeda(p.total)}</b><span>${p.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join(', ')}</span>
      <em>${p.pago ? 'Pago' : p.informado ? 'Pix enviado' : PEDIDO_STATUS.aberto(p) ? (p.entrega === 'entrega' ? 'Pagar na entrega' : 'Pagar na retirada') : ''}</em></div>${PEDIDO_STATUS.html(p, moeda, esc)}</div>`).join('') || '<p class="ls-p">Você ainda não fez pedidos.</p>'}
    <p class="ls-p" style="text-align:center">A página atualiza sozinha. Também avisamos no celular se você ativar os avisos no app.</p>`);
  if (timer) clearInterval(timer);
  if (P.some(PEDIDO_STATUS.aberto)) timer = setInterval(() => { if ($('#lsFundo').classList.contains('on')) meus(); }, 30000);
}

/* ───────── cliques ───────── */
document.addEventListener('click', async ev => {
  if (ev.target.id === 'lsFundo') return fechar();
  const el = ev.target.closest('[data-ls]'); if (!el) return;
  const a = el.dataset.ls, v = el.dataset.v; ev.preventDefault();
  if (a === 'fechar') fechar();
  if (a === 'cat') { cat = v; desenhar(); }
  if (a === 'todos') { todos = true; desenhar(); }
  if (a === 'mais') { const p = V().find(x => x.id === v); sacola[v] = Math.min((sacola[v] || 0) + 1, 10); guardar(); desenhar(); if (p && sacola[v] === 1) toast(p.nome + ' na sacola'); }
  if (a === 'menos') { sacola[v] = (sacola[v] || 0) - 1; if (sacola[v] <= 0) delete sacola[v]; guardar(); desenhar(); }
  if (a === 'finalizar') { if (conta && !C) await carregarConta(); checkout(); }
  if (a === 'login') folhaLogin(v);
  if (a === 'pedir') pedir(el);
  if (a === 'meus') meus();
  if (a === 'sair') { salvarConta(null); C = null; desenhar(); folhaLogin('entrar'); }
  if (a === 'copiar') navigator.clipboard.writeText($('#lsCola').textContent).then(() => { el.innerHTML = '<i class="bi bi-check2"></i> Código copiado!'; }, () => toast('Segure e copie o código.'));
  if (a === 'paguei') { el.disabled = true; const r = await rpc('cliente_pix_informar', comToken({ p_tipo: 'pedido', p_id: v })).catch(e => ({ erro: e.message }));
    if (!r || r.erro) { el.disabled = false; return toast(r ? r.erro : 'Não deu certo.'); }
    sucesso(window._lsUltimo || { total: 0 }, 'Obrigado! A barbearia confere o Pix.'); }
});
document.addEventListener('change', ev => { if (['lsEnt', 'lsPag'].includes(ev.target.name) || ev.target.id === 'lsCid') atualizarTotal(); });
document.addEventListener('submit', ev => { if (ev.target.id === 'lsLogin') { ev.preventDefault(); enviarLogin(ev.target); } });

/* ───────── início ───────── */
(async () => {
  if (CONFIG.MODO_DEMO) return;
  try {
    const [loja, pub] = await Promise.all([rpc('link_loja'), rpc('link_publico').catch(() => null)]);
    L = loja || {}; EMP = (pub && pub.empresa) || {};
  } catch(_){ return; }
  if (!V().length) return;                         // sem produtos: a seção e o link do menu continuam escondidos
  await carregarConta();
  document.querySelectorAll('[data-so-loja]').forEach(e => e.hidden = false);
  const EN = L.entrega || {}, cid = (EN.cidades || []).map(c => c.cidade).join(' e '), sub = $('[data-loja-sub]');
  if (sub) sub.textContent = EN.ativo ? `Compre aqui mesmo: retire na barbearia ou receba em casa${cid ? ' em ' + cid : ''}.` : 'Compre aqui mesmo e retire na barbearia.';
  desenhar();
  if (location.hash === '#meus-pedidos') meus();
})();
})();
