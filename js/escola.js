/* ═══════════════════════════════════════════════
   escola.js · Academia (página pública de cursos para barbeiros)
   Catálogo · página do curso com lotes · inscrição e pagamento (Pix ou
   cartão) · área do aluno com aulas e progresso · certificado ·
   Palavra de hoje para o seu negócio
   A conta do aluno é a mesma do app de agendamento (WhatsApp e senha).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const esc = DB.esc, moeda = DB.moeda, $ = s => document.querySelector(s);
const SLUG = CONFIG.BARBEARIA_SLUG, CHAVE = 'barber_conta_' + SLUG;
const FORMATO = { online: ['Online', 'bi-laptop'], presencial: ['Presencial', 'bi-geo-alt'], hibrido: ['Online + presencial', 'bi-intersect'] };
const dataBR = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : '';
const idYt = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : null; };
const idVimeo = u => { const m = String(u || '').match(/vimeo\.com\/(?:video\/)?(\d+)/); return m ? m[1] : null; };
let sb = null, E = { aba: 'cursos', dados: null, curso: null, meus: null, conta: null };
try { E.conta = JSON.parse(localStorage.getItem(CHAVE)); } catch(_){}
const salvarConta = c => { try { c ? localStorage.setItem(CHAVE, JSON.stringify(c)) : localStorage.removeItem(CHAVE); } catch(_){} E.conta = c; };

async function rpc(nome, args){
  if (!sb) {
    await new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js'; s.onload = ok; s.onerror = falha; document.head.appendChild(s); });
    sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON, { auth: { persistSession: false } });
  }
  const { data, error } = await sb.rpc(nome, Object.assign({ p_slug: SLUG }, args || {}));
  if (error) throw new Error('Não deu certo agora. Tente de novo.');
  return data;
}
const comToken = a => Object.assign({ p_token: E.conta && E.conta.token }, a);
function toast(m){ document.querySelectorAll('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); }
const abrirFolha = h => { $('#folha').innerHTML = h; $('#fundoFolha').classList.add('on'); };
const fecharFolha = () => $('#fundoFolha').classList.remove('on');

/* ───────── partes ───────── */
const capa = (c, cls) => c.capa ? `<img class="${cls}" src="${esc(c.capa)}" alt="">` : `<div class="${cls} esc-capa-vazia"><i class="bi bi-mortarboard"></i><span>${esc(c.titulo)}</span></div>`;
function loteTxt(c){
  if (!c.lote) return '<span class="esc-esgotado">Inscrições encerradas</span>';
  return `<div class="esc-lote"><small>${esc(c.lote.nome)}</small><b>${Number(c.lote.preco) ? moeda(c.lote.preco) : 'Grátis'}</b>
    <span>${c.lote.restam != null ? `${c.lote.restam} vaga(s) neste lote` : ''}${c.lote.restam != null && c.lote.ate ? ' · ' : ''}${c.lote.ate ? 'até ' + dataBR(c.lote.ate) : ''}</span></div>`;
}
function devocional(d, completo){
  if (!d) return '';
  return `<section class="esc-dev"><span><i class="bi bi-brightness-high"></i> Palavra de hoje para o seu negócio</span>
    <h3>${esc(d.titulo)}</h3><small>${esc(d.ref)}</small><p>${esc(d.texto)}</p>
    ${completo ? `${d.pratica ? `<div class="esc-dev-bloco"><b>Para hoje</b>${esc(d.pratica)}</div>` : ''}${d.oracao ? `<div class="esc-dev-bloco"><b>Oração</b>${esc(d.oracao)}</div>` : ''}${d.autor ? `<em>— ${esc(d.autor)}</em>` : ''}`
      : `<button class="link-btn" data-esc="aba" data-v="palavra">Ler completa <i class="bi bi-arrow-right"></i></button>`}</section>`;
}
function topo(){
  const D = E.dados;
  return `<header class="esc-topo">${D.logo_url ? `<img src="${esc(D.logo_url)}" alt="${esc(D.nome)}">` : ''}
    <small>Academia</small><h1>${esc(D.nome)}</h1><p>Cursos para barbeiros: técnica, gestão e excelência, com Jesus no centro.</p></header>`;
}

/* ───────── telas ───────── */
function telaCursos(){
  const D = E.dados;
  return `${topo()}${devocional(D.devocional)}
  <section class="secao"><div class="passo"><h2>Cursos abertos</h2><span class="linha"></span></div>
    <div class="esc-lista">${D.cursos.map(c => `<button class="esc-card" data-esc="curso" data-v="${c.id}">${capa(c, 'esc-capa')}
      <div class="esc-card-tx"><span class="esc-chips"><span><i class="bi ${FORMATO[c.formato][1]}"></i> ${FORMATO[c.formato][0]}</span>${c.data_inicio ? `<span><i class="bi bi-calendar-event"></i> ${dataBR(c.data_inicio)}</span>` : ''}${c.parceiro ? '<span>Parceiro</span>' : ''}</span>
        <b>${esc(c.titulo)}</b>${c.subtitulo ? `<small>${esc(c.subtitulo)}</small>` : ''}
        <small>${c.instrutor ? 'com ' + esc(c.instrutor) : ''}${c.aulas ? ` · ${c.aulas} aula(s)` : ''}${c.carga_horas ? ` · ${c.carga_horas}h` : ''}</small>
        ${loteTxt(c)}</div></button>`).join('') || '<div class="vazio">Novas turmas em breve. Siga a barbearia para saber primeiro.</div>'}</div></section>
  ${D.instrutores.length ? `<section class="secao"><div class="passo"><h2>Professores</h2><span class="linha"></span></div>
    <div class="esc-profs">${D.instrutores.map(i => `<div class="esc-prof">${i.foto ? `<img src="${esc(i.foto)}" alt="">` : `<div class="esc-ini">${esc(i.nome.slice(0, 1))}</div>`}
      <b>${esc(i.nome)}</b><small>${i.parceiro ? 'Barbeiro parceiro' : 'Professor da casa'}</small>${i.bio ? `<p>${esc(i.bio)}</p>` : ''}
      ${i.instagram ? `<a href="https://instagram.com/${esc(String(i.instagram).replace(/^@/, ''))}" target="_blank" rel="noopener"><i class="bi bi-instagram"></i> ${esc(i.instagram)}</a>` : ''}</div>`).join('')}</div></section>` : ''}`;
}
function telaCurso(){
  const c = E.curso, m = c.matricula, proximo = c.lotes.find(l => c.lote && l.ordem > (c.lotes.find(x => x.id === c.lote.id) || {}).ordem) || c.lotes.filter(l => !c.lote || l.id !== c.lote.id).find(l => Number(l.preco) > Number(c.lote ? c.lote.preco : 0));
  const mods = [...new Set(c.aulas.map(a => a.modulo))], feitas = c.aulas.filter(a => a.feita).length;
  let acao;
  if (m && m.status === 'ativa') acao = `<div class="esc-prog"><div class="pac-barra"><i style="width:${c.aulas.length ? Math.round(feitas / c.aulas.length * 100) : 0}%"></i></div><small>${feitas} de ${c.aulas.length} aula(s)</small></div>
    ${c.aulas[0] ? `<button class="btn btn-ouro btn-largo" data-esc="aula" data-v="${(c.aulas.find(a => !a.feita) || c.aulas[0]).id}"><i class="bi bi-play-fill"></i> ${feitas ? 'Continuar' : 'Começar'}</button>` : ''}
    ${m.concluido_em && c.certificado ? `<button class="btn btn-borda btn-largo" style="margin-top:8px" data-esc="certificado"><i class="bi bi-award"></i> Meu certificado</button>` : ''}`;
  else if (m && m.status === 'aguardando') acao = m.informado ? '<p class="pac-politica"><i class="bi bi-hourglass-split"></i> Pix enviado. A barbearia confere e libera o curso.</p>'
    : `<button class="btn btn-ouro btn-largo" data-esc="pagar" data-v="${m.id}" data-val="${m.valor}">Pagar inscrição · ${moeda(m.valor)}</button>`;
  else acao = c.lote ? `<button class="btn btn-ouro btn-largo" data-esc="inscrever">${Number(c.lote.preco) ? 'Quero me inscrever' : 'Inscrever grátis'}</button>` : '<p class="aviso">Inscrições encerradas.</p>';
  return `<div class="esc-voltar"><button data-esc="aba" data-v="${E.aba === 'meus' ? 'meus' : 'cursos'}"><i class="bi bi-arrow-left"></i> Voltar</button></div>
  ${capa(c, 'esc-capa grande')}
  <section class="secao"><span class="esc-chips"><span><i class="bi ${FORMATO[c.formato][1]}"></i> ${FORMATO[c.formato][0]}</span>${c.data_inicio ? `<span><i class="bi bi-calendar-event"></i> ${dataBR(c.data_inicio)}${c.horario ? ' · ' + esc(c.horario) : ''}</span>` : ''}
      ${c.carga_horas ? `<span><i class="bi bi-clock"></i> ${c.carga_horas}h</span>` : ''}<span>${esc(c.nivel)}</span>${c.certificado ? '<span><i class="bi bi-award"></i> Certificado</span>' : ''}</span>
    <h1 class="esc-tit">${esc(c.titulo)}</h1>${c.subtitulo ? `<p class="sub-aba">${esc(c.subtitulo)}</p>` : ''}
    ${c.local ? `<p class="aviso" style="text-align:left"><i class="bi bi-geo-alt"></i> ${esc(c.local)}</p>` : ''}
    ${!m || m.status === 'cancelada' ? loteTxt(c) + (proximo ? `<p class="aviso" style="text-align:left">Depois: ${esc(proximo.nome)} por ${moeda(proximo.preco)}</p>` : '') + (c.vagas_restantes != null ? `<p class="aviso" style="text-align:left">${c.vagas_restantes} vaga(s) no total</p>` : '') : ''}
    <div style="margin-top:12px">${acao}</div></section>
  ${c.descricao ? `<section class="secao"><div class="passo"><h2>Sobre o curso</h2><span class="linha"></span></div><p class="esc-desc">${esc(c.descricao).replace(/\n/g, '<br>')}</p></section>` : ''}
  ${c.aulas.length ? `<section class="secao"><div class="passo"><h2>Conteúdo</h2><span class="linha"></span></div>
    ${mods.map(md => `<div class="lista" style="margin:10px 0"><h4>${esc(md)}</h4>${c.aulas.filter(a => a.modulo === md).map(a => `<button class="item pac-item" ${a.liberada ? `data-esc="aula" data-v="${a.id}"` : 'disabled'}>
      <div class="ic"><i class="bi ${a.feita ? 'bi-check-circle-fill' : a.liberada ? 'bi-play-circle' : 'bi-lock'}"></i></div>
      <div class="tx"><b>${esc(a.titulo)}</b><span>${a.duracao ? a.duracao + ' min' : ''}${a.gratis && !(m && m.status === 'ativa') ? ' · aula grátis' : ''}</span></div></button>`).join('')}</div>`).join('')}</section>` : ''}
  ${c.instrutor ? `<section class="secao"><div class="passo"><h2>Quem ensina</h2><span class="linha"></span></div>
    <div class="esc-prof esc-prof-linha">${c.instrutor.foto ? `<img src="${esc(c.instrutor.foto)}" alt="">` : `<div class="esc-ini">${esc(c.instrutor.nome.slice(0, 1))}</div>`}
    <div><b>${esc(c.instrutor.nome)}</b><small>${c.instrutor.parceiro ? 'Barbeiro parceiro' : 'Professor da casa'}</small>${c.instrutor.bio ? `<p>${esc(c.instrutor.bio)}</p>` : ''}</div></div></section>` : ''}`;
}
function telaMeus(){
  if (!E.conta) return `${topo()}<section class="secao"><div class="caixa"><p style="margin-bottom:12px">Entre com a mesma conta do app de agendamento (WhatsApp e senha) para ver seus cursos.</p>
    <button class="btn btn-ouro btn-largo" data-esc="login">Entrar ou criar conta</button></div></section>`;
  if (!E.meus) { carregarMeus(); return '<div class="vazio" style="margin:40px 16px">Carregando seus cursos…</div>'; }
  return `<h2 class="titulo-aba">Meus cursos</h2><p class="sub-aba">Olá, ${esc(String(E.meus.nome || '').split(' ')[0])}!</p>
  <div class="esc-lista" style="padding:0 16px">${E.meus.cursos.map(c => `<button class="esc-card" data-esc="curso" data-v="${c.id}">${capa(c, 'esc-capa')}
    <div class="esc-card-tx"><b>${esc(c.titulo)}</b>
      ${c.status === 'ativa' ? `<div class="pac-barra"><i style="width:${c.aulas ? Math.round(c.feitas / c.aulas * 100) : 0}%"></i></div><small>${c.feitas} de ${c.aulas} aula(s)${c.concluido_em ? ' · concluído 🎓' : ''}</small>`
        : `<small>${c.informado ? 'Pix enviado: aguardando a barbearia' : 'Aguardando pagamento: ' + moeda(c.valor)}</small>`}</div></button>`).join('') || '<div class="vazio">Você ainda não tem cursos.</div>'}</div>
  <div style="padding:16px"><button class="btn btn-borda btn-largo" data-esc="sair"><i class="bi bi-box-arrow-right"></i> Sair</button></div>`;
}
function telaPalavra(){
  return `${topo()}${devocional(E.dados.devocional, true)}
  <p class="aviso" style="padding:0 20px">Uma palavra nova todo dia para quem está construindo o seu negócio com Deus.</p>`;
}

function desenhar(){
  const html = E.curso && E.view === 'curso' ? telaCurso() : { cursos: telaCursos, meus: telaMeus, palavra: telaPalavra }[E.aba]();
  $('#pagina').innerHTML = html + `<div class="rodape">Academia ${esc(E.dados.nome)} · feito com DuoTech<br><a href="termos.html#termos">Termos de uso</a> · <a href="termos.html#privacidade">Privacidade e LGPD</a></div>`;
  document.querySelectorAll('[data-esc-aba]').forEach(b => b.classList.toggle('ativa', b.dataset.escAba === E.aba));
}
async function carregarMeus(){ const r = await rpc('cliente_cursos', comToken()).catch(() => null); if (r && r.sair) { salvarConta(null); } else E.meus = r || { cursos: [] }; desenhar(); }
async function abrirCurso(id){
  E.curso = await rpc('link_curso', { p_curso: id, p_token: E.conta ? E.conta.token : null }).catch(() => null);
  if (!E.curso) return toast('Curso não encontrado.');
  E.view = 'curso'; desenhar(); window.scrollTo({ top: 0 });
  try { history.replaceState(null, '', '#curso=' + id); } catch(_){}
}

/* ───────── aula (player) ───────── */
async function abrirAula(id){
  const a = await rpc('cliente_aula', comToken({ p_aula: id })).catch(e => ({ erro: e.message }));
  if (!a || a.erro) { if (a && a.sair) return login(); return toast(a ? a.erro : 'Não deu certo.'); }
  let corpo = '';
  if (a.tipo === 'youtube' && idYt(a.url)) corpo = `<div class="esc-video"><iframe src="https://www.youtube-nocookie.com/embed/${idYt(a.url)}?rel=0" title="${esc(a.titulo)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  else if (a.tipo === 'vimeo' && idVimeo(a.url)) corpo = `<div class="esc-video"><iframe src="https://player.vimeo.com/video/${idVimeo(a.url)}" title="${esc(a.titulo)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`;
  else if (a.tipo === 'texto') corpo = `<div class="esc-texto">${esc(a.texto || '').replace(/\n/g, '<br>')}</div>`;
  else if (a.tem_arquivo) {
    const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/aula', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
      body: JSON.stringify({ slug: SLUG, token: E.conta && E.conta.token, aula: id }) }).then(x => x.json()).catch(() => ({}));
    corpo = !r.url ? `<p class="aviso">${esc(r.erro || 'Não consegui abrir o arquivo agora.')}</p>`
      : a.tipo === 'pdf' ? `<a class="btn btn-ouro btn-largo" href="${esc(r.url)}" target="_blank" rel="noopener"><i class="bi bi-file-earmark-pdf"></i> Abrir o PDF</a>`
      : `<div class="esc-video"><video src="${esc(r.url)}" controls playsinline preload="metadata"></video></div>`;
  } else if (a.url) corpo = `<a class="btn btn-ouro btn-largo" href="${esc(a.url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Abrir a aula</a>`;
  const c = E.curso, i = c.aulas.findIndex(x => x.id === id), aula = c.aulas[i], prox = c.aulas.slice(i + 1).find(x => x.liberada);
  const ativa = c.matricula && c.matricula.status === 'ativa';
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <small class="esc-mod">${esc(aula ? aula.modulo : '')}</small><h3>${esc(a.titulo)}</h3>${corpo}
    ${ativa ? `<button class="btn ${aula && aula.feita ? 'btn-borda' : 'btn-preto'} btn-largo" style="margin-top:12px" data-esc="concluir" data-v="${id}" data-f="${aula && aula.feita ? 0 : 1}">${aula && aula.feita ? '<i class="bi bi-arrow-counterclockwise"></i> Desmarcar' : '<i class="bi bi-check2-circle"></i> Marcar como concluída'}</button>` : ''}
    ${prox ? `<button class="btn btn-borda btn-largo" style="margin-top:8px" data-esc="aula" data-v="${prox.id}">Próxima: ${esc(prox.titulo)} <i class="bi bi-arrow-right"></i></button>` : ''}`);
}

/* ───────── conta ───────── */
function login(msg, depois){
  E.depois = depois || null;
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Entre na sua conta</h3><p style="margin-bottom:12px">${esc(msg || 'É a mesma conta do app de agendamento.')}</p>
    <div class="chips"><button class="chip sel" data-esc="modo" data-v="entrar">Já tenho conta</button><button class="chip" data-esc="modo" data-v="criar">Criar conta</button></div>
    <div class="erro" id="escErro"></div>
    <div id="escNomeC" class="campo" hidden><label for="escNome">Seu nome</label><input id="escNome" autocomplete="name" maxlength="80"></div>
    <div class="campo"><label for="escWa">WhatsApp</label><input id="escWa" type="tel" inputmode="numeric" autocomplete="tel" placeholder="(16) 99999-9999"></div>
    <div class="campo"><label for="escSenha">Senha</label><input id="escSenha" type="password" autocomplete="current-password"></div>
    <div id="escAceiteC" hidden><label class="aceite"><input type="checkbox" id="escAceite"> <span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label></div>
    <button class="btn btn-ouro btn-largo" data-esc="entrar" data-v="entrar" id="escEntrar">Entrar</button>`);
}
async function entrar(btn){
  const modo = btn.dataset.v, wa = $('#escWa').value, senha = $('#escSenha').value, err = $('#escErro');
  if (modo === 'criar' && !$('#escAceite').checked) { err.textContent = 'Marque que leu e aceita os Termos e a Política de privacidade.'; err.classList.add('on'); return; }
  btn.disabled = true;
  const r = await (modo === 'criar' ? rpc('cliente_cadastrar', { p_nome: $('#escNome').value, p_whatsapp: wa, p_senha: senha, p_nascimento: null }) : rpc('cliente_entrar', { p_whatsapp: wa, p_senha: senha })).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (!r || r.erro) { err.textContent = r ? r.erro : 'Não deu certo.'; err.classList.add('on'); return; }
  salvarConta({ token: r.token, nome: r.nome }); fecharFolha(); E.meus = null;
  const d = E.depois; E.depois = null;
  if (E.curso) E.curso = await rpc('link_curso', { p_curso: E.curso.id, p_token: r.token }).catch(() => E.curso);
  desenhar(); if (d) d(); else toast('Olá, ' + String(r.nome).split(' ')[0] + '!');
}

/* ───────── inscrição e pagamento ───────── */
async function inscrever(){
  if (!E.conta) return login('Entre para fazer a inscrição.', inscrever);
  const r = await rpc('cliente_curso_inscrever', comToken({ p_curso: E.curso.id })).catch(e => ({ erro: e.message }));
  if (!r || r.erro) { if (r && r.sair) { salvarConta(null); return login('Entre de novo.', inscrever); } return toast(r ? r.erro : 'Não deu certo.'); }
  await abrirCurso(E.curso.id); E.meus = null;
  if (r.status === 'ativa') return toast('Inscrição feita! Bons estudos.');
  pagar(r.id, r.valor);
}
function pagar(id, valor){
  const P = E.dados.pix, temPix = !!(P && P.chave && P.tipo);
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Pagar inscrição</h3><p style="margin-bottom:12px">${esc(E.curso.titulo)} · <b>${moeda(valor)}</b></p>
    <div class="opcs-pag">${temPix ? `<label class="opc-pag"><input type="radio" name="escForma" value="pix" checked><span><b>Pix</b><small>QR Code na hora</small></span></label>` : ''}
      ${E.dados.cartao ? `<label class="opc-pag"><input type="radio" name="escForma" value="cartao" ${temPix ? '' : 'checked'}><span><b>Cartão de crédito</b><small>página segura do Asaas (pode parcelar lá, se liberado)</small></span></label>` : ''}</div>
    ${E.dados.cartao ? `<div class="campo-cpf" id="escCpfC" hidden><label for="escCpf">CPF (só na primeira vez, vai só para o Asaas)</label><input id="escCpf" inputmode="numeric" maxlength="14"></div>` : ''}
    ${!temPix && !E.dados.cartao ? '<p class="aviso">Fale com a barbearia pelo WhatsApp para pagar.</p>' : `<button class="btn btn-ouro btn-largo" style="margin-top:14px" data-esc="pagar-ok" data-v="${id}" data-val="${valor}">Continuar</button>`}`);
}
async function pagarOk(btn){
  const id = btn.dataset.v, valor = Number(btn.dataset.val), f = (document.querySelector('input[name=escForma]:checked') || {}).value;
  if (f === 'cartao') {
    btn.disabled = true; btn.textContent = 'Abrindo o pagamento…';
    const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
      body: JSON.stringify({ acao: 'cliente_cobrar', slug: SLUG, token: E.conta.token, tipo: 'curso', id, cpf: ($('#escCpf') || {}).value || '' }) }).then(x => x.json()).catch(() => ({ erro: 'Sem conexão.' }));
    btn.disabled = false; btn.textContent = 'Continuar';
    if (r.link) { window.open(r.link, '_blank', 'noopener'); fecharFolha(); return toast('Pague na página do Asaas. O curso libera sozinho.'); }
    if (/CPF/i.test(r.erro || '') && $('#escCpfC')) { $('#escCpfC').hidden = false; $('#escCpf').focus(); }
    return toast(r.erro || 'Não deu certo.');
  }
  const P = E.dados.pix;
  const cod = PIX.payload({ tipo: P.tipo, chave: P.chave, nome: P.nome || E.dados.nome, cidade: P.cidade || 'BRASIL', valor, txid: 'CURSO' + id.replace(/-/g, '').slice(0, 14), descricao: 'Curso' });
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Pix da inscrição</h3><div class="pix-valor">${moeda(valor)}</div><div class="pix-qr">${PIX.qrSvg(cod)}</div>
    <div class="pix-cola"><code id="escPix">${esc(cod)}</code></div>
    <button class="btn btn-ouro btn-largo" data-esc="copiar"><i class="bi bi-copy"></i> Copiar código Pix</button>
    <button class="btn btn-preto btn-largo" style="margin-top:10px" data-esc="paguei" data-v="${id}"><i class="bi bi-check2-circle"></i> Já paguei</button>`);
}

/* ───────── certificado ───────── */
async function certificado(){
  const r = await rpc('cliente_certificado', comToken({ p_curso: E.curso.id })).catch(e => ({ erro: e.message }));
  if (!r || r.erro) return toast(r ? r.erro : 'Não deu certo.');
  const w = window.open('', '_blank'); if (!w) return toast('Libere as janelas para ver o certificado.');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Certificado</title><style>
    @page{size:A4 landscape;margin:0}body{margin:0;font-family:Georgia,serif;background:#fff}
    .c{width:270mm;height:180mm;margin:15mm auto;border:3px double #9a7b2c;padding:24mm;box-sizing:border-box;text-align:center;color:#111}
    small{letter-spacing:.3em;text-transform:uppercase;color:#9a7b2c}h1{font-size:40px;margin:10px 0 24px}h2{font-size:30px;margin:14px 0}
    p{font-size:18px;line-height:1.6}.ass{margin-top:30px;display:flex;justify-content:space-around}.ass div{border-top:1px solid #111;padding-top:6px;width:35%;font-size:14px}
    .cod{font-family:monospace;font-size:12px;color:#666;margin-top:18px}</style></head><body><div class="c">
    <small>${esc(r.escola)} · Academia</small><h1>Certificado</h1><p>Certificamos que</p><h2>${esc(r.aluno)}</h2>
    <p>concluiu o curso <b>${esc(r.curso)}</b>${r.carga_horas ? `, com carga horária de ${r.carga_horas} horas` : ''},<br>em ${new Date(r.concluido_em).toLocaleDateString('pt-BR')}.</p>
    <div class="ass"><div>${esc(r.instrutor || r.escola)}<br>Professor</div><div>${esc(r.escola)}</div></div>
    <p class="cod">Código ${esc(r.codigo)}</p></div><script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

/* ───────── cliques ───────── */
document.addEventListener('click', async ev => {
  if (ev.target.id === 'fundoFolha' || ev.target.closest('[data-fechar]')) { fecharFolha(); return; }
  const ab = ev.target.closest('[data-esc-aba]'); if (ab) { E.aba = ab.dataset.escAba; E.view = null; desenhar(); window.scrollTo({ top: 0 }); try { history.replaceState(null, '', location.pathname); } catch(_){} return; }
  const el = ev.target.closest('[data-esc]'); if (!el) return;
  const a = el.dataset.esc, v = el.dataset.v;
  if (a === 'aba') { E.aba = v; E.view = null; desenhar(); window.scrollTo({ top: 0 }); }
  if (a === 'curso') abrirCurso(v);
  if (a === 'aula') abrirAula(v);
  if (a === 'inscrever') { el.disabled = true; await inscrever(); el.disabled = false; }
  if (a === 'pagar') pagar(v, Number(el.dataset.val));
  if (a === 'pagar-ok') pagarOk(el);
  if (a === 'copiar') { const t = $('#escPix').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { el.innerHTML = '<i class="bi bi-check2"></i> Código copiado!'; }, () => toast('Segure e copie o código')); }
  if (a === 'paguei') { el.disabled = true; const r = await rpc('cliente_pix_curso', comToken({ p_matricula: v })).catch(e => ({ erro: e.message }));
    if (!r || r.erro) { el.disabled = false; return toast(r ? r.erro : 'Não deu certo.'); }
    fecharFolha(); toast('Obrigado! A barbearia confere e libera o curso.'); E.meus = null; abrirCurso(E.curso.id); }
  if (a === 'concluir') { const r = await rpc('cliente_aula_concluir', comToken({ p_aula: v, p_feito: el.dataset.f === '1' })).catch(e => ({ erro: e.message }));
    if (!r || r.erro) return toast(r ? r.erro : 'Não deu certo.');
    await abrirCurso(E.curso.id); E.meus = null;
    if (r.concluido) { fecharFolha(); toast('Curso concluído! Glória a Deus 🎓'); } else { const prox = E.curso.aulas.find(x => !x.feita && x.liberada); if (prox && el.dataset.f === '1') abrirAula(prox.id); else fecharFolha(); } }
  if (a === 'certificado') certificado();
  if (a === 'login') login();
  if (a === 'modo') { document.querySelectorAll('[data-esc="modo"]').forEach(b => b.classList.toggle('sel', b === el)); $('#escNomeC').hidden = v !== 'criar'; $('#escAceiteC').hidden = v !== 'criar'; $('#escEntrar').dataset.v = v; $('#escEntrar').textContent = v === 'criar' ? 'Criar conta' : 'Entrar'; }
  if (a === 'entrar') entrar(el);
  if (a === 'sair') { salvarConta(null); E.meus = null; desenhar(); }
});
document.addEventListener('change', ev => { if (ev.target.name === 'escForma' && $('#escCpfC')) $('#escCpfC').hidden = ev.target.value !== 'cartao'; });

(async function iniciar(){
  try {
    E.dados = await rpc('link_escola');
    if (!E.dados || E.dados.erro) throw new Error(E.dados ? E.dados.erro : 'Academia indisponível.');
    if (E.dados.cor) document.documentElement.style.setProperty('--ouro', E.dados.cor);
    document.title = `Academia ${E.dados.nome} · Cursos para barbeiros`;
    const h = location.hash.match(/curso=([0-9a-f-]{36})/i);
    if (h) await abrirCurso(h[1]); else desenhar();
  } catch(e) { $('#pagina').innerHTML = `<div style="padding:60px 24px;text-align:center"><h2>Ops</h2><p style="color:var(--texto2);margin-top:8px">${esc(e.message)}</p></div>`; }
})();
})();
