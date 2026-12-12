/* ═══════════════════════════════════════════════
   v15-academia.js · Academia (treinamento da equipe) · versão 23
   Momento com Deus (devocional diário com "Li hoje" e dias seguidos),
   trilhas, "continue de onde parou", missão do dia, favoritos e selos.
   Vídeos do YouTube (não listado), Vimeo, links, vídeos, áudios e PDFs
   enviados (pasta privada "academia" no Supabase, até 50 MB) e textos.
   Cada barbeiro marca o que concluiu; o administrador vê o progresso.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, num, primeiro, rpc, acao, tela, janela, fechar, kpi, vazio } = V15;
const CATS = ['Propósito', 'Atendimento', 'Técnica', 'Vendas', 'Gestão', 'Sistema'];
const TIPO = { youtube:['bi-youtube', 'Vídeo'], vimeo:['bi-vimeo', 'Vídeo'], video:['bi-camera-video', 'Vídeo'], audio:['bi-headphones', 'Áudio'], link:['bi-link-45deg', 'Link'],
               pdf:['bi-file-earmark-pdf', 'PDF'], texto:['bi-card-text', 'Leitura'] };
const PUBLICO = { todos:'Toda a equipe', barbeiros:'Só os barbeiros', dono:'Só o dono' };
const LIMITE = 50 * 1024 * 1024;
let A = null;

const idYoutube = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : null; };
const idVimeo = u => { const m = String(u || '').match(/vimeo\.com\/(?:video\/)?(\d+)/); return m ? m[1] : null; };
const feito = (c, id) => (c.feito_por || []).includes(id);
const ehMidia = t => ['video', 'audio', 'pdf'].includes(t);

/* Missão do dia: um gesto pequeno para praticar. Muda todo dia. A marcação "feita" fica só neste aparelho. */
const MISSOES = [
  'Chame o cliente pelo nome logo na chegada.', 'Ofereça água ou café antes de começar.', 'Pergunte como ele quer o corte antes da primeira tesourada.',
  'Mostre o resultado no espelho e pergunte se ficou como ele queria.', 'Deixe o próximo corte marcado antes de o cliente sair.',
  'Apresente o Clube Gold para um cliente que volta todo mês.', 'Agradeça com uma palavra boa na despedida.',
  'Deixe a sua bancada organizada entre um cliente e outro.', 'Guarde o celular durante todo o atendimento.', 'Elogie um colega da equipe hoje.',
  'Feche todos os seus atendimentos no fim do dia.', 'Confirme o horário de amanhã com os clientes da sua agenda.',
  'Ore pelos clientes do dia antes de abrir a agenda.', 'Indique só um produto que você realmente usaria.'
];
const missaoDoDia = () => { const d = new Date(), n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return MISSOES[n % MISSOES.length]; };
const lsGet = k => { try { return localStorage.getItem(k); } catch(_) { return null; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(_) {} };
const chaveMissao = () => 'tp_missao_' + ((A && A.hoje) || '');

/* conteúdos na ordem das trilhas */
const ordenados = d => { const ord = new Map(d.trilhas.map((t, i) => [t.id, i]));
  return [...d.conteudos].sort((a, b) => (ord.has(a.trilha_id) ? ord.get(a.trilha_id) : 999) - (ord.has(b.trilha_id) ? ord.get(b.trilha_id) : 999) || num(a.ordem) - num(b.ordem)); };
const doTrilha = (d, id) => ordenados(d).filter(c => c.trilha_id === id);
function progresso(d, t){
  const L = doTrilha(d, t.id), n = L.length;
  if (!n || t.publico === 'dono') return { n, feitos: 0, pc: null, completa: false };
  if (d.eu) { const f = L.filter(c => feito(c, d.eu)).length; return { n, feitos: f, pc: Math.round(f / n * 100), completa: f === n }; }
  if (!d.equipe.length) return { n, feitos: 0, pc: 0, completa: false };
  const soma = d.equipe.reduce((s, b) => s + L.filter(c => feito(c, b.id)).length, 0), pc = Math.round(soma / (d.equipe.length * n) * 100);
  return { n, feitos: 0, pc, completa: pc === 100 };
}

function cartaoDeus(d){
  const dv = d.devocional, pd = dv ? null : (typeof palavraDoDia === 'function' ? palavraDoDia() : null);
  const ref = dv ? dv.ref : pd && pd.ref, texto = dv ? dv.texto : pd && pd.texto;
  if (!ref || !texto) return '';
  const refl = dv ? dv.pratica : pd.reflexao, rotulo = dv ? 'Para praticar' : 'Reflexão', oracao = dv ? dv.oracao : pd.oracao;
  const seq = num(d.sequencia), leram = num(d.leram_hoje), membros = num(d.membros);
  return `<div class="section-box v23-deus">
    <div class="v23-deus-topo"><span class="v15-chip ouro"><i class="bi bi-sunrise"></i> Momento com Deus</span>
      ${seq ? `<span class="v23-seq"><i class="bi bi-fire"></i> ${seq} ${seq > 1 ? 'dias seguidos' : 'dia'}</span>` : ''}</div>
    ${dv && dv.titulo ? `<strong class="v23-deus-tit">${esc(dv.titulo)}</strong>` : ''}
    <blockquote>“${esc(texto)}”</blockquote><cite>${esc(ref)}</cite>
    ${refl ? `<p><b>${rotulo}:</b> ${esc(refl)}</p>` : ''}
    ${oracao ? `<p class="v23-oracao"><i class="bi bi-chat-heart"></i> ${esc(oracao)}</p>` : ''}
    <div class="v15-plano-acoes">
      ${d.lido_hoje ? `<span class="badge verde"><i class="bi bi-check2-circle"></i> Você já leu hoje</span><button class="btn-topo" onclick="ACAD.ler(false)">Desfazer</button>`
                    : `<button class="btn-topo primario" onclick="ACAD.ler(true)"><i class="bi bi-check2"></i> Li hoje</button>`}
      ${membros > 1 ? `<small class="text-muted">${leram} de ${membros} da equipe já leram hoje</small>` : ''}</div></div>`;
}

function cartaoContinue(d){
  if (!d.eu) return '';
  const falta = ordenados(d).filter(c => c.publico !== 'dono' && !feito(c, d.eu));
  const prox = falta.find(c => c.obrigatorio) || falta[0];
  if (!prox) return `<div class="section-box"><div class="box-tit"><i class="bi bi-play-circle"></i> Continue de onde parou</div>
    <p class="text-sm"><i class="bi bi-trophy" style="color:var(--accent)"></i> Você concluiu tudo que está disponível. Parabéns!</p></div>`;
  const tr = d.trilhas.find(t => t.id === prox.trilha_id), t = TIPO[prox.tipo] || TIPO.link;
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-play-circle"></i> Continue de onde parou</div>
    <span class="v15-assin-tags">${tr ? `<span class="v15-chip">${esc(tr.titulo)}</span>` : ''}<span class="v15-chip"><i class="bi ${t[0]}"></i> ${t[1]}${prox.duracao ? ` · ${prox.duracao} min` : ''}</span>${prox.obrigatorio ? '<span class="v15-chip ouro">Obrigatório</span>' : ''}</span>
    <p style="margin:8px 0"><strong>${esc(prox.titulo)}</strong></p>
    <button class="btn-topo primario" onclick="ACAD.abrir('${prox.id}')"><i class="bi bi-play-fill"></i> Continuar</button></div>`;
}

function cartaoMissao(){
  const ok = lsGet(chaveMissao()) === '1';
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-bullseye"></i> Missão do dia</div>
    <p style="margin:0 0 10px">${esc(missaoDoDia())}</p>
    <button class="btn-topo ${ok ? '' : 'primario'}" onclick="ACAD.missao()">${ok ? '<i class="bi bi-check2-circle"></i> Feita · desfazer' : '<i class="bi bi-check2"></i> Fiz hoje'}</button></div>`;
}

function gradeTrilhas(d){
  return `<div class="v23-trilhas">${d.trilhas.map(t => { const pr = progresso(d, t), n = pr.n;
    return `<button class="v23-trilha" onclick="navegar('academia',{trilha:'${t.id}'})">
      <span class="v15-assin-tags">${pr.completa ? '<span class="badge verde"><i class="bi bi-award"></i> Concluída</span>' : ''}${d.admin ? `<span class="v15-chip">${esc(PUBLICO[t.publico] || '')}</span>` : ''}</span>
      <strong>${esc(t.titulo)}</strong>${t.descricao ? `<p class="text-sm text-muted">${esc(t.descricao)}</p>` : ''}
      ${pr.pc == null ? `<small class="text-muted">${n} conteúdo(s)</small>`
        : `<div class="v15-rank-v"><div class="v14-barra"><i style="width:${pr.pc}%"></i></div><b>${pr.pc}%</b></div><small class="text-muted">${d.eu ? `${pr.feitos} de ${n} concluídos` : `${n} conteúdo(s) · média da equipe`}</small>`}
    </button>`; }).join('')}</div>`;
}

function cartao(c){
  const d = A, t = TIPO[c.tipo] || TIPO.link, yt = c.tipo === 'youtube' ? idYoutube(c.url) : null, tr = d.trilhas.find(x => x.id === c.trilha_id);
  const verbo = c.tipo === 'texto' ? 'Ler' : c.tipo === 'pdf' ? 'Abrir PDF' : c.tipo === 'link' ? 'Abrir' : c.tipo === 'audio' ? 'Ouvir' : 'Assistir';
  const icone = c.tipo === 'texto' || c.tipo === 'pdf' ? 'bi-book' : c.tipo === 'audio' ? 'bi-headphones' : 'bi-play-circle';
  return `<div class="v15-aula">
    <button class="v15-aula-capa" onclick="ACAD.abrir('${c.id}')" aria-label="Abrir ${esc(c.titulo)}">
      ${yt ? `<img src="https://i.ytimg.com/vi/${yt}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">` : `<i class="bi ${t[0]}"></i>`}
      ${['youtube', 'vimeo', 'video'].includes(c.tipo) ? '<span class="v15-play"><i class="bi bi-play-fill"></i></span>' : ''}</button>
    <div class="v15-aula-tx">
      <span class="v15-assin-tags">${tr ? `<span class="v15-chip">${esc(tr.titulo)}</span>` : `<span class="v15-chip">${esc(c.categoria)}</span>`}<span class="v15-chip"><i class="bi ${t[0]}"></i> ${t[1]}${c.duracao ? ` · ${c.duracao} min` : ''}</span>
        ${c.obrigatorio ? '<span class="v15-chip ouro">Obrigatório</span>' : ''}${d.admin && c.publico !== 'todos' ? `<span class="v15-chip">${esc(PUBLICO[c.publico] || '')}</span>` : ''}${d.eu && feito(c, d.eu) ? '<span class="badge verde"><i class="bi bi-check2"></i> Feito</span>' : ''}
        <button class="v23-fav ${c.favorito ? 'on' : ''}" onclick="ACAD.fav('${c.id}')" aria-pressed="${!!c.favorito}" aria-label="${c.favorito ? 'Tirar dos favoritos' : 'Salvar nos favoritos'}"><i class="bi ${c.favorito ? 'bi-star-fill' : 'bi-star'}"></i></button></span>
      <strong>${esc(c.titulo)}</strong>
      ${c.descricao ? `<p>${esc(c.descricao)}</p>` : ''}
      ${c.publico !== 'dono' ? `<div class="v15-feito">${d.equipe.map(b => `<span class="${feito(c, b.id) ? 'ok' : ''}" title="${esc(b.nome)}: ${feito(c, b.id) ? 'concluiu' : 'ainda não'}">${esc(primeiro(b.nome).slice(0, 2).toUpperCase())}</span>`).join('')}</div>` : ''}
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="ACAD.abrir('${c.id}')"><i class="bi ${icone}"></i> ${verbo}</button>
        ${d.admin ? `<button class="btn-topo" onclick="ACAD.form('${c.id}')"><i class="bi bi-pencil"></i> Editar</button>` : ''}</div>
    </div></div>`;
}

TELAS.academia = (p = {}) => tela('Academia', () => rpc('academia_painel'), d => {
  A = d; A._p = p;
  const total = d.conteudos.length;
  if (!total) return `<div class="section-header"><h2>Academia</h2></div>
    ${cartaoDeus(d)}
    <div class="section-box v15-centro"><i class="bi bi-mortarboard" style="font-size:2rem;color:var(--accent)"></i>
      <h3 style="margin:8px 0">A Academia da equipe começa aqui</h3>
      <p class="text-sm text-muted" style="margin-bottom:14px">Junte vídeos, áudios, PDFs e o padrão de atendimento da casa, organizados em trilhas. Cada barbeiro marca o que já fez.</p>
      ${d.admin ? `<div class="v15-plano-acoes" style="justify-content:center">
        <button class="btn-topo primario" onclick="ACAD.iniciar(this)"><i class="bi bi-stars"></i> Começar com o padrão de atendimento</button>
        <button class="btn-topo" onclick="ACAD.form()"><i class="bi bi-plus-lg"></i> Adicionar conteúdo</button></div>` : '<p class="text-sm">Peça ao administrador para adicionar os conteúdos.</p>'}</div>`;
  const tri = p.trilha ? d.trilhas.find(t => t.id === p.trilha) : null;
  return tri ? vistaTrilha(d, tri) : home(d, p);
});

function home(d, p){
  const cat = p.cat || 'todas', cats = [...new Set([...CATS, ...d.conteudos.map(c => c.categoria)])].filter(c => d.conteudos.some(x => x.categoria === c));
  const C = ordenados(d).filter(c => cat === 'todas' || (cat === 'fav' ? c.favorito : c.categoria === cat));
  const bar = d.conteudos.filter(c => c.publico !== 'dono'), total = d.conteudos.length, obrig = bar.filter(c => c.obrigatorio).length, totB = bar.length;
  const media = d.equipe.length && totB ? Math.round(d.equipe.reduce((s, b) => s + b.feitos, 0) / (d.equipe.length * totB) * 100) : 0;
  const meu = d.eu ? d.equipe.find(b => b.id === d.eu) : null;
  const selos = d.eu ? d.trilhas.filter(t => progresso(d, t).completa) : [];
  return `
<div class="section-header"><h2>Academia</h2>${d.admin ? `<div class="v15-plano-acoes"><button class="btn-topo" onclick="ACAD.formTrilha()"><i class="bi bi-collection"></i> Nova trilha</button><button class="btn-topo primario" onclick="ACAD.form()"><i class="bi bi-plus-lg"></i> Novo conteúdo</button></div>` : ''}</div>
${cartaoDeus(d)}
<div class="v23-duo">${cartaoContinue(d)}${cartaoMissao()}</div>
<div class="v14-kpis">
  ${kpi('Conteúdos', total, `${obrig} obrigatório(s)`, 'destaque')}
  ${meu && totB ? kpi('Meu progresso', `${Math.round(meu.feitos / totB * 100)}%`, `${meu.feitos} de ${totB} · ${meu.obrigatorios_faltando} obrigatório(s) faltando`) : kpi('Equipe', `${media}%`, 'do conteúdo concluído')}
  ${kpi('Vídeos e áudios', d.conteudos.filter(c => ['youtube', 'vimeo', 'video', 'audio'].includes(c.tipo)).length, `${d.conteudos.filter(c => c.tipo === 'texto').length} leitura(s) · ${d.conteudos.filter(c => c.tipo === 'pdf').length} PDF(s)`)}
  ${kpi('Tempo total', `${d.conteudos.reduce((s, c) => s + num(c.duracao), 0)} min`, 'somando as durações')}
</div>
${d.admin && !d.trilhas.length ? `<div class="section-box v15-centro"><i class="bi bi-collection" style="font-size:1.6rem;color:var(--accent)"></i>
  <h3 style="margin:6px 0">Organize a Academia em trilhas</h3>
  <p class="text-sm text-muted" style="margin-bottom:12px">Cria as trilhas Fé e propósito, Atendimento, Vendas e Como usar o sistema, e coloca os conteúdos atuais nelas. Dá para editar tudo depois.</p>
  <button class="btn-topo primario" onclick="ACAD.trilhasPadrao(this)"><i class="bi bi-magic"></i> Criar trilhas padrão</button></div>` : ''}
${d.trilhas.length ? `<div class="box-tit" style="margin:4px 0 8px"><i class="bi bi-collection"></i> Trilhas</div>${gradeTrilhas(d)}` : ''}
${selos.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-award"></i> Meus selos</div><span class="v15-assin-tags">${selos.map(t => `<span class="v15-chip ouro"><i class="bi bi-award"></i> ${esc(t.titulo)}</span>`).join('')}</span></div>` : ''}
<div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Progresso da equipe</div>
  ${d.equipe.map(b => { const pc = totB ? Math.round(b.feitos / totB * 100) : 0;
    return `<div class="v15-rank"><div><strong>${esc(b.nome)}</strong><small>${b.feitos} de ${totB} · ${b.obrigatorios_faltando ? `<span class="vermelho">${b.obrigatorios_faltando} obrigatório(s) faltando</span>` : '<span class="verde">obrigatórios em dia</span>'}</small></div>
      <div class="v15-rank-v"><div class="v14-barra"><i style="width:${pc}%"></i></div><b>${pc}%</b></div></div>`; }).join('') || vazio('Cadastre a equipe em Configurações.')}</div>
<div class="box-tit" style="margin:4px 0 8px"><i class="bi bi-grid"></i> Todos os conteúdos</div>
<div class="v15-filtros grande">${[['todas', 'Todas'], ['fav', '★ Favoritos'], ...cats.map(c => [c, c])].map(([k, t]) => `<button class="${k === cat ? 'ativo' : ''}" onclick="navegar('academia',{cat:'${esc(k)}'})">${esc(t)}</button>`).join('')}</div>
<div class="v15-acad">${C.map(cartao).join('') || vazio(cat === 'fav' ? 'Toque na estrela de um conteúdo para salvar aqui.' : 'Nada nesta categoria.')}</div>`;
}

function vistaTrilha(d, t){
  const pr = progresso(d, t), L = doTrilha(d, t.id);
  return `
<div class="section-header"><h2>${esc(t.titulo)}</h2><div class="v15-plano-acoes"><button class="btn-topo" onclick="navegar('academia')"><i class="bi bi-arrow-left"></i> Academia</button>
  ${d.admin ? `<button class="btn-topo" onclick="ACAD.formTrilha('${t.id}')"><i class="bi bi-pencil"></i> Editar trilha</button><button class="btn-topo primario" onclick="ACAD.form(null,'${t.id}')"><i class="bi bi-plus-lg"></i> Novo conteúdo</button>` : ''}</div></div>
<div class="section-box">${t.descricao ? `<p style="margin:0 0 10px">${esc(t.descricao)}</p>` : ''}
  ${pr.pc == null ? `<small class="text-muted">${pr.n} conteúdo(s)</small>`
    : `<div class="v15-rank-v"><div class="v14-barra"><i style="width:${pr.pc}%"></i></div><b>${pr.pc}%</b></div>
       <small class="text-muted">${d.eu ? `${pr.feitos} de ${pr.n} concluídos` : 'média da equipe'}</small>${pr.completa ? ' <span class="badge verde"><i class="bi bi-award"></i> Concluída</span>' : ''}`}</div>
<div class="v15-acad">${L.map(cartao).join('') || vazio('Ainda não há conteúdos nesta trilha.')}</div>`;
}

const ACAD = window.ACAD = {
  async iniciar(btn){
    if (await acao('academia_iniciar', {}, btn, 'Conteúdos iniciais adicionados. Edite do jeito da casa!')) { await acao('academia_trilhas_padrao', {}, null); navegar('academia'); }
  },
  async trilhasPadrao(btn){ if (await acao('academia_trilhas_padrao', {}, btn, 'Trilhas criadas. Edite do jeito da casa!')) navegar('academia'); },

  /* ───────── Momento com Deus, missão e favoritos ───────── */
  async ler(feitoAgora){ if (await acao('devocional_ler', { p_feito: feitoAgora }, null, feitoAgora ? 'Que Deus abençoe o seu dia!' : null)) navegar('academia', (A && A._p) || {}); },
  missao(){ const k = chaveMissao(); lsSet(k, lsGet(k) === '1' ? null : '1'); navegar('academia', (A && A._p) || {}); },
  async fav(id){
    const c = A.conteudos.find(x => x.id === id); if (!c) return;
    if (await acao('academia_favoritar', { p_conteudo: id, p_fav: !c.favorito }, null)) navegar('academia', (A && A._p) || {});
  },

  /* ───────── assistir / ler ───────── */
  async abrir(id){
    const c = A.conteudos.find(x => x.id === id); let corpo = '';
    if (c.tipo === 'youtube') { const y = idYoutube(c.url);
      corpo = y ? `<div class="v15-video"><iframe src="https://www.youtube-nocookie.com/embed/${y}?rel=0" title="${esc(c.titulo)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`
                : `<p><a href="${esc(c.url)}" target="_blank" rel="noopener">Abrir o vídeo</a></p>`; }
    else if (c.tipo === 'vimeo') { const v = idVimeo(c.url);
      corpo = v ? `<div class="v15-video"><iframe src="https://player.vimeo.com/video/${v}" title="${esc(c.titulo)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>`
                : `<p><a href="${esc(c.url)}" target="_blank" rel="noopener">Abrir o vídeo</a></p>`; }
    else if (ehMidia(c.tipo)) {
      const { data, error } = await (await Equipe.sb()).storage.from('academia').createSignedUrl(c.arquivo, 3600);
      if (error || !data) return DB.toast('Não consegui abrir o arquivo. Confira se a pasta "academia" existe no Supabase.', 'erro', 6000);
      if (c.tipo === 'pdf') { window.open(data.signedUrl, '_blank', 'noopener'); corpo = '<p class="text-sm text-muted">O PDF abriu em outra aba.</p>'; }
      else if (c.tipo === 'audio') corpo = `<div class="v23-audio"><i class="bi bi-headphones"></i><audio src="${esc(data.signedUrl)}" controls preload="metadata"></audio></div>`;
      else corpo = `<div class="v15-video"><video src="${esc(data.signedUrl)}" controls playsinline preload="metadata"></video></div>`; }
    else if (c.tipo === 'link') { window.open(c.url, '_blank', 'noopener'); corpo = `<p class="text-sm text-muted">O conteúdo abriu em outra aba. <a href="${esc(c.url)}" target="_blank" rel="noopener">Abrir de novo</a></p>`; }
    else corpo = `<div class="v15-leitura">${esc(c.texto || '').replace(/\n/g, '<br>')}</div>`;
    const marcar = c.publico === 'dono' ? '' : A.admin
      ? `<div class="box-tit" style="margin-top:14px"><i class="bi bi-check2-square"></i> Quem já concluiu</div>${A.equipe.map(b => `<label class="v15-check"><input type="checkbox" ${feito(c, b.id) ? 'checked' : ''} onchange="ACAD.marcar('${c.id}','${b.id}',this.checked)"> ${esc(b.nome)}</label>`).join('')}`
      : A.eu ? `<button class="btn-modal primario" style="margin-top:14px" onclick="ACAD.marcar('${c.id}','${A.eu}',${!feito(c, A.eu)},true)">${feito(c, A.eu) ? '<i class="bi bi-arrow-counterclockwise"></i> Desmarcar' : '<i class="bi bi-check2-circle"></i> Marcar como concluído'}</button>` : '';
    janela(`<i class="bi bi-mortarboard"></i> ${esc(c.titulo)}`, `${c.descricao ? `<p class="text-sm" style="margin-bottom:10px">${esc(c.descricao)}</p>` : ''}${corpo}${marcar}`, true);
  },
  async marcar(id, prof, feitoAgora, fecharDepois){
    const r = await acao('academia_concluir', { p_conteudo: id, p_profissional: prof, p_feito: feitoAgora }, null);
    if (!r) return;
    const c = A.conteudos.find(x => x.id === id); c.feito_por = (c.feito_por || []).filter(x => x !== prof); if (feitoAgora) c.feito_por.push(prof);
    DB.toast(feitoAgora ? 'Marcado como concluído. Muito bem!' : 'Desmarcado.', 'sucesso');
    if (fecharDepois) fechar();
    if (fecharDepois || !document.getElementById('modal-v15')) navegar('academia');
  },

  /* ───────── adicionar / editar ───────── */
  form(id, trilhaPadrao){
    const c = id ? A.conteudos.find(x => x.id === id) : { tipo: 'youtube', categoria: 'Atendimento', trilha_id: trilhaPadrao || (A._p && A._p.trilha) || '', publico: 'todos' };
    const tipos = [['youtube', 'Link do YouTube', 'recomendado: suba no YouTube como "Não listado"'], ['video', 'Enviar vídeo', 'do celular ou computador, até 50 MB'], ['audio', 'Enviar áudio', 'mp3 ou m4a, até 50 MB'],
                   ['vimeo', 'Link do Vimeo', ''], ['link', 'Outro link', 'Google Drive, site, aula online'], ['pdf', 'Enviar PDF', 'até 50 MB'], ['texto', 'Texto', 'escrever o passo a passo aqui']];
    janela(`<i class="bi bi-mortarboard"></i> ${id ? 'Editar conteúdo' : 'Novo conteúdo'}`, `
      <div class="campo"><label for="acTit">Título</label><input id="acTit" maxlength="90" value="${esc(c.titulo || '')}" placeholder="Ex.: Degradê na navalha"></div>
      <div class="campo-row"><div class="campo"><label for="acCat">Categoria</label><input id="acCat" list="acCats" maxlength="30" value="${esc(c.categoria || '')}"><datalist id="acCats">${CATS.map(x => `<option value="${x}">`).join('')}</datalist></div>
        <div class="campo"><label for="acDur">Duração (min)</label><input id="acDur" inputmode="numeric" maxlength="3" value="${c.duracao ?? ''}"></div></div>
      <div class="campo-row"><div class="campo"><label for="acTri">Trilha</label><select id="acTri"><option value="">Sem trilha</option>${A.trilhas.map(t => `<option value="${t.id}" ${t.id === c.trilha_id ? 'selected' : ''}>${esc(t.titulo)}</option>`).join('')}</select></div>
        <div class="campo"><label for="acPub">Quem vê</label><select id="acPub">${Object.entries(PUBLICO).map(([k, t]) => `<option value="${k}" ${k === (c.publico || 'todos') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="campo"><label>Tipo</label><div class="v15-radios">${tipos.map(([k, t, s]) => `<label><input type="radio" name="acTipo" value="${k}" ${c.tipo === k ? 'checked' : ''} onchange="ACAD.trocaTipo()"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div></div>
      <div id="acExtra"></div>
      <div class="campo"><label for="acDesc">Descrição (opcional)</label><input id="acDesc" maxlength="200" value="${esc(c.descricao || '')}"></div>
      <label class="v15-check"><input type="checkbox" id="acObr" ${c.obrigatorio ? 'checked' : ''}> Obrigatório para a equipe</label>
      <button class="btn-modal primario" id="acOk" onclick="ACAD.salvar(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>
      ${id ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="ACAD.excluir('${id}', this)"><i class="bi bi-trash"></i> Apagar conteúdo</button>` : ''}`, true);
    ACAD._c = c; ACAD.trocaTipo();
  },
  trocaTipo(){
    const t = (document.querySelector('input[name="acTipo"]:checked') || {}).value, c = ACAD._c || {}, el = document.getElementById('acExtra');
    if (['youtube', 'vimeo', 'link'].includes(t)) el.innerHTML = `<div class="campo"><label for="acUrl">Link</label><input id="acUrl" inputmode="url" value="${esc(c.tipo === t ? c.url || '' : '')}" placeholder="https://"></div>
      ${t === 'youtube' ? '<p class="text-sm text-muted" style="margin:-4px 0 10px">No YouTube: Criar → Enviar vídeo → Visibilidade: <b>Não listado</b>. Depois toque em Compartilhar e cole o link aqui.</p>' : ''}`;
    else if (ehMidia(t)) el.innerHTML = `<div class="campo"><label for="acArq">Arquivo</label>
      <input id="acArq" type="file" accept="${t === 'pdf' ? 'application/pdf' : t === 'audio' ? 'audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/ogg,audio/webm,.mp3,.m4a' : 'video/mp4,video/quicktime,video/webm'}">
      ${c.tipo === t && c.arquivo ? '<small class="text-muted">Já tem um arquivo. Escolha outro só se quiser trocar.</small>' : `<small class="text-muted">Até 50 MB. ${t === 'video' ? 'Vídeo maior? Use o YouTube não listado.' : ''}</small>`}</div>`;
    else el.innerHTML = `<div class="campo"><label for="acTxt">Texto</label><textarea id="acTxt" rows="8" class="v15-texto" maxlength="5000">${esc(c.texto || '')}</textarea></div>`;
  },
  async salvar(id){
    const t = (document.querySelector('input[name="acTipo"]:checked') || {}).value, btn = document.getElementById('acOk'), c = ACAD._c || {};
    const dados = { id, titulo: document.getElementById('acTit').value, categoria: document.getElementById('acCat').value, tipo: t,
      duracao: document.getElementById('acDur').value.replace(/\D/g, ''), descricao: document.getElementById('acDesc').value, obrigatorio: document.getElementById('acObr').checked,
      trilha_id: document.getElementById('acTri').value, publico: document.getElementById('acPub').value };
    if (['youtube', 'vimeo', 'link'].includes(t)) dados.url = document.getElementById('acUrl').value.trim();
    if (t === 'youtube' && dados.url && !idYoutube(dados.url)) return DB.toast('Esse não parece um link do YouTube.', 'aviso');
    if (t === 'texto') dados.texto = document.getElementById('acTxt').value;
    if (ehMidia(t)) {
      const f = (document.getElementById('acArq').files || [])[0];
      if (!f && !(c.tipo === t && c.arquivo)) return DB.toast('Escolha o arquivo.', 'aviso');
      if (f) {
        if (f.size > LIMITE) return DB.toast('Arquivo maior que 50 MB. Suba no YouTube como "Não listado" e cole o link.', 'aviso', 7000);
        btn.disabled = true; btn.innerHTML = '<i class="bi bi-cloud-arrow-up"></i> Enviando… não feche a tela';
        const ext = (f.name.split('.').pop() || (t === 'pdf' ? 'pdf' : t === 'audio' ? 'mp3' : 'mp4')).toLowerCase().replace(/[^a-z0-9]/g, '');
        const caminho = `${A.empresa_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await (await Equipe.sb()).storage.from('academia').upload(caminho, f, { contentType: f.type, upsert: false });
        if (error) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check2"></i> Salvar';
          return DB.toast(/bucket/i.test(error.message) ? 'Falta criar a pasta "academia" no Supabase (Storage).' : 'Não consegui enviar: ' + error.message, 'erro', 7000); }
        dados.arquivo = caminho;
      } else dados.arquivo = c.arquivo;
    }
    const r = await acao('academia_salvar', { p: dados }, btn, 'Conteúdo salvo.');
    if (r) { fechar(); navegar('academia'); }
  },
  async excluir(id, btn){
    if (!ACAD._conf || ACAD._conf !== id) { ACAD._conf = id; return DB.toast('Toque de novo para apagar de vez.', 'aviso'); }
    const r = await acao('academia_excluir', { p_id: id }, btn, 'Conteúdo apagado.');
    if (!r) return;
    if (r.arquivo) { try { await (await Equipe.sb()).storage.from('academia').remove([r.arquivo]); } catch(_){} }
    fechar(); navegar('academia');
  },

  /* ───────── trilhas ───────── */
  formTrilha(id){
    const t = id ? A.trilhas.find(x => x.id === id) : { publico: 'todos' };
    janela(`<i class="bi bi-collection"></i> ${id ? 'Editar trilha' : 'Nova trilha'}`, `
      <div class="campo"><label for="trNome">Nome da trilha</label><input id="trNome" maxlength="60" value="${esc(t.titulo || '')}" placeholder="Ex.: Atendimento que encanta"></div>
      <div class="campo"><label for="trDesc">Descrição (opcional)</label><input id="trDesc" maxlength="120" value="${esc(t.descricao || '')}"></div>
      <div class="campo"><label for="trPub">Quem vê</label><select id="trPub">${Object.entries(PUBLICO).map(([k, x]) => `<option value="${k}" ${k === t.publico ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <button class="btn-modal primario" onclick="ACAD.salvarTrilha(${id ? `'${id}'` : 'null'}, this)"><i class="bi bi-check2"></i> Salvar</button>
      ${id ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="ACAD.excluirTrilha('${id}', this)"><i class="bi bi-trash"></i> Apagar trilha</button>
        <p class="text-sm text-muted" style="margin-top:6px">Os conteúdos da trilha não são apagados: ficam sem trilha.</p>` : ''}`, true);
  },
  async salvarTrilha(id, btn){
    const r = await acao('academia_trilha_salvar', { p: { id, titulo: document.getElementById('trNome').value, descricao: document.getElementById('trDesc').value, publico: document.getElementById('trPub').value } }, btn, 'Trilha salva.');
    if (r) { fechar(); navegar('academia', id ? { trilha: id } : {}); }
  },
  async excluirTrilha(id, btn){
    if (!ACAD._confT || ACAD._confT !== id) { ACAD._confT = id; return DB.toast('Toque de novo para apagar a trilha.', 'aviso'); }
    if (await acao('academia_trilha_excluir', { p_id: id }, btn, 'Trilha apagada.')) { fechar(); navegar('academia'); }
  },
};
TITULOS.academia = 'Academia';
})();
