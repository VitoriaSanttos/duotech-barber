/* ═══════════════════════════════════════════════
   v17-ia.js · Assistente com IA · Confirmações de horário
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataLonga, primeiro, rpc, acao, tela, kpi, wa, vazio } = V15;
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const diaIso = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const hojeIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const somaDia = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const LINK_APP = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'agendar.html';
const nomeCasa = () => (window.BARBEARIA && window.BARBEARIA.nome) || 'Thiago Prado Barbearia';
const html = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');

/* chama a função "ia" do servidor com o login de quem está no painel */
async function ia(corpo){
  const c = await Equipe.sb(); const { data: s } = await c.auth.getSession();
  if (!s || !s.session) throw new Error('Entre no painel de novo.');
  let r;
  try { r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/ia', { method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON, Authorization: 'Bearer ' + s.session.access_token }, body: JSON.stringify(corpo) }); }
  catch(_){ throw new Error('Sem conexão com o assistente.'); }
  if (r.status === 404) throw new Error('O assistente ainda não foi publicado no Supabase (função "ia").');
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.erro) throw new Error(j.erro || 'O assistente não respondeu agora.');
  if (j.usadas != null) { const el = document.getElementById('iaUso'); if (el) el.textContent = `${j.usadas} de ${j.limite} hoje`; }
  return j.texto || '';
}
window.IA = { pedir: ia };

/* ───────── ASSISTENTE ───────── */
const RAPIDOS = [['dia', 'bi-sun', 'Resumo de hoje'], ['semana', 'bi-calendar-week', 'Fechamento da semana'], ['mes', 'bi-calendar-month', 'Fechamento do mês'],
  ['clientes', 'bi-person-heart', 'Quem chamar de volta'], ['clube', 'bi-gem', 'Raio-x do Clube Gold'], ['equipe', 'bi-people', 'Desempenho da equipe'], ['vagas', 'bi-calendar2-check', 'Vagas da semana']];
const SUGESTOES = ['Quanto entrou esta semana e quanto saiu?', 'Quais serviços mais venderam no mês?', 'Quem não vem há mais de 40 dias?',
  'Escreva uma mensagem de Natal para os clientes', 'Estou no caminho da meta do mês?', 'Quais horários livres temos amanhã?', 'Escreva a confirmação para o próximo cliente sem confirmar'];
const CHAVE = 'tp_ia_conversa';
let conversa = []; try { conversa = JSON.parse(sessionStorage.getItem(CHAVE) || '[]'); } catch(_){}
const guardar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify(conversa.slice(-20))); } catch(_){} };

const bolha = (m, i) => m.de === 'eu' ? `<div class="ia-msg eu">${esc(m.texto)}</div>`
  : `<div class="ia-msg ia ${m.erro ? 'erro' : ''}">${m.titulo ? `<b class="ia-tit">${esc(m.titulo)}</b>` : ''}<div>${m.carregando ? '<span class="ia-pensando"><i></i><i></i><i></i></span> pensando…' : html(m.texto)}</div>
    ${!m.carregando && !m.erro ? `<div class="ia-acoes"><button onclick="IA_TELA.copiar(${i})"><i class="bi bi-copy"></i> Copiar</button>
      <a href="https://wa.me/?text=${encodeURIComponent(m.texto)}" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> WhatsApp</a>
      <button onclick="IA_TELA.imprimir(${i})"><i class="bi bi-printer"></i> Imprimir</button></div>` : ''}</div>`;

TELAS.assistente = () => tela('Assistente', () => rpc('ia_painel'), d => `
<div class="section-header"><h2><i class="bi bi-stars" style="color:var(--accent)"></i> Assistente</h2>
  <span class="v15-chip" id="iaUso">${d.usadas_hoje} de ${d.limite} hoje</span></div>
${d.ativo ? '' : '<div class="section-box v15-explica"><i class="bi bi-pause-circle"></i><div>O assistente está desligado. Ligue em "Ajustes" no fim da tela.</div></div>'}
<p class="text-sm text-muted mb-16">Pergunte sobre a barbearia ou toque num relatório pronto. O assistente lê os números do sistema na hora e responde do jeito de mandar no WhatsApp.</p>
<div class="ia-rapidos">${RAPIDOS.map(([k, i, t]) => `<button onclick="IA_TELA.relatorio('${k}','${t}')"><i class="bi ${i}"></i><span>${t}</span></button>`).join('')}</div>
<div class="section-box ia-chat">
  <div id="iaLog">${conversa.length ? conversa.map(bolha).join('') : `<div class="ia-vazio"><i class="bi bi-chat-heart"></i><p>Como posso ajudar hoje?</p>
    <div class="ia-sugestoes">${SUGESTOES.map(s => `<button onclick="IA_TELA.perguntar(this.textContent)">${esc(s)}</button>`).join('')}</div></div>`}</div>
  <div class="ia-entrada"><textarea id="iaTxt" rows="2" maxlength="800" placeholder="Ex.: quanto cada barbeiro faturou este mês?" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();IA_TELA.enviar()}"></textarea>
    <button class="btn-topo primario" id="iaEnviar" onclick="IA_TELA.enviar()" aria-label="Enviar"><i class="bi bi-send-fill"></i></button></div>
  ${conversa.length ? '<button class="ia-limpar" onclick="IA_TELA.limpar()"><i class="bi bi-trash"></i> Limpar conversa</button>' : ''}
</div>
<details class="section-box ia-ajustes"><summary><i class="bi bi-sliders"></i> Ajustes do assistente</summary>
  <label class="v15-check"><input type="checkbox" id="iaAtivo" ${d.ativo ? 'checked' : ''}> Assistente ligado</label>
  <div class="campo" style="max-width:260px"><label for="iaLim">Limite de pedidos por dia</label><input id="iaLim" inputmode="numeric" value="${d.limite}"></div>
  <p class="text-sm text-muted">Neste mês: ${d.usadas_mes} pedido(s). Cada pedido custa centavos na conta da IA; o limite evita surpresa.</p>
  <button class="btn-topo primario" onclick="IA_TELA.salvar(this)"><i class="bi bi-check2"></i> Salvar</button>
  <p class="text-sm text-muted" style="margin-top:10px">O assistente só usa os números do sistema e não inventa valores. Os nomes dos clientes vão para a IA só para montar a resposta.</p>
</details>`);

const IA_TELA = window.IA_TELA = {
  async pedir(corpo, eu, titulo){
    if (eu) conversa.push({ de: 'eu', texto: eu });
    const m = { de: 'ia', titulo, carregando: true, texto: '' }; conversa.push(m); desenhar();
    try { m.texto = await ia(corpo); }
    catch(e){ m.texto = e.message; m.erro = true; }
    m.carregando = false; guardar(); desenhar();
  },
  enviar(){
    const t = document.getElementById('iaTxt'), p = t.value.trim(); if (!p) return;
    t.value = '';
    const hist = conversa.filter(m => !m.erro && !m.carregando).slice(-6).map(m => ({ de: m.de === 'ia' ? 'ia' : 'eu', texto: m.texto }));
    IA_TELA.pedir({ acao: 'perguntar', pergunta: p, historico: hist }, p);
  },
  perguntar(t){ document.getElementById('iaTxt').value = t; IA_TELA.enviar(); },
  relatorio(k, t){ IA_TELA.pedir({ acao: 'relatorio', tipo: k }, t, t); },
  limpar(){ conversa = []; guardar(); navegar('assistente'); },
  copiar(i){ navigator.clipboard && navigator.clipboard.writeText(conversa[i].texto).then(() => DB.toast('Copiado!', 'sucesso')); },
  imprimir(i){
    const m = conversa[i], w = window.open('', '_blank'); if (!w) return DB.toast('Libere as janelas para imprimir.', 'aviso');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(m.titulo || 'Relatório')}</title>
      <style>body{font:15px/1.6 system-ui,sans-serif;max-width:680px;margin:32px auto;padding:0 20px;color:#111}h1{font-size:18px}small{color:#666}</style></head>
      <body><h1>${esc(nomeCasa())} · ${esc(m.titulo || 'Assistente')}</h1><small>${new Date().toLocaleString('pt-BR')}</small><div style="margin-top:16px">${html(m.texto)}</div>
      <script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  },
  async salvar(btn){ if (await acao('ia_ajustes_salvar', { p: { ia_ativo: document.getElementById('iaAtivo').checked, ia_limite_dia: document.getElementById('iaLim').value } }, btn, 'Salvo.')) navegar('assistente'); },
};
function desenhar(){
  const log = document.getElementById('iaLog'); if (!log) return;
  log.innerHTML = conversa.map(bolha).join('');
  log.scrollTop = log.scrollHeight;
  const ult = log.lastElementChild; if (ult && ult.scrollIntoView) ult.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ───────── CONFIRMAÇÕES DE HORÁRIO (v50: controle de envio, 2 janelas, sinal e oferta de plano) ───────── */
let CF = null, CF_DIA = null, CF_FILTRO = 'todos';
const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const MSG_PADRAO = {
  dia: 'Oi, {nome}! Tudo bem? Passando para lembrar do seu horário na {casa}:\n- {servico}{com}\n- {dia} às {hora}\n\nToque para confirmar (ou avisar que não vai): {link}',
  ok: 'Perfeito, {nome}! Seu horário está confirmado.\n\n- {servico}{com}\n- {dia} às {hora}\n\nTe esperamos na {casa}. Se precisar desmarcar, é só avisar com antecedência. Deus abençoe!',
  h2: 'Oi, {nome}! Seu horário na {casa} é hoje às {hora} ({servico}{com}). Já estamos te esperando!\n\nToque para confirmar: {link}',
  sinal: 'Oi, {nome}! Para garantir seu horário de {dia} às {hora}, falta o sinal de {sinal}, que é descontado no dia do atendimento.\n\nPague pelo Pix aqui: {linksinal}\n\nSe precisar desmarcar, avise com antecedência. Deus abençoe!',
  plano: 'Oi, {nome}! Aqui é da {casa}. Queria te contar uma coisa: quem é assinante não paga sinal e corta com valor fixo no mês.\n\n{planos}\n\nVer os planos e assinar: {linkplanos}\n\nSe quiser, te explico como funciona por aqui. Deus abençoe!'
};
const preencher = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const msgBase = k => (CF.msgs && CF.msgs[k]) || MSG_PADRAO[k];
const nomeBonito = n => String(n || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase());
const varsMsg = (x, m) => ({ nome: nomeBonito(primeiro(x.cliente)), casa: nomeCasa(), servico: x.servico || 'atendimento', com: x.barbeiro ? ' com ' + nomeBonito(primeiro(x.barbeiro)) : '',
  dia: dataLonga(diaIso(x.inicio)), hora: hora(x.inicio), link: `${LINK_APP()}?confirmar=${x.id}`, sinal: brl(x.sinal), linksinal: `${LINK_APP()}?sinal=${x.id}`,
  planos: (CF.planos || []).map(p => `• ${p.nome}: ${brl(p.preco)}/mês`).join('\n'), linkplanos: `${LINK_APP()}?aba=planos` });
const textoMsg = (k, x, deus) => { const m = deus && CF.mensagem_deus ? MENSAGEM_DEUS.sortear(x.id) : null; return preencher(msgBase(k), varsMsg(x)) + (m ? '\n\n' + MENSAGEM_DEUS.texto(m) : ''); };
const chipEnv = (ts, rot) => ts ? `<span class="verde"><i class="bi bi-send-check"></i> ${rot} ${diaIso(ts) === hojeIso() ? 'hoje' : dataLonga(diaIso(ts))} ${hora(ts)}</span>` : `<span class="text-muted"><i class="bi bi-circle"></i> ${rot}: não enviado</span>`;
const minAte = x => (new Date(x.inicio) - Date.now()) / 60000;
const situacao = x => x.cancelou ? 'cancelou' : (x.confirmou || x.status === 'confirmado') ? 'confirmou' : (x.enviou_dia || x.enviou_2h) ? 'sem_resposta' : 'falta';
TELAS.confirmacoes = (p = {}) => {
  const dia = p.dia || somaDia(hojeIso(), 1); CF_DIA = dia; CF_FILTRO = p.f || 'todos';
  return tela('Confirmações', () => rpc('confirmacoes_painel', { p_dia: dia }), d => {
    CF = d; const todos = d.itens, vivos = todos.filter(x => !x.cancelou), cont = { falta: 0, sem_resposta: 0, confirmou: 0, cancelou: 0 };
    todos.forEach(x => cont[situacao(x)]++);
    const lista = todos.filter(x => CF_FILTRO === 'todos' || situacao(x) === CF_FILTRO);
    const ehHoje = dia === hojeIso();
    const semPlano = vivos.filter(x => !x.tem_plano && x.status !== 'confirmado').length;
    const sinalPend = vivos.filter(x => !x.tem_plano && Number(x.sinal) > 0 && !x.sinal_pago).length;
    const filtro = [['todos', 'Todos', todos.length], ['falta', 'Falta mandar', cont.falta], ['sem_resposta', 'Mandei, sem resposta', cont.sem_resposta], ['confirmou', 'Confirmados', cont.confirmou], ['cancelou', 'Desmarcaram', cont.cancelou]];
    return `<div class="section-header"><h2>Confirmações</h2>
      <div class="v15-filtros">${[[hojeIso(), 'Hoje'], [somaDia(hojeIso(), 1), 'Amanhã'], [somaDia(hojeIso(), 2), dataLonga(somaDia(hojeIso(), 2))]].map(([k, t]) => `<button class="${k === dia ? 'ativo' : ''}" onclick="navegar('confirmacoes',{dia:'${k}'})">${t}</button>`).join('')}</div></div>
    <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>
      <b>Como usar:</b> mande a confirmação em <b>2 momentos</b>. <b>Dia anterior</b> (ideal por volta das 18h): abra a aba <b>Amanhã</b> e toque em <b>Mandar</b> em cada um. <b>2h antes</b>: na aba <b>Hoje</b>, quem está a menos de 3h do horário aparece em destaque.
      O botão abre o WhatsApp com a mensagem pronta e já marca como <b>enviado</b>. Quando o cliente toca no link, ele vira <b>Confirmou</b> sozinho (ou <b>Desmarcou</b>, e a vaga abre).
      ${d.lembrete_24h || d.lembrete_2h ? `<br><span class="text-muted">O aviso automático pelo app (${[d.lembrete_24h ? '24h antes' : '', d.lembrete_2h ? '2h antes' : ''].filter(Boolean).join(' e ')}) continua ligado; o WhatsApp é o reforço.</span>` : ''}</div></div>
    <div class="v14-kpis">${kpi('Horários', vivos.length, dataLonga(dia), 'destaque')}${kpi('Confirmados', cont.confirmou, vivos.length ? Math.round(cont.confirmou / vivos.length * 100) + '%' : '')}
      ${kpi('Falta mandar', cont.falta, 'ainda sem mensagem', cont.falta ? 'destaque' : '')}${kpi('Sem resposta', cont.sem_resposta, 'mandei e não confirmou')}
      ${kpi('Sem plano', semPlano, sinalPend ? sinalPend + ' com sinal pendente' : 'oferecer o plano')}${kpi('Desmarcaram', cont.cancelou, 'a vaga já abriu')}</div>
    <div class="v15-filtros" style="margin:10px 0">${filtro.map(([k, t, n]) => `<button class="${k === CF_FILTRO ? 'ativo' : ''}" onclick="navegar('confirmacoes',{dia:'${dia}',f:'${k}'})">${t} · ${n}</button>`).join('')}
      ${cont.falta ? `<button class="primario" onclick="CONF.proximo()"><i class="bi bi-whatsapp"></i> Mandar para o próximo da fila</button>` : ''}</div>
    <div class="section-box">${lista.map(linhaConf.bind(null, ehHoje)).join('') || vazio(todos.length ? 'Ninguém nesse filtro.' : 'Nenhum horário neste dia.')}</div>
    ${d.admin ? editorMsgs() : ''}`;
  });
};
function linhaConf(ehHoje, x){
  const sit = situacao(x), min = minAte(x), janela2h = ehHoje && min > -30 && min <= 180;
  const tipo = ehHoje ? 'h2' : 'dia', marca = ehHoje ? 'confirmar2h' : 'confirmar', jaEnviou = ehHoje ? x.enviou_2h : x.enviou_dia;
  const sinalChip = x.tem_plano ? '<span class="v15-chip"><i class="bi bi-patch-check"></i> Assinante · sem sinal</span>'
    : Number(x.sinal) > 0 ? (x.sinal_pago ? `<span class="v15-chip" style="color:#2e7d4a"><i class="bi bi-cash-coin"></i> Sinal ${brl(x.sinal)} pago</span>` : `<span class="v15-chip" style="color:#b3261e"><i class="bi bi-cash-coin"></i> Sinal ${brl(x.sinal)} ${x.sinal_informado ? 'informado, conferir' : 'pendente'}</span>`)
    : '<span class="v15-chip"><i class="bi bi-dash-circle"></i> Sem sinal</span>';
  const status = sit === 'cancelou' ? '<span class="vermelho">Desmarcou pelo link</span>' : sit === 'confirmou' ? `<span class="verde"><i class="bi bi-check2-circle"></i> ${x.confirmou ? 'Confirmou pelo app às ' + hora(x.confirmou) : 'Confirmado'}</span>` : '<b>Aguardando confirmação</b>';
  const acoes = sit === 'cancelou' ? '' : `<div class="v15-plano-acoes">
    ${sit !== 'confirmou' ? (x.whatsapp ? `<button class="btn-topo primario" onclick="CONF.enviar('${x.id}','${tipo}')"><i class="bi bi-whatsapp"></i> ${jaEnviou ? 'Mandar de novo' : ehHoje ? 'Mandar (2h antes)' : 'Mandar (dia anterior)'}</button>` : '<span class="text-sm text-muted">sem WhatsApp</span>') : ''}
    ${sit !== 'confirmou' && x.whatsapp && CF.ia ? `<button class="btn-topo" onclick="CONF.ia('${x.id}',this,'${tipo}')"><i class="bi bi-stars"></i> Mais pessoal</button>` : ''}
    ${sit === 'confirmou' && x.whatsapp ? `<button class="btn-topo primario" onclick="CONF.agradecer('${x.id}')"><i class="bi bi-whatsapp"></i> Responder confirmação</button>` : ''}
    ${sit !== 'confirmou' ? `<button class="btn-topo" onclick="CONF.manual('${x.id}')"><i class="bi bi-check2"></i> Confirmou por aqui</button>` : ''}
    ${!x.tem_plano && Number(x.sinal) > 0 && !x.sinal_pago && x.whatsapp ? `<button class="btn-topo" onclick="CONF.sinal('${x.id}')"><i class="bi bi-cash-coin"></i> ${x.cobrou_sinal ? 'Cobrar sinal de novo' : 'Cobrar sinal'}</button>` : ''}
    ${!x.tem_plano && x.whatsapp ? `<button class="btn-topo" onclick="CONF.plano('${x.id}')"><i class="bi bi-stars"></i> ${x.ofertou_plano ? 'Oferecer plano de novo' : 'Oferecer plano'}</button>` : ''}
    ${jaEnviou ? `<button class="btn-topo" onclick="CONF.desfazer('${x.id}','${marca}')">Desfazer envio</button>` : ''}</div>`;
  return `<div class="v15-rank" id="cf-${x.id}" style="${janela2h && sit === 'falta' ? 'border-left:4px solid var(--ouro)' : ''}"><div><strong>${esc(hora(x.inicio))} · ${esc(x.cliente)}</strong> ${janela2h && sit !== 'confirmou' ? '<span class="v15-chip" style="color:#b36b00">entra na janela de 2h</span>' : ''}
    <small>${esc(x.servico)}${x.barbeiro ? ' · ' + esc(primeiro(x.barbeiro)) : ''} · ${brl(x.valor)}</small>
    <small>${status}</small>
    <small>${chipEnv(x.enviou_dia, 'Dia anterior')} &nbsp;·&nbsp; ${chipEnv(x.enviou_2h, '2h antes')}${x.ofertou_plano ? ' &nbsp;·&nbsp; ' + chipEnv(x.ofertou_plano, 'Plano oferecido') : ''}</small>
    <small>${sinalChip}</small></div>${acoes}</div>`;
}
function editorMsgs(){
  const campo = (k, rot) => `<div class="campo"><label for="cfm-${k}">${rot}</label><textarea id="cfm-${k}" rows="5" style="width:100%">${esc(msgBase(k))}</textarea></div>`;
  return `<details class="section-box" style="margin-top:14px"><summary><b><i class="bi bi-chat-text"></i> Mensagens prontas (editar)</b></summary>
    <p class="text-sm text-muted" style="margin:8px 0">Use estes campos no texto: <code>{nome}</code> <code>{servico}</code> <code>{com}</code> (com o barbeiro) <code>{dia}</code> <code>{hora}</code> <code>{link}</code> (confirmar) <code>{sinal}</code> <code>{linksinal}</code> <code>{planos}</code> (lista de planos com preço) <code>{linkplanos}</code> <code>{casa}</code>. A palavra de Deus entra no fim das confirmações quando está ligada.</p>
    ${campo('dia', 'Confirmação do dia anterior')}${campo('h2', 'Confirmação 2h antes')}${campo('ok', 'Resposta quando o cliente confirma')}${campo('sinal', 'Cobrança do sinal (quem não tem plano)')}${campo('plano', 'Oferta de plano (quem não tem plano)')}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-topo primario" onclick="CONF.salvarMsgs(this)"><i class="bi bi-check2"></i> Salvar mensagens</button><button class="btn-topo" onclick="CONF.msgsPadrao(this)">Voltar ao texto original</button></div></details>`;
}
const confVolta = () => navegar('confirmacoes', { dia: CF_DIA, f: CF_FILTRO });
window.CONF = {
  _abrir(x, k, deus){ window.open(DB.linkWa(textoMsg(k, x, deus), x.whatsapp), '_blank', 'noopener'); },
  async enviar(id, tipo){
    const x = CF.itens.find(i => i.id === id); if (!x || !x.whatsapp) return;
    CONF._abrir(x, tipo, true);
    if (await acao('confirmacao_marcar', { p_ag: id, p_tipo: tipo === 'h2' ? 'confirmar2h' : 'confirmar', p_feito: true }, null, null)) confVolta();
  },
  proximo(){ const x = CF.itens.find(i => situacao(i) === 'falta' && i.whatsapp); if (!x) return DB.toast('Todos já receberam a mensagem.', 'aviso'); CONF.enviar(x.id, CF_DIA === hojeIso() ? 'h2' : 'dia'); },
  async sinal(id){ const x = CF.itens.find(i => i.id === id); CONF._abrir(x, 'sinal', false); if (await acao('confirmacao_marcar', { p_ag: id, p_tipo: 'sinal_cobrado', p_feito: true }, null, null)) confVolta(); },
  async plano(id){ const x = CF.itens.find(i => i.id === id); CONF._abrir(x, 'plano', false); if (await acao('confirmacao_marcar', { p_ag: id, p_tipo: 'oferta_plano', p_feito: true }, null, null)) confVolta(); },
  agradecer(id){ const x = CF.itens.find(i => i.id === id); if (x) CONF._abrir(x, 'ok', false); },
  async desfazer(id, t){ if (await acao('confirmacao_marcar', { p_ag: id, p_tipo: t, p_feito: false }, null, null)) confVolta(); },
  async manual(id){ if (await acao('confirmacao_manual', { p_ag: id }, null, 'Confirmado.')) confVolta(); },
  async salvarMsgs(btn){
    const g = k => document.getElementById('cfm-' + k).value.trim(), pad = k => g(k) === MSG_PADRAO[k] ? '' : g(k);
    if (await acao('confirmacoes_msgs_salvar', { p: { dia: pad('dia'), h2: pad('h2'), sinal: pad('sinal'), plano: pad('plano'), ok: pad('ok') } }, btn, 'Mensagens salvas.')) confVolta();
  },
  async msgsPadrao(btn){ if (await acao('confirmacoes_msgs_salvar', { p: {} }, btn, 'Voltou ao texto original.')) confVolta(); },
  async ia(id, btn, tipo){
    const x = CF.itens.find(i => i.id === id), m = CF.mensagem_deus ? MENSAGEM_DEUS.sortear(x.id) : null;
    btn.disabled = true; btn.innerHTML = '<i class="bi bi-stars"></i> Escrevendo…';
    try {
      const t = await ia({ acao: 'escrever', tipo: 'confirmacao', dados: { cliente: x.cliente, servico: x.servico, barbeiro: x.barbeiro, dia: dataLonga(diaIso(x.inicio)), hora: hora(x.inicio),
        link: `${LINK_APP()}?confirmar=${x.id}`, palavra_de_deus: m ? MENSAGEM_DEUS.texto(m) : null } });
      btn.outerHTML = `<a class="btn-topo" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(t, x.whatsapp)}" onclick="CONF.marcaIA('${id}','${tipo}')"><i class="bi bi-whatsapp"></i> Mandar a pessoal</a>`;
    } catch(e){ DB.toast(e.message, 'erro', 6000); btn.disabled = false; btn.innerHTML = '<i class="bi bi-stars"></i> Mais pessoal'; }
  },
  async marcaIA(id, tipo){ await acao('confirmacao_marcar', { p_ag: id, p_tipo: tipo === 'h2' ? 'confirmar2h' : 'confirmar', p_feito: true }, null, null); },
};

/* ───────── "Responder com IA" nas notas baixas ───────── */
new MutationObserver(() => {
  if (window._telaAtual !== 'avaliacoes') return;
  document.querySelectorAll('#conteudo-principal [onclick^="PAC.resolver"]').forEach(b => {
    if (b.dataset.ia) return; b.dataset.ia = '1';
    const linha = b.closest('.v15-rank'), nome = (linha.querySelector('strong') || {}).textContent || '', com = [...linha.querySelectorAll('small')].map(s => s.textContent).join(' · ');
    const nota = (linha.querySelector('.v16-estrelas') || { textContent: '' }).textContent.split('★').length - 1;
    const tel = ((linha.querySelector('a.v14-wa') || {}).href || '').match(/wa\.me\/(\d+)/);
    b.insertAdjacentHTML('beforebegin', `<button class="btn-topo" onclick="IA_RESP(this)" data-nome="${esc(nome.trim())}" data-com="${esc(com)}" data-nota="${nota}" data-tel="${tel ? tel[1] : ''}"><i class="bi bi-stars"></i> Responder com IA</button>`);
  });
}).observe(document.body, { childList: true, subtree: true });
window.IA_RESP = async btn => {
  btn.disabled = true; btn.innerHTML = '<i class="bi bi-stars"></i> Escrevendo…';
  try {
    const t = await ia({ acao: 'escrever', tipo: 'avaliacao', dados: { cliente: btn.dataset.nome, nota: Number(btn.dataset.nota), detalhes: btn.dataset.com } });
    btn.outerHTML = `<a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="${btn.dataset.tel ? 'https://wa.me/' + btn.dataset.tel + '?text=' + encodeURIComponent(t) : 'https://wa.me/?text=' + encodeURIComponent(t)}"><i class="bi bi-whatsapp"></i> Mandar resposta</a>`;
  } catch(e){ DB.toast(e.message, 'erro', 6000); btn.disabled = false; btn.innerHTML = '<i class="bi bi-stars"></i> Responder com IA'; }
};

Object.assign(TITULOS, { assistente: 'Assistente', confirmacoes: 'Confirmações' });
})();
