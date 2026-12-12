/* ═══════════════════════════════════════════════
   v19-escola.js · Academia: Cursos (para barbeiros de fora), professores e
   parceiros, lotes, aulas, alunos · Palavra para o seu negócio (devocional)
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, numBR, dataBR, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio, abas } = V15;
const chip = (t, c) => `<span class="v15-chip ${c || ''}">${t}</span>`;
const v = id => (document.getElementById(id) || {}).value;
const marcado = id => !!(document.getElementById(id) || {}).checked;
const LINK = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'academia.html';
const FORM = { online: 'Online', presencial: 'Presencial', hibrido: 'Online + presencial' };
const ST = { rascunho: ['Rascunho', ''], publicado: ['À venda', 'verde'], encerrado: ['Encerrado', ''] };
const TIPOS = [['youtube', 'Link do YouTube', 'recomendado: "Não listado"'], ['video', 'Enviar vídeo', 'até 50 MB'], ['vimeo', 'Link do Vimeo', ''], ['link', 'Outro link', 'aula ao vivo, Drive'], ['pdf', 'Enviar PDF', 'apostila'], ['texto', 'Texto', '']];
let CP = null, CD = null, DV = null;

const barra = atual => abas('', atual, [['equipe', 'Treinamentos da equipe'], ['cursos', 'Cursos e alunos'], ['devocional', 'Palavra para negócios']])
  .replace(/navegar\('',\{aba:'equipe'\}\)/, "navegar('academia')").replace(/navegar\('',\{aba:'cursos'\}\)/, "navegar('cursos')").replace(/navegar\('',\{aba:'devocional'\}\)/, "navegar('devocional')");

/* Academia da equipe ganha as abas */
const academia0 = TELAS.academia;
TELAS.academia = p => { const r = academia0(p); return r instanceof Promise ? r.then(h => barra('equipe') + h) : barra('equipe') + r; };

/* reduz uma imagem escolhida para caber no banco */
function imagem(input, larg, alt){
  return new Promise((ok, falha) => {
    const f = input.files && input.files[0]; if (!f) return ok(null);
    if (!/^image\//.test(f.type)) return falha(new Error('Escolha uma imagem.'));
    const img = new Image(); img.onload = () => {
      const r = Math.min(larg / img.width, alt / img.height, 1), c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .8)); URL.revokeObjectURL(img.src);
    }; img.onerror = () => falha(new Error('Não consegui ler a imagem.')); img.src = URL.createObjectURL(f);
  });
}

/* ───────── CURSOS ───────── */
TELAS.cursos = () => tela('Cursos', () => rpc('cursos_painel'), d => {
  CP = d; const ativos = d.cursos.reduce((a, c) => a + c.ativos, 0), receita = d.cursos.reduce((a, c) => a + num(c.receita), 0), conf = d.cursos.reduce((a, c) => a + c.conferir, 0);
  return `${barra('cursos')}<div class="section-header"><h2>Cursos e alunos</h2><div class="v15-plano-acoes">
    <button class="btn-topo" onclick="ESC.profs()"><i class="bi bi-person-video3"></i> Professores</button>
    <button class="btn-topo primario" onclick="ESC.curso()"><i class="bi bi-plus-lg"></i> Novo curso</button></div></div>
  <div class="v14-kpis">${kpi('Alunos ativos', ativos, `${d.cursos.length} curso(s)`, 'destaque')}${kpi('Receita dos cursos', moeda(receita), 'inscrições confirmadas')}
    ${kpi('Pix para conferir', conf, conf ? 'abra o curso para confirmar' : 'tudo em dia')}${kpi('Página da Academia', '<a href="academia.html" target="_blank" rel="noopener">Abrir</a>', `<a href="#" onclick="event.preventDefault();navigator.clipboard.writeText('${LINK()}').then(()=>DB.toast('Link copiado','sucesso'))">copiar link</a>`)}</div>
  <div class="v15-acad">${d.cursos.map(c => `<div class="v15-aula"><button class="v15-aula-capa" onclick="navegar('curso',{id:'${c.id}'})" aria-label="Abrir ${esc(c.titulo)}">
      ${c.capa ? `<img src="${esc(c.capa)}" alt="">` : '<i class="bi bi-mortarboard"></i>'}</button>
    <div class="v15-aula-tx"><span class="v15-assin-tags">${chip(ST[c.status][0], ST[c.status][1])}${chip(FORM[c.formato])}${c.conferir ? chip(c.conferir + ' Pix para conferir', 'ouro') : ''}</span>
      <strong>${esc(c.titulo)}</strong><p>${c.instrutor ? 'com ' + esc(c.instrutor) + ' · ' : ''}${c.aulas} aula(s)${c.data_inicio ? ' · início ' + dataBR(c.data_inicio) : ''}</p>
      <p>${c.ativos} aluno(s) · ${moeda(c.receita)}${c.lote ? ` · ${esc(c.lote.nome)} ${moeda(c.lote.preco)}` : ' · sem lote à venda'}</p>
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="navegar('curso',{id:'${c.id}'})"><i class="bi bi-gear"></i> Gerenciar</button></div></div></div>`).join('')
    || `<div class="section-box v15-centro"><i class="bi bi-mortarboard" style="font-size:2rem;color:var(--accent)"></i><h3 style="margin:8px 0">Monte o primeiro curso</h3>
      <p class="text-sm text-muted" style="margin-bottom:12px">Cadastre o professor (o dono ou um parceiro), crie o curso, coloque as aulas e os lotes e publique. Os alunos se inscrevem e pagam pela página da Academia.</p>
      <button class="btn-topo primario" onclick="ESC.curso()"><i class="bi bi-plus-lg"></i> Novo curso</button></div>`}</div>`;
});

TELAS.curso = (p = {}) => tela('Curso', () => rpc('curso_detalhe', { p_id: p.id }), c => {
  if (!c) return '<div class="section-box">Curso não encontrado.</div>';
  CD = c; const aba = p.aba || 'aulas', conf = c.alunos.filter(a => a.status === 'aguardando' && a.informado).length;
  const mods = [...new Set(c.aulas.map(a => a.modulo))], receita = c.alunos.filter(a => a.status === 'ativa').reduce((s, a) => s + num(a.valor), 0);
  return `${barra('cursos')}<div class="section-header"><h2><button class="btn-topo" onclick="navegar('cursos')" aria-label="Voltar"><i class="bi bi-arrow-left"></i></button> ${esc(c.titulo)}</h2>
    <div class="v15-plano-acoes">${chip(ST[c.status][0], ST[c.status][1])}
      ${c.status !== 'publicado' ? `<button class="btn-topo primario" onclick="ESC.status('publicado',this)"><i class="bi bi-megaphone"></i> Publicar</button>` : `<button class="btn-topo" onclick="ESC.status('encerrado',this)">Encerrar inscrições</button>`}
      <a class="btn-topo" href="academia.html#curso=${c.id}" target="_blank" rel="noopener" style="text-decoration:none"><i class="bi bi-eye"></i> Ver página</a>
      <button class="btn-topo" onclick="ESC.curso('${c.id}')"><i class="bi bi-pencil"></i> Dados</button></div></div>
  <div class="v14-kpis">${kpi('Alunos', c.alunos.filter(a => a.status === 'ativa').length, `${c.alunos.filter(a => a.status === 'aguardando').length} aguardando pagamento`, 'destaque')}
    ${kpi('Receita', moeda(receita), c.repasse_pct ? `repasse ao parceiro (${num(c.repasse_pct)}%): ${moeda(receita * num(c.repasse_pct) / 100)}` : 'inscrições confirmadas')}
    ${kpi('Lote à venda', c.lote ? moeda(c.lote.preco) : '—', c.lote ? esc(c.lote.nome) + (c.lote.restam != null ? ` · ${c.lote.restam} vaga(s)` : '') : 'crie ou ajuste um lote')}
    ${kpi('Aulas', c.aulas.length, `${c.aulas.reduce((s, a) => s + num(a.duracao_min), 0)} min no total`)}</div>
  ${abas('curso', aba, [['aulas', 'Aulas', c.aulas.length], ['lotes', 'Lotes', c.lotes.length], ['alunos', 'Alunos', conf || c.alunos.length]]).replace(/navegar\('curso',\{aba:'(\w+)'\}\)/g, `navegar('curso',{id:'${c.id}',aba:'$1'})`)}
  ${aba === 'aulas' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-collection-play"></i> Conteúdo<button class="btn-topo primario" style="margin-left:auto" onclick="ESC.aula()"><i class="bi bi-plus-lg"></i> Aula</button></div>
    ${mods.map(m => `<p class="esc-mod-tit">${esc(m)}</p>${c.aulas.filter(a => a.modulo === m).map(a => `<div class="v15-rank"><div><strong>${esc(a.titulo)} ${a.gratis ? chip('Grátis', 'ouro') : ''}</strong>
      <small>${(TIPOS.find(t => t[0] === a.tipo) || [])[1] || a.tipo}${a.duracao_min ? ' · ' + a.duracao_min + ' min' : ''}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="ESC.mover('${a.id}',-1)" aria-label="Subir"><i class="bi bi-arrow-up"></i></button><button class="btn-topo" onclick="ESC.mover('${a.id}',1)" aria-label="Descer"><i class="bi bi-arrow-down"></i></button>
        <button class="btn-topo" onclick="ESC.aula('${a.id}')"><i class="bi bi-pencil"></i></button></div></div>`).join('')}`).join('') || vazio('Nenhuma aula ainda. Curso presencial também pode ter aulas de apoio (apostila, vídeo de revisão).')}
    <p class="text-sm text-muted" style="margin-top:8px">Marque "Grátis" em 1 aula de amostra: quem visita a página assiste antes de comprar.</p></div>`
  : aba === 'lotes' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-tags"></i> Lotes<button class="btn-topo primario" style="margin-left:auto" onclick="ESC.lote()"><i class="bi bi-plus-lg"></i> Lote</button></div>
    <p class="text-sm text-muted mb-16">O lote à venda é o primeiro da lista que ainda tem vaga e não passou da data. Quando acaba, o próximo entra sozinho.</p>
    ${c.lotes.map(l => `<div class="v15-rank"><div><strong>${esc(l.nome)} · ${num(l.preco) ? moeda(l.preco) : 'Grátis'} ${c.lote && c.lote.id === l.id ? chip('À venda agora', 'verde') : ''}</strong>
      <small>${l.vendidos} vendido(s)${l.vagas ? ' de ' + l.vagas : ''}${l.ate ? ' · até ' + dataBR(l.ate) : ''}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="ESC.lote('${l.id}')"><i class="bi bi-pencil"></i></button><button class="btn-topo" onclick="ESC.loteExcluir('${l.id}',this)"><i class="bi bi-trash"></i></button></div></div>`).join('') || vazio('Ex.: 1º lote R$ 497 (10 vagas, até dia 10) · 2º lote R$ 697.')}</div>`
  : `<div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Alunos<button class="btn-topo primario" style="margin-left:auto" onclick="ESC.manual()"><i class="bi bi-person-plus"></i> Inscrever no balcão</button></div>
    ${c.alunos.map(a => `<div class="v15-rank"><div><strong>${esc(a.nome)} ${wa(a.whatsapp, `Oi, ${primeiro(a.nome)}! Sobre o curso ${c.titulo}: `)}</strong>
      <small>${esc(a.lote || '')} · ${moeda(a.valor)}${a.status === 'ativa' ? ` · ${a.feitas} de ${c.aulas.length} aula(s)${a.concluido_em ? ' · concluiu 🎓' : ''}` : ''}</small>
      <small>${a.status === 'ativa' ? chip('Ativo', 'verde') : chip(a.informado ? 'Pix informado: conferir' : 'Aguardando pagamento', 'ouro')}</small></div>
      <div class="v15-plano-acoes">${a.status === 'aguardando' ? `<button class="btn-topo primario" onclick="ESC.confirmar('${a.id}',this)"><i class="bi bi-check2"></i> Recebi o Pix</button>` : ''}
        <button class="btn-topo" onclick="ESC.cancelar('${a.id}',this)">Cancelar</button></div></div>`).join('') || vazio('Nenhum aluno ainda. Publique o curso e divulgue o link da Academia.')}</div>`}`;
});

/* ───────── DEVOCIONAL ───────── */
const devTexto = d => `🙏 *Palavra de hoje para o seu negócio*\n\n*${d.titulo}* (${d.ref})\n\n${d.texto}${d.pratica ? '\n\n👉 Para hoje: ' + d.pratica : ''}${d.oracao ? '\n\n🙌 ' + d.oracao : ''}\n\n${LINK()}`;
TELAS.devocional = () => tela('Palavra para negócios', () => rpc('devocionais_painel'), d => {
  DV = d; const h = d.hoje;
  return `${barra('devocional')}<div class="section-header"><h2>Palavra para o seu negócio</h2><button class="btn-topo primario" onclick="ESC.dev()"><i class="bi bi-plus-lg"></i> Escrever</button></div>
  <p class="text-sm text-muted mb-16">Aparece todo dia na página da Academia, para os alunos e barbeiros parceiros. Se não tiver uma marcada para o dia, entra uma das ${d.padrao} palavras prontas (ou as suas sem data), uma por dia.</p>
  ${h ? `<div class="section-box esc-dev-painel"><small><i class="bi bi-brightness-high"></i> Hoje</small><h3>${esc(h.titulo)}</h3><b>${esc(h.ref)}</b><p>${esc(h.texto)}</p>
    ${h.pratica ? `<p><b>Para hoje:</b> ${esc(h.pratica)}</p>` : ''}${h.oracao ? `<p><i>${esc(h.oracao)}</i></p>` : ''}
    <div class="v15-plano-acoes"><a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(devTexto(h))}"><i class="bi bi-whatsapp"></i> Mandar no grupo</a></div></div>` : ''}
  <div class="section-box"><div class="box-tit"><i class="bi bi-journal-text"></i> Escritas pelo dono</div>
    ${d.meus.map(x => `<div class="v15-rank"><div><strong>${esc(x.titulo)}</strong><small>${esc(x.ref)} · ${x.data ? 'para ' + dataBR(x.data) : 'entra no rodízio'}${x.autor ? ' · ' + esc(x.autor) : ''}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="ESC.dev('${x.id}')"><i class="bi bi-pencil"></i></button></div></div>`).join('') || vazio('Escreva a sua ou peça para a IA ajudar a escrever.')}</div>`;
});

/* ───────── ações ───────── */
const ESC = window.ESC = {
  curso(id){
    const c = id ? CD : { formato: 'online', nivel: 'Todos os níveis', certificado: true }, ins = (id ? CD.instrutores : CP.instrutores.filter(i => i.ativo));
    janela(`<i class="bi bi-mortarboard"></i> ${id ? 'Dados do curso' : 'Novo curso'}`, `
      <div class="campo"><label for="cuT">Nome do curso</label><input id="cuT" maxlength="90" value="${esc(c.titulo || '')}" placeholder="Ex.: Prótese capilar do zero"></div>
      <div class="campo"><label for="cuS">Frase curta</label><input id="cuS" maxlength="140" value="${esc(c.subtitulo || '')}" placeholder="Ex.: da avaliação à manutenção, com prática"></div>
      <div class="campo"><label for="cuI">Professor</label><select id="cuI"><option value="">—</option>${ins.map(i => `<option value="${i.id}" ${i.id === c.instrutor_id ? 'selected' : ''}>${esc(i.nome)}${i.parceiro ? ' (parceiro)' : ''}</option>`).join('')}</select>
        <small class="text-muted">Cadastre em "Professores" na tela de cursos.</small></div>
      <div class="campo-row"><div class="campo"><label for="cuF">Formato</label><select id="cuF">${Object.entries(FORM).map(([k, t]) => `<option value="${k}" ${c.formato === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="campo"><label for="cuD">Início (opcional)</label><input id="cuD" type="date" value="${esc(c.data_inicio || '')}"></div>
        <div class="campo"><label for="cuH">Horário (opcional)</label><input id="cuH" maxlength="40" value="${esc(c.horario || '')}" placeholder="Seg 19h às 22h"></div></div>
      <div class="campo-row"><div class="campo"><label for="cuC">Carga horária (h)</label><input id="cuC" inputmode="numeric" value="${c.carga_horas ?? ''}"></div>
        <div class="campo"><label for="cuV">Vagas no total</label><input id="cuV" inputmode="numeric" value="${c.vagas ?? ''}" placeholder="vazio = sem limite"></div>
        <div class="campo"><label for="cuN">Nível</label><input id="cuN" maxlength="40" value="${esc(c.nivel || '')}"></div></div>
      <div class="campo"><label for="cuL">Local (presencial)</label><input id="cuL" maxlength="140" value="${esc(c.local || '')}" placeholder="Thiago Prado Barbearia · Rua 4, 717"></div>
      <div class="campo"><label for="cuX">Sobre o curso</label><textarea id="cuX" rows="5" class="v15-texto" maxlength="3000">${esc(c.descricao || '')}</textarea></div>
      <div class="campo"><label for="cuCapa">Capa (imagem, opcional)</label><input id="cuCapa" type="file" accept="image/*">${c.capa ? '<small class="text-muted">Já tem capa. Escolha outra só para trocar.</small>' : ''}</div>
      <label class="v15-check"><input type="checkbox" id="cuCert" ${c.certificado !== false ? 'checked' : ''}> Dá certificado ao concluir as aulas</label>
      <button class="btn-modal primario" id="cuOk" onclick="ESC.salvarCurso(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>
      ${id ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="ESC.excluirCurso('${id}',this)"><i class="bi bi-trash"></i> Apagar curso</button>` : ''}`, true);
  },
  async salvarCurso(id){
    const btn = document.getElementById('cuOk'); let capa = null;
    try { capa = await imagem(document.getElementById('cuCapa'), 960, 540); } catch(e){ return DB.toast(e.message, 'aviso'); }
    const p = { id, titulo: v('cuT'), subtitulo: v('cuS'), instrutor_id: v('cuI'), formato: v('cuF'), data_inicio: v('cuD'), horario: v('cuH'), carga_horas: v('cuC'),
      vagas: v('cuV'), nivel: v('cuN'), local: v('cuL'), descricao: v('cuX'), certificado: marcado('cuCert') };
    if (capa) p.capa = capa;
    const r = await acao('curso_salvar', { p }, btn, 'Curso salvo.');
    if (r) { fechar(); navegar('curso', { id: r.id }); }
  },
  async excluirCurso(id, btn){
    if (!btn.dataset.ok) { btn.dataset.ok = 1; btn.innerHTML = 'Toque de novo para apagar'; return; }
    const r = await acao('curso_excluir', { p_id: id }, btn, 'Curso apagado.');
    if (r) { if ((r.arquivos || []).length) try { await (await Equipe.sb()).storage.from('academia').remove(r.arquivos); } catch(_){} fechar(); navegar('cursos'); }
  },
  async status(st, btn){ if (await acao('curso_status', { p_id: CD.id, p_status: st }, btn, st === 'publicado' ? 'Publicado! Já aparece na página da Academia.' : 'Inscrições encerradas.')) navegar('curso', { id: CD.id }); },

  profs(){
    janela('<i class="bi bi-person-video3"></i> Professores e parceiros', `${CP.instrutores.map(i => `<div class="v15-rank"><div><strong>${esc(i.nome)} ${i.parceiro ? chip('Parceiro', 'ouro') : chip('Da casa')}</strong>
      <small>${i.parceiro ? 'repasse ' + num(i.repasse_pct) + '% das inscrições' : ''}${i.ativo ? '' : ' · inativo'}</small></div>
      <button class="btn-topo" onclick="ESC.prof('${i.id}')"><i class="bi bi-pencil"></i></button></div>`).join('') || vazio('Cadastre o Thiago e os barbeiros parceiros que vão dar curso.')}
      <button class="btn-modal primario" style="margin-top:10px" onclick="ESC.prof()"><i class="bi bi-plus-lg"></i> Novo professor</button>`);
  },
  prof(id){
    const i = id ? CP.instrutores.find(x => x.id === id) : { parceiro: false, repasse_pct: 0, ativo: true };
    janela(`<i class="bi bi-person-video3"></i> ${id ? 'Editar professor' : 'Novo professor'}`, `
      <div class="campo"><label for="prN">Nome</label><input id="prN" maxlength="80" value="${esc(i.nome || '')}"></div>
      <div class="campo"><label for="prB">Sobre (aparece na página)</label><textarea id="prB" rows="3" class="v15-texto" maxlength="400">${esc(i.bio || '')}</textarea></div>
      <div class="campo-row"><div class="campo"><label for="prI">Instagram</label><input id="prI" maxlength="40" value="${esc(i.instagram || '')}" placeholder="@usuario"></div>
        <div class="campo"><label for="prF">Foto</label><input id="prF" type="file" accept="image/*"></div></div>
      <label class="v15-check"><input type="checkbox" id="prP" ${i.parceiro ? 'checked' : ''}> Barbeiro parceiro (de fora)</label>
      <div class="campo" style="max-width:240px"><label for="prR">Repasse ao parceiro (% das inscrições)</label><input id="prR" inputmode="decimal" value="${num(i.repasse_pct)}"></div>
      ${id ? `<label class="v15-check"><input type="checkbox" id="prA" ${i.ativo ? 'checked' : ''}> Ativo</label>` : ''}
      <button class="btn-modal primario" id="prOk" onclick="ESC.salvarProf(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarProf(id){
    let foto = null; try { foto = await imagem(document.getElementById('prF'), 320, 320); } catch(e){ return DB.toast(e.message, 'aviso'); }
    const p = { id, nome: v('prN'), bio: v('prB'), instagram: v('prI'), parceiro: marcado('prP'), repasse_pct: String(numBR(v('prR') || '0')), ativo: id ? marcado('prA') : true };
    if (foto) p.foto = foto;
    if (await acao('instrutor_salvar', { p }, document.getElementById('prOk'), 'Professor salvo.')) { fechar(); navegar('cursos'); }
  },

  aula(id){
    const a = id ? CD.aulas.find(x => x.id === id) : { tipo: 'youtube', modulo: (CD.aulas[CD.aulas.length - 1] || {}).modulo || 'Módulo 1' };
    const mods = [...new Set(CD.aulas.map(x => x.modulo))];
    janela(`<i class="bi bi-collection-play"></i> ${id ? 'Editar aula' : 'Nova aula'}`, `
      <div class="campo-row"><div class="campo"><label for="auM">Módulo</label><input id="auM" list="auMods" maxlength="60" value="${esc(a.modulo || '')}"><datalist id="auMods">${mods.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
        <div class="campo"><label for="auD">Duração (min)</label><input id="auD" inputmode="numeric" value="${a.duracao_min ?? ''}"></div></div>
      <div class="campo"><label for="auT">Título</label><input id="auT" maxlength="100" value="${esc(a.titulo || '')}"></div>
      <div class="campo"><label>Tipo</label><div class="v15-radios">${TIPOS.map(([k, t, s]) => `<label><input type="radio" name="auTipo" value="${k}" ${a.tipo === k ? 'checked' : ''} onchange="ESC.tipo()"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div></div>
      <div id="auExtra"></div>
      <label class="v15-check"><input type="checkbox" id="auG" ${a.gratis ? 'checked' : ''}> Aula grátis (amostra na página)</label>
      <button class="btn-modal primario" id="auOk" onclick="ESC.salvarAula(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>
      ${id ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="ESC.excluirAula('${id}',this)"><i class="bi bi-trash"></i> Apagar aula</button>` : ''}`, true);
    ESC._a = a; ESC.tipo();
  },
  tipo(){
    const t = (document.querySelector('input[name=auTipo]:checked') || {}).value, a = ESC._a || {}, el = document.getElementById('auExtra');
    if (['youtube', 'vimeo', 'link'].includes(t)) el.innerHTML = `<div class="campo"><label for="auU">Link</label><input id="auU" inputmode="url" value="${esc(a.tipo === t ? a.url || '' : '')}" placeholder="https://"></div>
      ${t === 'youtube' ? '<p class="text-sm text-muted" style="margin:-4px 0 10px">Suba no YouTube como <b>Não listado</b>: só quem está inscrito vê o link dentro da Academia.</p>' : ''}`;
    else if (t === 'video' || t === 'pdf') el.innerHTML = `<div class="campo"><label for="auA">Arquivo</label><input id="auA" type="file" accept="${t === 'pdf' ? 'application/pdf' : 'video/mp4,video/quicktime,video/webm'}">
      <small class="text-muted">${a.tipo === t && a.arquivo ? 'Já tem arquivo. Escolha outro só para trocar.' : 'Até 50 MB. Fica numa pasta privada: só o aluno inscrito abre.'}</small></div>`;
    else el.innerHTML = `<div class="campo"><label for="auX">Conteúdo</label><textarea id="auX" rows="8" class="v15-texto" maxlength="8000">${esc(a.texto || '')}</textarea></div>`;
  },
  async salvarAula(id){
    const t = (document.querySelector('input[name=auTipo]:checked') || {}).value, btn = document.getElementById('auOk'), a = ESC._a || {};
    const p = { id, curso_id: CD.id, modulo: v('auM'), titulo: v('auT'), tipo: t, duracao: String(v('auD') || '').replace(/\D/g, ''), gratis: marcado('auG') };
    if (['youtube', 'vimeo', 'link'].includes(t)) p.url = v('auU').trim();
    if (t === 'texto') p.texto = v('auX');
    if (t === 'video' || t === 'pdf') {
      const f = (document.getElementById('auA').files || [])[0];
      if (!f && !(a.tipo === t && a.arquivo)) return DB.toast('Escolha o arquivo.', 'aviso');
      if (f) {
        if (f.size > 50 * 1024 * 1024) return DB.toast('Arquivo maior que 50 MB. Use o YouTube "Não listado".', 'aviso', 6000);
        btn.disabled = true; btn.innerHTML = '<i class="bi bi-cloud-arrow-up"></i> Enviando… não feche';
        const ext = (f.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
        const cam = `${CD.empresa_id}/cursos/${CD.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await (await Equipe.sb()).storage.from('academia').upload(cam, f, { contentType: f.type });
        if (error) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check2"></i> Salvar'; return DB.toast(/bucket/i.test(error.message) ? 'Falta criar a pasta "academia" no Supabase (Storage).' : 'Não consegui enviar: ' + error.message, 'erro', 7000); }
        p.arquivo = cam;
      } else p.arquivo = a.arquivo;
    }
    if (await acao('curso_aula_salvar', { p }, btn, 'Aula salva.')) { fechar(); navegar('curso', { id: CD.id, aba: 'aulas' }); }
  },
  async excluirAula(id, btn){
    if (!btn.dataset.ok) { btn.dataset.ok = 1; btn.innerHTML = 'Toque de novo para apagar'; return; }
    const r = await acao('curso_aula_excluir', { p_id: id }, btn, 'Aula apagada.');
    if (r) { if (r.arquivo) try { await (await Equipe.sb()).storage.from('academia').remove([r.arquivo]); } catch(_){} fechar(); navegar('curso', { id: CD.id, aba: 'aulas' }); }
  },
  async mover(id, d){ if (await acao('curso_aula_mover', { p_id: id, p_dir: d })) navegar('curso', { id: CD.id, aba: 'aulas' }); },

  lote(id){
    const l = id ? CD.lotes.find(x => x.id === id) : { nome: (CD.lotes.length + 1) + 'º lote' };
    janela(`<i class="bi bi-tags"></i> ${id ? 'Editar lote' : 'Novo lote'}`, `
      <div class="campo"><label for="loN">Nome</label><input id="loN" maxlength="40" value="${esc(l.nome || '')}"></div>
      <div class="campo-row"><div class="campo"><label for="loP">Preço (R$)</label><input id="loP" inputmode="decimal" value="${l.preco != null ? String(l.preco).replace('.', ',') : ''}" placeholder="0 = grátis"></div>
        <div class="campo"><label for="loV">Vagas neste lote</label><input id="loV" inputmode="numeric" value="${l.vagas ?? ''}" placeholder="vazio = sem limite"></div>
        <div class="campo"><label for="loA">Vende até</label><input id="loA" type="date" value="${esc(l.ate || '')}"></div></div>
      <button class="btn-modal primario" id="loOk" onclick="ESC.salvarLote(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarLote(id){ if (await acao('curso_lote_salvar', { p: { id, curso_id: CD.id, nome: v('loN'), preco: String(numBR(v('loP') || '0')), vagas: v('loV'), ate: v('loA') } }, document.getElementById('loOk'), 'Lote salvo.')) { fechar(); navegar('curso', { id: CD.id, aba: 'lotes' }); } },
  async loteExcluir(id, btn){ if (await acao('curso_lote_excluir', { p_id: id }, btn, 'Lote apagado.')) navegar('curso', { id: CD.id, aba: 'lotes' }); },

  manual(){
    janela('<i class="bi bi-person-plus"></i> Inscrever no balcão', `
      <div class="campo-row"><div class="campo"><label for="maW">WhatsApp</label><input id="maW" inputmode="tel" maxlength="16"></div>
        <div class="campo"><label for="maN">Nome (se for novo)</label><input id="maN" maxlength="80"></div></div>
      <div class="campo-row"><div class="campo"><label for="maV">Valor pago</label><input id="maV" inputmode="decimal" value="${CD.lote ? String(CD.lote.preco).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="maF">Forma</label><select id="maF"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="cortesia">Cortesia (sem pagar)</option></select></div></div>
      <p class="text-sm text-muted">O aluno entra na Academia com o WhatsApp (se for novo, cria a senha em "Criar conta").</p>
      <button class="btn-modal primario" id="maOk" onclick="ESC.manualOk()"><i class="bi bi-check2"></i> Inscrever e lançar no Financeiro</button>`);
  },
  async manualOk(){ if (await acao('matricula_manual', { p_curso: CD.id, p_whatsapp: v('maW'), p_nome: v('maN'), p_valor: numBR(v('maV') || '0'), p_forma: v('maF') }, document.getElementById('maOk'), 'Aluno inscrito.')) { fechar(); navegar('curso', { id: CD.id, aba: 'alunos' }); } },
  async confirmar(id, btn){ if (await acao('pagamento_confirmar', { p_tipo: 'curso', p_id: id }, btn, 'Inscrição confirmada: o curso já está liberado para o aluno.')) navegar('curso', { id: CD.id, aba: 'alunos' }); },
  async cancelar(id, btn){
    if (!btn.dataset.ok) { btn.dataset.ok = 1; btn.textContent = 'Confirmar'; return; }
    if (await acao('matricula_cancelar', { p_id: id }, btn, 'Inscrição cancelada.')) navegar('curso', { id: CD.id, aba: 'alunos' });
  },

  dev(id){
    const d = id ? DV.meus.find(x => x.id === id) : {};
    janela(`<i class="bi bi-brightness-high"></i> ${id ? 'Editar palavra' : 'Nova palavra para o negócio'}`, `
      ${window.IA ? `<div class="campo"><label for="dvTema">Tema (opcional) para a IA ajudar</label><div style="display:flex;gap:6px"><input id="dvTema" maxlength="80" placeholder="Ex.: constância, equipe, preço justo, gratidão">
        <button class="btn-topo" id="dvIA" onclick="ESC.devIA()"><i class="bi bi-stars"></i> Escrever com IA</button></div></div>` : ''}
      <div class="campo-row"><div class="campo"><label for="dvT">Título</label><input id="dvT" maxlength="60" value="${esc(d.titulo || '')}"></div>
        <div class="campo"><label for="dvR">Passagem</label><input id="dvR" maxlength="40" value="${esc(d.ref || '')}" placeholder="Provérbios 16:3"></div></div>
      <div class="campo"><label for="dvX">Mensagem</label><textarea id="dvX" rows="5" class="v15-texto" maxlength="1200">${esc(d.texto || '')}</textarea></div>
      <div class="campo"><label for="dvP">Para hoje (ação prática)</label><input id="dvP" maxlength="200" value="${esc(d.pratica || '')}"></div>
      <div class="campo"><label for="dvO">Oração</label><input id="dvO" maxlength="200" value="${esc(d.oracao || '')}"></div>
      <div class="campo-row"><div class="campo"><label for="dvD">Para o dia (vazio = entra no rodízio)</label><input id="dvD" type="date" value="${esc(d.data || '')}"></div>
        <div class="campo"><label for="dvA">Autor</label><input id="dvA" maxlength="60" value="${esc(d.autor || 'Thiago Prado')}"></div></div>
      <p class="text-sm text-muted">Com a IA: confira a passagem na sua Bíblia antes de publicar.</p>
      <button class="btn-modal primario" id="dvOk" onclick="ESC.salvarDev(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>
      ${id ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="ESC.excluirDev('${id}',this)"><i class="bi bi-trash"></i> Apagar</button>` : ''}`, true);
  },
  async devIA(){
    const b = document.getElementById('dvIA'); b.disabled = true; b.innerHTML = '<i class="bi bi-stars"></i> Escrevendo…';
    try {
      const t = await IA.pedir({ acao: 'escrever', tipo: 'devocional', dados: { tema: v('dvTema') || null } });
      const pega = k => ((t.match(new RegExp(k + ':\\s*([\\s\\S]*?)(?=\\n[A-ZÇÃÍÓ]{4,}:|$)', 'i')) || [])[1] || '').trim();
      document.getElementById('dvT').value = pega('TÍTULO').slice(0, 60); document.getElementById('dvR').value = pega('PASSAGEM').slice(0, 40);
      document.getElementById('dvX').value = pega('MENSAGEM'); document.getElementById('dvP').value = pega('PRÁTICA').slice(0, 200); document.getElementById('dvO').value = pega('ORAÇÃO').slice(0, 200);
      if (!v('dvX')) document.getElementById('dvX').value = t;
    } catch(e){ DB.toast(e.message, 'erro', 6000); }
    b.disabled = false; b.innerHTML = '<i class="bi bi-stars"></i> Escrever com IA';
  },
  async salvarDev(id){ if (await acao('devocional_salvar', { p: { id, titulo: v('dvT'), ref: v('dvR'), texto: v('dvX'), pratica: v('dvP'), oracao: v('dvO'), data: v('dvD'), autor: v('dvA') } }, document.getElementById('dvOk'), 'Palavra salva.')) { fechar(); navegar('devocional'); } },
  async excluirDev(id, btn){ if (await acao('devocional_excluir', { p_id: id }, btn, 'Apagada.')) { fechar(); navegar('devocional'); } },
};
Object.assign(TITULOS, { cursos: 'Academia', curso: 'Academia', devocional: 'Academia' });
})();
