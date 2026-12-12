/* ═══════════════════════════════════════════════
   loja-cliente.js · versão 18 no app do cliente
   Loja (vitrine com retirada no balcão) · Pacotes pré-pagos · Frequência
   dos planos · Pagar o atendimento pelo app (Pix ou cartão) · Avisos no
   celular · Check-in por QR Code · Sugestão de plano (economia)
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc, moeda } = TP;
const $ = s => document.querySelector(s);
const FUSO = 'America/Sao_Paulo';
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const diaTxt = iso => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone: FUSO }).replace('.', '');
const dataBR = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '';
const FREQ = { semanal: ['1 corte por semana', 'bi-calendar-week'], quinzenal: ['1 corte a cada 15 dias', 'bi-calendar2-range'], mensal: ['1 corte por mês', 'bi-calendar-month'] };
const QS = new URLSearchParams(location.search);
let L = {}, C = null, TOK = null, carregando = false, sacola = {};
try { sacola = JSON.parse(localStorage.getItem('tp_sacola') || '{}'); } catch(_){}
const guardarSacola = () => { try { localStorage.setItem('tp_sacola', JSON.stringify(sacola)); } catch(_){} };
const chamar = (n, a) => API.chamar ? API.chamar(n, Object.assign(n.startsWith('cliente_') ? { p_token: E.conta && E.conta.token } : {}, a)).catch(e => ({ erro: e.message })) : Promise.resolve(null);

async function carregarConta(){
  if (!E.conta || carregando) return; carregando = true;
  const r = await chamar('cliente_loja', {}); carregando = false;
  if (r && !r.erro && !r.sair) { C = r; if (E.P) TP.desenhar(); boasVindas(); }
}
/* veio pelo convite (versão 20): dá as boas-vindas e oferece o cartão uma vez */
function boasVindas(){
  let v = null; try { v = localStorage.getItem('tp_convite_ok'); localStorage.removeItem('tp_convite_ok'); } catch(_){}
  if (!v) return;
  TP.toast('Senha criada! Bem-vindo ao app 🙌');
  if (v === 'cartao' && C.plano && C.plano.cobranca !== 'asaas' && L.cartao) setTimeout(folhaPlanoCartao, 900);
}
function contaPronta(){
  if (!E.conta) { TOK = null; C = null; return false; }
  if (E.conta.token !== TOK) { TOK = E.conta.token; C = null; carregarConta(); return false; }
  return !!C;
}

/* ───────── frequência no cartão do plano ───────── */
function freq(id){ const f = (L.frequencias || {})[id]; return f && FREQ[f.frequencia] ? `<div class="loja-freq"><i class="bi ${FREQ[f.frequencia][1]}"></i> ${FREQ[f.frequencia][0]}</div>` : ''; }

/* ───────── pacotes pré-pagos (aba Planos) ───────── */
function htmlPlanosFim(){
  if (!(L.pacotes && L.pacotes.length)) return '';
  return `<h2 class="titulo-aba" style="margin-top:22px">Pacotes de cortes</h2>
  <p class="sub-aba">Paga uma vez e usa quando quiser, até a validade.</p>
  <div class="planos">${L.pacotes.map(p => { const cada = p.preco / p.quantidade, econ = p.avulso ? p.avulso * p.quantidade - p.preco : 0;
    return `<article class="plano"><i class="bi bi-ticket-perforated gold"></i><h3>${esc(p.nome)}</h3>
      <div class="vig">${p.quantidade} uso(s)${p.servicos ? ' · ' + esc(p.servicos) : ''} · validade de ${p.validade_dias} dias</div>
      <div class="preco">${moeda(p.preco)}</div><div class="mes">${moeda(cada)} cada${econ > 0 ? ` · economize ${moeda(econ)}` : ''}</div>
      ${p.descricao ? `<p class="vig" style="margin-top:6px">${esc(p.descricao)}</p>` : ''}
      <button class="btn btn-preto btn-largo" data-lj="pacote" data-lv="${p.id}">Comprar pacote</button></article>`; }).join('')}</div>`;
}

/* ───────── aba Loja (vitrine) ───────── */
/* preço de assinante (versão 20): o plano dá desconto nos produtos */
const descAssin = () => (C && C.plano && C.plano.status === 'ativo' && Number(C.plano.desc_produtos)) || 0;
const precoEf = p => descAssin() ? Math.round(p.preco * (100 - descAssin())) / 100 : Number(p.preco);
function htmlPreco(p){
  const d = descAssin(), a = Number(L.assinante_pct) || 0;
  if (d) return `<span class="loja-preco"><s>${moeda(p.preco)}</s> ${moeda(precoEf(p))}</span><small class="loja-assin">seu preço de assinante</small>`;
  return `<span class="loja-preco">${moeda(p.preco)}</span>${a ? `<small class="loja-assin">Assinante paga ${moeda(Math.round(p.preco * (100 - a)) / 100)}</small>` : ''}`;
}
function html(){
  if (E.conta) contaPronta();
  const V = L.vitrine || [];
  const ORDEM = ['Finalizadores', 'Cabelo', 'Barba', 'Perfumaria', 'Acessórios'], ord = c => { const i = ORDEM.indexOf(c); return i < 0 ? 50 : i; };
  const cats = [...new Set(V.map(p => p.categoria || 'Produtos'))].sort((a, b) => ord(a) - ord(b) || a.localeCompare(b));
  const n = Object.values(sacola).reduce((a, q) => a + q, 0), total = V.reduce((a, p) => a + (sacola[p.id] || 0) * precoEf(p), 0);
  const EN = L.entrega || {}, cid = (EN.cidades || []).map(c => c.cidade).join(' e ');
  return `<h2 class="titulo-aba">Loja</h2><p class="sub-aba">${EN.ativo ? `Retire na barbearia ou receba em casa${cid ? ` (${esc(cid)})` : ''}.` : 'Escolha, pague no app ou no balcão e retire na barbearia.'}</p>
  ${EN.ativo && EN.gratis_acima ? `<div class="loja-frete"><i class="bi bi-truck"></i> Entrega grátis acima de ${moeda(EN.gratis_acima)}</div>` : ''}
  ${cats.map(c => `<section class="secao"><div class="passo"><h2>${esc(c)}</h2><span class="linha"></span></div><div class="loja-grade">
    ${V.filter(p => (p.categoria || 'Produtos') === c).map(p => `<div class="loja-item ${p.disponivel ? '' : 'esgotado'}">
      <div class="loja-foto">${p.foto_url ? `<img src="${esc(p.foto_url)}" alt="${esc(p.nome)}" loading="lazy">` : '<i class="bi bi-bag"></i>'}</div>
      <div class="loja-info"><b>${esc(p.nome)}</b><small>${esc(p.descricao || '')}</small></div><div class="loja-precos">${htmlPreco(p)}</div>
      ${!p.disponivel ? '<em>Esgotado</em>' : sacola[p.id] ? `<div class="loja-qtd"><button data-lj="menos" data-lv="${p.id}" aria-label="Tirar um">−</button><span>${sacola[p.id]}</span><button data-lj="mais" data-lv="${p.id}" aria-label="Mais um">+</button></div>`
        : `<button class="btn btn-borda" data-lj="mais" data-lv="${p.id}">Adicionar</button>`}</div>`).join('')}</div></section>`).join('') || '<div class="vazio">A vitrine está vazia por enquanto.</div>'}
  ${n ? `<div style="height:96px"></div><div class="barra"><div class="barra-in"><div class="resumo"><b>${n} item(ns) · ${moeda(total)}</b>${EN.ativo ? 'retire ou receba em casa' : 'retire na barbearia'}</div>
    <button class="btn btn-preto" data-lj="finalizar">Finalizar</button></div></div>` : ''}`;
}

/* ───────── Minha conta: pagar, pacotes, pedidos, avisos ───────── */
function htmlPlanoCartao(){
  const p = C && C.plano; if (!p || !L.cartao || p.status !== 'ativo' || p.cobranca === 'asaas') return '';
  return `<div class="lista"><h4>Seu plano</h4><div class="item"><div class="ic"><i class="bi bi-credit-card"></i></div>
    <div class="tx"><b>${esc(p.nome)} · ${moeda(p.valor)}</b><span>Hoje no Pix${p.vence ? ` · vence ${dataBR(p.vence)}` : ''}. Passe para o cartão e não precisa lembrar de pagar.</span></div>
    <button class="btn btn-ouro" data-lj="plano-cartao">Usar cartão</button></div></div>`;
}
function folhaPlanoCartao(){
  const p = C.plano;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Plano no cartão</h3>
    <p>${esc(p.nome)} · <b>${moeda(p.valor)}</b> por mês, cobrado sozinho no cartão.</p>
    <p class="miudo" style="margin:8px 0 12px">Você cadastra o cartão pagando a próxima mensalidade${p.vence ? ` (vence ${dataBR(p.vence)})` : ''} na página segura do Asaas. Se pagar antes, o plano continua valendo até a data de hoje e o próximo mês é somado. Depois disso, cobra sozinho todo mês.</p>
    <div class="campo-cpf" id="ljCpfP"><label for="ljCpf2">CPF (vai só para o Asaas)</label><input id="ljCpf2" inputmode="numeric" maxlength="14" autocomplete="off"></div>
    <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-lj="plano-cartao-ok"><i class="bi bi-lock"></i> Ir para o pagamento seguro</button>`);
}
async function planoCartao(btn){
  btn.disabled = true; btn.textContent = 'Abrindo…'; let r;
  try {
    const resp = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
      body: JSON.stringify({ acao: 'cliente_assinar', slug: CONFIG.BARBEARIA_SLUG, token: E.conta.token, plano_id: C.plano.id, periodo: 1, cpf: ($('#ljCpf2') || {}).value || '' }) });
    r = await resp.json();
  } catch(_){ r = { erro: 'Sem conexão. Tente de novo.' }; }
  btn.disabled = false; btn.innerHTML = '<i class="bi bi-lock"></i> Ir para o pagamento seguro';
  if (r && r.link) { window.open(r.link, '_blank', 'noopener'); TP.fecharFolha(); TP.toast('Cadastre o cartão na página do Asaas.'); C = null; TOK = null; return; }
  TP.toast((r && r.erro) || 'Não deu certo.');
}
function htmlConta(){
  if (!contaPronta()) return '';
  let h = '';
  if (L.pagar_app && C.a_pagar.length) h += `<div class="lista"><h4>Pagar pelo app</h4>${C.a_pagar.map(a => `<div class="item"><div class="ic"><i class="bi bi-credit-card"></i></div>
    <div class="tx"><b>${esc(a.servico)} · ${moeda(a.valor)}</b><span>${esc(diaTxt(a.inicio))} às ${hora(a.inicio)}${a.barbeiro ? ' · ' + esc(a.barbeiro.split(' ')[0]) : ''}${a.informado ? ' · Pix enviado, aguardando a barbearia' : ''}</span></div>
    ${a.informado ? '' : `<button class="btn btn-ouro" data-lj="pagar" data-lt="atendimento" data-lv="${a.id}">Pagar</button>`}</div>`).join('')}</div>`;
  if (C.pacotes.length) h += `<div class="lista"><h4>Meus pacotes</h4>${C.pacotes.map(p => `<div class="item"><div class="ic"><i class="bi bi-ticket-perforated"></i></div>
    <div class="tx"><b>${esc(p.nome)}</b><span>${p.status === 'ativo' ? `Restam <b>${p.quantidade - p.usados}</b> de ${p.quantidade} · até ${dataBR(p.validade)}` : p.status === 'aguardando' ? (p.informado ? 'Pix enviado, aguardando a barbearia' : 'Aguardando pagamento') : { esgotado: 'Todos usados', vencido: 'Venceu', cancelado: 'Cancelado' }[p.status]}</span>
    ${p.status === 'ativo' ? `<div class="pac-barra"><i style="width:${Math.round((p.quantidade - p.usados) / p.quantidade * 100)}%"></i></div>` : ''}</div>
    ${p.status === 'aguardando' && !p.informado ? `<button class="btn btn-ouro" data-lj="pagar" data-lt="pacote" data-lv="${p.id}">Pagar</button>` : ''}</div>`).join('')}</div>`;
  if (C.pedidos.length) h += `<div class="lista"><h4>Meus pedidos da loja</h4>${C.pedidos.map(p => `<div class="ped">
    <div class="ped-top"><b>${moeda(p.total)}</b><span>${p.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join(', ')}</span>
      <em>${p.pago ? 'Pago' : p.informado ? 'Pix enviado' : PEDIDO_STATUS.aberto(p) ? (p.entrega === 'entrega' ? 'Pague na entrega ou aqui' : 'Pague no balcão ou aqui') : ''}</em></div>
    ${PEDIDO_STATUS.html(p, moeda, esc)}
    ${!p.pago && !p.informado && PEDIDO_STATUS.aberto(p) ? `<button class="btn btn-borda btn-largo" data-lj="pagar" data-lt="pedido" data-lv="${p.id}">Pagar pelo app</button>` : ''}</div>`).join('')}</div>`;
  if ('Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied')
    h = `<div class="lista"><h4>Lembretes no celular</h4><div class="item"><div class="ic"><i class="bi bi-bell"></i></div>
      <div class="tx"><b>Receba o lembrete do seu horário</b><span>Avisamos um dia antes, 2 horas antes e quando abrir vaga.</span></div><button class="btn btn-ouro" data-lj="avisos">Ativar</button></div></div>` + h;
  else if (iOSsemApp()) h = `<div class="lista"><h4>Lembretes no celular</h4><div class="item"><div class="ic"><i class="bi bi-phone"></i></div>
      <div class="tx"><b>No iPhone, instale o app primeiro</b><span>Toque em Compartilhar <i class="bi bi-box-arrow-up"></i> e "Adicionar à Tela de Início". Depois abra pelo ícone e ative os avisos.</span></div></div></div>` + h;
  return h;
}
const iOSsemApp = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone && !('PushManager' in window);

/* sugestão de plano para quem vem com frequência (meta: maioria no plano recorrente) */
function htmlUpsell(){
  if (!contaPronta() || C.tem_plano || !E.dados.planos.length) return '';
  const vis = (C.sugestao_plano || {}).visitas_60d || 0; if (vis < 2) return '';
  const s = E.dados.servicos.find(x => x.id === E.servico) || E.dados.servicos[0]; if (!s) return '';
  const porMes = vis / 2, gasto = porMes * s.preco, plano = [...E.dados.planos].sort((a, b) => a.preco - b.preco).find(p => p.preco < gasto);
  if (!plano) return '';
  return `<button class="pac-card loja-upsell" data-ir="planos"><i class="bi bi-gem"></i><span><b>Você vem umas ${Math.round(porMes)} vezes por mês</b>
    <small>No ${esc(plano.nome)} você pagaria ${moeda(plano.preco)} em vez de uns ${moeda(gasto)}. Economia de ${moeda(gasto - plano.preco)} por mês.</small></span></button>`;
}

/* ───────── pagamento (Pix ou cartão) ───────── */
async function folhaPagar(tipo, id, extra){
  let valor = 0, titulo = '';
  if (extra) { valor = Number(extra.valor); titulo = extra.titulo || ''; }
  if (tipo === 'atendimento') { const a = C.a_pagar.find(x => x.id === id); valor = a.valor; titulo = `${a.servico} · ${diaTxt(a.inicio)} ${hora(a.inicio)}`; }
  if (tipo === 'pacote') { const p = C.pacotes.find(x => x.id === id); valor = p.valor; titulo = 'Pacote ' + p.nome; }
  if (tipo === 'pedido') { const p = C.pedidos.find(x => x.id === id); valor = p.total; titulo = 'Pedido da loja'; }
  const e = E.dados.empresa, temPix = !!(e.pix_chave && e.pix_tipo);
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Pagar ${moeda(valor)}</h3><p style="margin-bottom:12px">${esc(titulo)}</p>
    <div class="opcs-pag">${temPix ? `<label class="opc-pag"><input type="radio" name="ljForma" value="pix" checked><span><b>Pix</b><small>QR Code na hora</small></span></label>` : ''}
      ${L.cartao ? `<label class="opc-pag"><input type="radio" name="ljForma" value="cartao" ${temPix ? '' : 'checked'}><span><b>Cartão de crédito ou Pix pelo Asaas</b><small>página segura do Asaas</small></span></label>` : ''}</div>
    ${L.cartao ? `<div class="campo-cpf" id="ljCpfC" hidden><label for="ljCpf">CPF (só na primeira vez, vai só para o Asaas)</label><input id="ljCpf" inputmode="numeric" maxlength="14" autocomplete="off"></div>` : ''}
    <button class="btn btn-ouro btn-largo" style="margin-top:14px" data-lj="pagar-ok" data-lt="${tipo}" data-lv="${id}" data-lval="${valor}">Continuar</button>`);
}
function folhaPix(tipo, id, valor, titulo){
  const e = E.dados.empresa;
  const cod = PIX.payload({ tipo: e.pix_tipo, chave: e.pix_chave, nome: e.pix_nome || e.nome, cidade: e.pix_cidade || 'BRASIL', valor,
    txid: tipo.slice(0, 3).toUpperCase() + String(id).replace(/[^A-Za-z0-9]/g, '').slice(0, 16), descricao: titulo.slice(0, 30) });
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${esc(titulo)}</h3><div class="pix-valor">${moeda(valor)}</div><div class="pix-qr">${PIX.qrSvg(cod)}</div>
    <div class="pix-cola"><code id="ljPix">${esc(cod)}</code></div>
    <button class="btn btn-ouro btn-largo" data-lj="copiar"><i class="bi bi-copy"></i> Copiar código Pix</button>
    <button class="btn btn-preto btn-largo" style="margin-top:10px" data-lj="paguei" data-lt="${tipo}" data-lv="${id}"><i class="bi bi-check2-circle"></i> Já paguei</button>`);
}
async function pagarCartao(tipo, id, btn){
  const cpf = ($('#ljCpf') || {}).value || '';
  btn.disabled = true; btn.textContent = 'Abrindo o pagamento…';
  let r;
  try {
    const resp = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
      body: JSON.stringify({ acao: 'cliente_cobrar', slug: CONFIG.BARBEARIA_SLUG, token: E.conta.token, tipo, id, cpf }) });
    r = await resp.json();
  } catch(_){ r = { erro: 'Sem conexão. Tente de novo.' }; }
  btn.disabled = false; btn.textContent = 'Continuar';
  if (r && r.link) { window.open(r.link, '_blank', 'noopener'); TP.fecharFolha(); TP.toast('Pague na página do Asaas. A confirmação chega sozinha.'); C = null; TOK = null; return; }
  if (r && /CPF/i.test(r.erro || '')) { const c = $('#ljCpfC'); if (c) { c.hidden = false; $('#ljCpf').focus(); } }
  TP.toast((r && r.erro) || 'Não deu certo.');
}

/* ───────── avisos no celular ───────── */
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
async function ativarAvisos(btn){
  if (!E.conta) { TP.abrirLogin('Entre para receber os lembretes.', () => ativarAvisos()); return; }
  try {
    if (btn) { btn.disabled = true; btn.textContent = 'Ativando…'; }
    const k = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/avisar', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON }, body: '{"acao":"chave"}' }).then(r => r.json()).catch(() => ({}));
    if (!k.chave) throw new Error('A barbearia ainda está ligando os avisos. Tente mais tarde.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Para receber os lembretes, permita as notificações.');
    const reg = await navigator.serviceWorker.register('sw-avisos.js');
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(k.chave) });
    const j = sub.toJSON();
    const r = await chamar('cliente_push_inscrever', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (!r || r.erro) throw new Error((r && r.erro) || 'Não deu certo.');
    TP.toast('Pronto! Os lembretes vão chegar no seu celular.'); TP.desenhar();
  } catch(e){ TP.toast(e.message); if (btn) { btn.disabled = false; btn.textContent = 'Ativar'; } }
}

/* ───────── check-in pelo QR Code da recepção (?checkin=1) ───────── */
async function checkin(){
  if (!E.conta) { TP.abrirLogin('Entre para fazer o check-in.', checkin); return; }
  const r = await chamar('cliente_checkin', {});
  try { history.replaceState(null, '', location.pathname); } catch(_){}
  if (!r || r.erro) { TP.toast((r && r.erro) || 'Não deu certo.'); return; }
  TP.abrirFolha(r.sem_horario
    ? `<div class="sucesso"><div class="grande"><i class="bi bi-calendar-x"></i></div><h3>Oi, ${esc(r.nome)}!</h3><p>Não achamos horário seu agora. Fale com a recepção ou marque pelo app.</p>
       <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-fechar>Agendar</button></div>`
    : `<div class="sucesso"><div class="grande"><i class="bi bi-door-open-fill"></i></div><h3>Bem-vindo, ${esc(r.nome)}!</h3>
       <p><b>${esc(r.servico)}</b> às ${hora(r.inicio)}${r.barbeiro ? ' com ' + esc(r.barbeiro.split(' ')[0]) : ''}.<br>Já avisamos que você chegou. Fique à vontade!</p>
       ${window.MENSAGEM_DEUS ? MENSAGEM_DEUS.html(MENSAGEM_DEUS.sortear(), esc) : ''}
       <button class="btn btn-borda btn-largo" style="margin-top:12px" data-fechar>Fechar</button></div>`);
}

/* ───────── cliques ───────── */
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-lj]'); if (!el) return;
  const a = el.dataset.lj, v = el.dataset.lv;
  if (a === 'mais') { const p = (L.vitrine || []).find(x => x.id === v); sacola[v] = Math.min((sacola[v] || 0) + 1, 10); guardarSacola(); TP.desenhar(); if (p && sacola[v] === 1) TP.toast(p.nome + ' na sacola'); }
  if (a === 'menos') { sacola[v] = (sacola[v] || 0) - 1; if (sacola[v] <= 0) delete sacola[v]; guardarSacola(); TP.desenhar(); }
  if (a === 'finalizar') {
    if (!E.conta) { TP.abrirLogin('Entre para fazer o pedido.'); return; }
    if (!C) { const r0 = await chamar('cliente_loja', {}); if (r0 && !r0.erro && !r0.sair) { C = r0; TOK = E.conta.token; } }
    const V = L.vitrine || [], total = V.reduce((t, p) => t + (sacola[p.id] || 0) * precoEf(p), 0), EN = L.entrega || {};
    const ret = EN.retirada !== false, ent = !!EN.ativo && (EN.cidades || []).length, end = (C && C.endereco) || {};
    TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Seu pedido</h3>
      <div class="lista" style="margin:10px 0">${V.filter(p => sacola[p.id]).map(p => `<div class="item"><div class="tx"><b>${sacola[p.id]}x ${esc(p.nome)}</b></div><b>${moeda(sacola[p.id] * precoEf(p))}</b></div>`).join('')}</div>
      ${descAssin() ? `<p class="miudo" style="margin:-4px 0 8px">Já com ${descAssin()}% de desconto de assinante.</p>` : ''}
      ${ent ? `<div class="opcs-pag">${ret ? `<label class="opc-pag"><input type="radio" name="ljEnt" value="retirada" checked><span><b>Retirar na barbearia</b><small>sem taxa</small></span></label>` : ''}
        <label class="opc-pag"><input type="radio" name="ljEnt" value="entrega" ${ret ? '' : 'checked'}><span><b>Receber em casa</b><small>${esc((EN.cidades || []).map(c => c.cidade).join(' ou '))}</small></span></label></div>
      <div id="ljEndBox" ${ret ? 'hidden' : ''} style="margin-top:10px">
        <div class="campo"><label for="ljCid">Cidade</label><select id="ljCid">${(EN.cidades || []).map(c => `<option value="${esc(c.cidade)}" ${end.cidade === c.cidade ? 'selected' : ''}>${esc(c.cidade)} · ${Number(c.taxa) ? 'taxa ' + moeda(c.taxa) : 'sem taxa'}</option>`).join('')}</select></div>
        <div class="campo"><label for="ljDia">Dia da entrega</label><select id="ljDia"></select><small class="miudo" id="ljDiasTx"></small></div>
        <div class="campo-row2"><div class="campo"><label for="ljRua">Rua</label><input id="ljRua" maxlength="90" autocomplete="address-line1" value="${esc(end.rua || '')}"></div>
          <div class="campo"><label for="ljNum">Número</label><input id="ljNum" maxlength="12" inputmode="numeric" value="${esc(end.numero || '')}"></div></div>
        <div class="campo"><label for="ljBai">Bairro</label><input id="ljBai" maxlength="60" value="${esc(end.bairro || '')}"></div>
        <div class="campo"><label for="ljComp">Complemento ou referência (opcional)</label><input id="ljComp" maxlength="90" value="${esc(end.complemento || '')}" placeholder="Ex.: casa dos fundos, perto da praça"></div>
        ${EN.aviso ? `<p class="miudo">${esc(EN.aviso)}</p>` : ''}</div>` : ''}
      <div class="emerg-total" style="margin-top:12px"><span>Produtos</span><b>${moeda(total)}</b></div>
      <div class="emerg-total" id="ljTaxaL" hidden><span>Entrega</span><b id="ljTaxa"></b></div>
      <div class="emerg-total"><span>Total</span><b id="ljTotal">${moeda(total)}</b></div>
      <div class="opcs-pag" style="margin-top:12px"><label class="opc-pag"><input type="radio" name="ljPag" value="balcao" checked><span><b id="ljPagTxt">${ret || !ent ? 'Pagar na retirada' : 'Pagar na entrega'}</b><small id="ljPagSub">${ret || !ent ? 'no balcão' : 'dinheiro, Pix ou cartão na maquininha'}</small></span></label>
        <label class="opc-pag"><input type="radio" name="ljPag" value="app"><span><b>Pagar agora pelo app</b><small>Pix${L.cartao ? ' ou cartão' : ''}</small></span></label></div>
      <div class="campo" style="margin-top:10px"><label for="ljObs">Recado (opcional)</label><input id="ljObs" maxlength="200"></div>
      <button class="btn btn-ouro btn-largo" data-lj="pedir">Fazer pedido</button>`);
    ljTotal();
  }
  if (a === 'pedir') {
    el.disabled = true;
    const app = (document.querySelector('input[name=ljPag]:checked') || {}).value === 'app';
    const tipo = (document.querySelector('input[name=ljEnt]:checked') || {}).value || 'retirada';
    const entrega = tipo === 'entrega' ? { tipo, cidade: $('#ljCid').value, dia: $('#ljDia').value, rua: $('#ljRua').value, numero: $('#ljNum').value, bairro: $('#ljBai').value, complemento: $('#ljComp').value } : { tipo: 'retirada' };
    if (tipo === 'entrega' && (!entrega.rua.trim() || !entrega.bairro.trim())) { TP.toast('Digite a rua e o bairro da entrega.'); el.disabled = false; ($('#ljRua').value.trim() ? $('#ljBai') : $('#ljRua')).focus(); return; }
    const r = await chamar('cliente_pedido_criar', { p_itens: Object.entries(sacola).map(([id, qtd]) => ({ id, qtd })), p_pagamento: app ? 'pix' : 'balcao', p_obs: $('#ljObs').value, p_entrega: entrega });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    sacola = {}; guardarSacola(); el.disabled = false;
    try { const r0 = await chamar('cliente_loja', {}); if (r0 && !r0.erro && !r0.sair) { C = r0; TOK = E.conta.token; } } catch(_){}
    if (app) { folhaPagar('pedido', r.id, { valor: r.total, titulo: 'Pedido da loja' }); TP.desenhar(); return; }
    else { TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-${r.entrega === 'entrega' ? 'truck' : 'bag-check-fill'}"></i></div><h3>Pedido feito!</h3>
      <p>Total ${moeda(r.total)}${Number(r.taxa) ? ` (entrega ${moeda(r.taxa)})` : ''}. ${r.entrega === 'entrega' ? `Entrega: ${PEDIDO_STATUS.diaTxt(r.dia)}. Pague na entrega.` : 'Pague na retirada.'} Acompanhe cada passo em Minha conta.</p>
      <button class="btn btn-borda btn-largo" style="margin-top:12px" data-ir="conta">Ver meus pedidos</button></div>`); TP.desenhar(); }
  }
  if (a === 'pacote') {
    if (!E.conta) { TP.abrirLogin('Entre para comprar o pacote.'); return; }
    el.disabled = true; const r = await chamar('cliente_pacote_comprar', { p_modelo: v }); el.disabled = false;
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); return; }
    TOK = E.conta.token; C = await chamar('cliente_loja', {});
    folhaPagar('pacote', r.id);
  }
  if (a === 'pagar') folhaPagar(el.dataset.lt, v);
  if (a === 'pagar-ok') { const f = (document.querySelector('input[name=ljForma]:checked') || {}).value;
    if (f === 'cartao') pagarCartao(el.dataset.lt, v, el);
    else { const t = el.dataset.lt; folhaPix(t, v, Number(el.dataset.lval), t === 'atendimento' ? 'Pagamento do atendimento' : t === 'pacote' ? 'Pagamento do pacote' : t === 'sinal' ? 'Sinal para garantir o horário' : 'Pagamento da loja'); } }
  if (a === 'copiar') { const t = $('#ljPix').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { el.innerHTML = '<i class="bi bi-check2"></i> Código copiado!'; }, () => TP.toast('Segure e copie o código')); }
  if (a === 'paguei') { el.disabled = true; const r = el.dataset.lt === 'sinal' ? await chamar('link_sinal_informar', { p_ag: v }) : await chamar('cliente_pix_informar', { p_tipo: el.dataset.lt, p_id: v });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    TP.fecharFolha(); TP.toast('Obrigado! A barbearia vai conferir o Pix.'); C = null; TOK = null; TP.desenhar(); }
  if (a === 'avisos') ativarAvisos(el);
  if (a === 'plano-cartao') folhaPlanoCartao();
  if (a === 'plano-cartao-ok') planoCartao(el);
});
document.addEventListener('change', ev => {
  if (ev.target.name === 'ljForma') { const c = $('#ljCpfC'); if (c) c.hidden = ev.target.value !== 'cartao'; }
  if (ev.target.name === 'ljEnt' || ev.target.id === 'ljCid') {
    const ent = (document.querySelector('input[name=ljEnt]:checked') || {}).value === 'entrega', b = $('#ljEndBox');
    if (b) b.hidden = !ent;
    if ($('#ljPagTxt')) { $('#ljPagTxt').textContent = ent ? 'Pagar na entrega' : 'Pagar na retirada'; $('#ljPagSub').textContent = ent ? 'dinheiro, Pix ou cartão na maquininha' : 'no balcão'; }
    ljTotal();
  }
});
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function proxDatas(c, n){
  const out = [], agora = new Date(new Date().toLocaleString('en-US', { timeZone: FUSO })), d = new Date(agora);
  const horaAgora = agora.getHours(); d.setHours(12, 0, 0, 0);
  const corte = c && (L.entrega || {}).corte, ini = corte != null && corte !== '' && horaAgora >= Number(corte) ? 1 : 0;
  for (let i = ini; i < 22 && out.length < n; i++) { const x = new Date(d); x.setDate(d.getDate() + i);
    if (!c || !c.dias || !c.dias.length || c.dias.includes(x.getDay())) out.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0')); }
  return out;
}
function ljDias(){
  const EN = L.entrega || {}, s = $('#ljDia'); if (!s) return;
  const c = (EN.cidades || []).find(x => x.cidade === ($('#ljCid') || {}).value), ds = proxDatas(c, 6), hoje = proxDatas(null, 1)[0];
  s.innerHTML = ds.map(d => `<option value="${d}">${d === hoje ? 'Hoje, ' : ''}${PEDIDO_STATUS.diaTxt(d)}</option>`).join('');
  $('#ljDiasTx').textContent = c && c.dias && c.dias.length && c.dias.length < 7 ? `Entregamos em ${c.cidade}: ${c.dias.map(x => DSEM[x]).join(', ')}.` : '';
}
function ljTotal(){
  ljDias();
  const V = L.vitrine || [], EN = L.entrega || {}, total = V.reduce((t, p) => t + (sacola[p.id] || 0) * precoEf(p), 0);
  const ent = (document.querySelector('input[name=ljEnt]:checked') || {}).value === 'entrega';
  const c = ent ? (EN.cidades || []).find(x => x.cidade === ($('#ljCid') || {}).value) : null;
  const taxa = c ? (EN.gratis_acima && total >= Number(EN.gratis_acima) ? 0 : Number(c.taxa) || 0) : 0;
  if ($('#ljTaxaL')) { $('#ljTaxaL').hidden = !ent; $('#ljTaxa').textContent = taxa ? moeda(taxa) : 'grátis'; }
  if ($('#ljTotal')) $('#ljTotal').textContent = moeda(total + taxa);
}

/* encaixa nas telas que já existem */
const P = window.PACC;
if (P) {
  const conta0 = P.htmlConta, fim0 = P.htmlAgendarFim, pos0 = P.posAgendar;
  P.htmlConta = () => htmlConta() + (C ? htmlPlanoCartao() : '') + conta0();
  P.htmlAgendarFim = () => (E.servico ? htmlUpsell() : '') + fim0();
  P.posAgendar = r => { pos0(r);
    setTimeout(() => { const suc = document.querySelector('#folha .sucesso');
      if (suc && E.conta && 'Notification' in window && 'PushManager' in window && Notification.permission === 'default' && !suc.querySelector('[data-lj="avisos"]'))
        suc.insertAdjacentHTML('beforeend', `<button class="btn btn-borda btn-largo" style="margin-top:8px" data-lj="avisos"><i class="bi bi-bell"></i> Quero o lembrete no celular</button>`); }, 400); };
}
setInterval(() => { if (E.conta && C && E.aba === 'conta' && (C.pedidos || []).some(PEDIDO_STATUS.aberto) && !document.querySelector('#fundoFolha.on')) { TOK = null; contaPronta(); } }, 30000);
window.LOJA = { html, freq, htmlPlanosFim, ativarAvisos, pagar: (tipo, id, valor, titulo) => folhaPagar(tipo, id, { valor, titulo }) };
(async () => {
  L = (await chamar('link_loja', {})) || {};
  window.LOJA_DADOS = L;
  const aba = document.querySelector('.aba[data-aba="loja"]'); if (aba) aba.hidden = !(L.vitrine && L.vitrine.length);
  // veio do site com um produto: já coloca na sacola e abre a Loja
  const add = QS.get('add'), pr = add && (L.vitrine || []).find(p => p.id === add && p.disponivel);
  if (pr) { sacola[pr.id] = Math.max(sacola[pr.id] || 0, 1); guardarSacola(); if (aba && !aba.hidden) setTimeout(() => { TP.irPara('loja'); TP.toast(pr.nome + ' na sacola'); }, 300); }
  if (E.P) TP.desenhar();
  if (QS.get('checkin')) setTimeout(checkin, 1200);
})();
})();
