/* ═══════════════════════════════════════════════
   v36-crm.js · CRM (central de relacionamento)
   Abas: Hoje (quem chamar), Funil (novos contatos), Contatos (busca + etiquetas), Etiquetas.
   Cada pessoa tem uma ficha com notas, tarefas e etiquetas.
   O WhatsApp abre já com a mensagem pronta (WhatsApp Web / aplicativo do computador).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, primeiro, rpc, tela, janela, fechar, kpi, vazio, abas, funcao } = V15;
const chip = (t, c) =>`<span class="v15-chip ${c || ''}">${t}</span>`;
let D = null;       // aba Hoje
let ETQ = [];       // etiquetas
const ETAPAS = [['novo', 'Novo'], ['conversando', 'Conversando'], ['orcamento', 'Orçamento'], ['fechado', 'Fechou'], ['perdido', 'Perdido']];
const CORES = { cinza: '#8a8a8a', verde: '#3f9b5f', azul: '#3b7dd8', roxo: '#8b5cc7', laranja: '#e08a2e', rosa: '#d9578f', vermelho: '#d0453d', ouro: '#c9a24a' };
const tag = e =>`<span class="v15-chip" style="background:${CORES[e.cor] || CORES.cinza}1f;color:${CORES[e.cor] || CORES.cinza};border:1px solid ${CORES[e.cor] || CORES.cinza}55">${esc(e.nome)}</span>`;
const wpp = (x, msg, rot, cls) => x.whatsapp
  ?`<a class="btn-topo ${cls || ''}" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(msg, x.whatsapp)}"><i class="bi bi-whatsapp"></i> ${rot}</a>`
  :`<span class="text-sm text-muted">Sem WhatsApp</span>`;
const ficha = (cid, lid) =>`<button class="btn-topo" onclick="CRMX.ficha(${cid ?`'${cid}',null` :`null,'${lid}'`})"><i class="bi bi-person-lines-fill"></i> Ficha</button>`;
const dia = n =>`${n} dia${n === 1 ? '' : 's'}`;

/* ── mensagens prontas ── */
const msg = {
  sumido: x =>`Oi, ${primeiro(x.nome)}! Tudo bem? Faz uns ${x.dias} dias que você não passa aqui na barbearia e já estamos com saudade. Quer que eu veja um horário pra você essa semana?`,
  aniv: x =>`Parabéns, ${primeiro(x.nome)}! A equipe da barbearia deseja um dia abençoado e muita saúde. Passa aqui essa semana que temos um carinho pra você. Deus abençoe!`,
  novo: x =>`Oi, ${primeiro(x.nome)}! Seja bem-vindo à barbearia! Qualquer coisa que precisar, é só chamar por aqui. Deus abençoe!`,
  plano: x => {
    const pl = String(x.plano || '').replace(/^plano\s+/i, ''), pix = (window.BARBEARIA && BARBEARIA.pix_chave) || (CONFIG.EH_THIAGO ? '16982244363' : '(peça a chave Pix)'), neg = String(NEG);
    return x.atraso > 0
      ?`Olá, ${primeiro(x.nome)}, tudo bem?\n\nPassando para informar que consta um débito em aberto em seu cadastro aqui na ${neg}, referente ao plano ${pl}, com vencimento em ${dataBR(x.vence)}.\n\nPedimos, por gentileza, que regularize essa pendência para manter seu plano ativo e continuar aproveitando nossos serviços.\n\n*Chave Pix:* ${pix}\n\nCaso já tenha realizado o pagamento, por favor, nos envie o comprovante para darmos baixa.\n\nAgradecemos pela compreensão e confiança!\n\n${neg}`
      :`Olá, ${primeiro(x.nome)}, tudo bem?\n\nPassando para lembrar que a mensalidade do seu plano ${pl} ${x.atraso === 0 ? 'vence hoje' : 'vence no dia ' + dataBR(x.vence)}.\n\n*Chave Pix:* ${pix}\n\nApós o pagamento, por favor, nos envie o comprovante para darmos baixa.\n\nAgradecemos pela confiança!\n\n${neg}`;
  },
  lead: x =>`Oi, ${primeiro(x.nome)}! Aqui é da barbearia. Vi que você ${x.interesse ? 'tem interesse em ' + x.interesse : 'pediu informações'}. Posso te ajudar?`,
};


/* ═══ v39 · FAZER HOJE: confirmar, novos agendamentos, convite ao sistema novo ═══ */
let PEND = { itens: [], confirmados: 0 }, NOV = { itens: [] };
const MSGS = {};   // mensagens e telefones dos botões (chave tipo:id)
const NEG = { toString: () => (window.BARBEARIA && BARBEARIA.nome) || CONFIG.BARBEARIA_NOME || 'barbearia' };   // v75: nome da barbearia do login
const tz = { timeZone: 'America/Sao_Paulo' };
const hhmm = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...tz });
const diaSP = iso => new Date(iso).toLocaleDateString('en-CA', tz);
const rotDia = iso => { const d = diaSP(iso), h = diaSP(new Date().toISOString()), a = diaSP(new Date(Date.now() + 864e5).toISOString()); return d === h ? 'Hoje' : d === a ? 'Amanhã' : dataBR(d); };
const quando = iso => rotDia(iso).toLowerCase().replace(/^(\d)/, 'dia $1') + ' às ' + hhmm(iso);
const linkApp = () => CONFIG.linkPagina('agendar.html');
const quandoRel = ts => { const m = Math.round((Date.now() - new Date(ts)) / 60000); return m < 2 ? 'agora' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' dia(s)'; };
const feitoChip = (ts, rot) => ts ? `<span class="v15-chip" style="background:#3f9b5f1f;color:#2e7d4a;border:1px solid #3f9b5f66"><i class="bi bi-check2-circle"></i> ${rot} ${diaSP(ts) === diaSP(new Date().toISOString()) ? 'hoje ' + hhmm(ts) : dataBR(diaSP(ts)).slice(0, 5) + ' ' + hhmm(ts)}</span>` : '';
const MSG_CONVITE_PADRAO_ = () => `Olá, {nome}! Tudo bem? Aqui é da ${NEG}.\n\nEstamos com um sistema novo de agendamento, bem mais prático para você:\n\n- Você marca e cancela seu horário sozinho, a qualquer hora, pelo celular\n- Escolhe o barbeiro e o serviço que quiser\n- Recebe o lembrete e confirma com um toque\n- Acompanha o seu plano\n\nÉ rápido: toque no link abaixo, informe seu WhatsApp e crie uma senha.\n{link}\n\nQualquer dúvida é só responder aqui. Deus abençoe!`;
const msgConviteBase = () => { try { return localStorage.getItem('crm_msg_convite') || MSG_CONVITE_PADRAO_(); } catch (_) { return MSG_CONVITE_PADRAO_(); } };

function linhaAcao(tipo, x, sub, rotulo, texto, opts){
  opts = opts || {};
  const ts = x.contatado_em || x.visto_em, feito = !!ts;
  const id = x.id, chave = tipo + ':' + id;
  MSGS[chave] = { zap: x.whatsapp, texto, cliente: x.cliente_id || x.id, ok: opts && opts.ok };
  return `<div class="v15-rank crm-lin" id="crm-${tipo}-${id}" style="${feito ? 'opacity:.72' : ''}"><div><strong>${esc(x.nome)}</strong><small>${sub}</small>
    <small class="crm-ct-w">${feitoChip(ts, tipo === 'novo_agend' ? 'Visto' : 'Contatado')}</small></div>
    <div class="v15-plano-acoes">
      ${x.whatsapp ? `<button class="btn-topo primario" onclick="CRMX.contato('${tipo}','${id}')"><i class="bi bi-whatsapp"></i> <span class="crm-bt">${feito ? 'Chamar de novo' : rotulo}</span></button>` : '<span class="text-sm text-muted">Sem WhatsApp</span>'}
      ${opts.confirmou ? `<button class="btn-topo" onclick="CRMX.confirmou('${id}')"><i class="bi bi-check2"></i> Confirmou</button>${x.whatsapp && opts.ok ? `<button class="btn-topo" onclick="CRMX.confirmouMsg('${id}')"><i class="bi bi-whatsapp"></i> Confirmou + responder</button>` : ''}` : ''}
      <button class="btn-topo" onclick="CRMX.marcar('${tipo}','${id}',true)" style="${feito ? 'display:none' : ''}" data-ac="fazer"><i class="bi bi-check2-circle"></i> Já chamei</button>
      <button class="btn-topo" onclick="CRMX.marcar('${tipo}','${id}',false)" style="${feito ? '' : 'display:none'}" data-ac="desfazer">Desfazer</button>
    </div></div>`;
}

function abaConfirmar(){
  const it = PEND.itens || [], faltam = it.filter(x => !x.contatado_em).length;
  const grupos = {}; it.forEach(x => { (grupos[rotDia(x.inicio)] = grupos[rotDia(x.inicio)] || []).push(x); });
  const corpo = Object.keys(grupos).map(g => `<div class="section-box"><div class="box-tit"><i class="bi bi-calendar-check"></i> ${g} · ${grupos[g].length}</div>
    ${grupos[g].map(x => linhaAcao('confirmar', x, `${hhmm(x.inicio)} · ${esc(x.servico_nome || 'Horário')}${x.barbeiro ? ' · ' + esc(x.barbeiro) : ''}`, 'Confirmar',
      () => mgPreencher(mgTxt(rotDia(x.inicio) === 'Hoje' ? 'h2' : 'dia'), mgVarsAg(x)), { confirmou: true, ok: () => mgPreencher(mgTxt('ok'), mgVarsAg(x)) })).join('')}</div>`).join('');
  return `<div class="v14-kpis">${kpi('Sem confirmar', it.length, 'hoje e amanhã', it.length ? 'destaque' : '')}${kpi('Ainda não chamei', faltam, 'nenhum contato feito', faltam ? 'destaque' : '')}${kpi('Já confirmaram', PEND.confirmados || 0, 'hoje e amanhã')}</div>
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Toque em <b>Confirmar</b>: o WhatsApp abre com a mensagem pronta e o cliente fica marcado como <b>contatado</b>. Se ele responder que vem, toque em <b>Confirmou</b> e ele sai da lista.</div></div>
  ${corpo || `<div class="section-box">${vazio('Todo mundo de hoje e amanhã já confirmou.')}</div>`}`;
}

function abaNovos(){
  const it = NOV.itens || [], naoVistos = it.filter(x => !x.visto_em).length;
  const rotOrig = { link: 'Pelo app', whatsapp: 'WhatsApp', fila: 'Fila de espera', balcao: 'Balcão' };
  return `<div class="v14-kpis">${kpi('Novos agendamentos', it.length, 'últimos 3 dias', naoVistos ? 'destaque' : '')}${kpi('Ainda não vi', naoVistos, 'sem boas-vindas')}</div>
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Cada horário que o cliente marca pelo app aparece aqui. Mande a mensagem de recebido (o cliente fica marcado como contatado) ou só marque que já viu.
    <label style="display:block;margin-top:6px;cursor:pointer"><input type="checkbox" ${CRMX._todos ? 'checked' : ''} onchange="CRMX.todos(this.checked)"> Mostrar também os horários lançados no balcão</label></div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-calendar-plus"></i> Chegaram agora</div>
  ${it.map(x => linhaAcao('novo_agend', x, `${esc(x.servico_nome || 'Horário')} · ${rotDia(x.inicio)} ${hhmm(x.inicio)}${x.barbeiro ? ' · ' + esc(x.barbeiro) : ''} · marcou ${quandoRel(x.criado_em)} ${chip(rotOrig[x.origem] || esc(x.origem || ''))}`, 'Dar boas-vindas',
    () => `Olá, ${primeiro(x.nome)}! Recebemos seu agendamento na ${NEG}: ${x.servico_nome || 'atendimento'}, ${quando(x.inicio)}${x.barbeiro ? ' com ' + x.barbeiro : ''}.\n\nEstá tudo certo! Se precisar mudar, é só avisar por aqui. Deus abençoe!`)).join('') || vazio('Nenhum agendamento novo nos últimos 3 dias.')}</div>`;
}

function abaConvite(c, p){
  const it = c.itens || [];
  return `<div class="v14-kpis">${kpi('Já no sistema novo', c.cadastrados, 'clientes cadastrados')}${kpi('Faltam', c.sem_cadastro, 'com WhatsApp', 'destaque')}${kpi('Já chamei', c.contatados, 'ainda sem cadastro')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-chat-text"></i> Mensagem do convite</div>
    <p class="text-sm text-muted" style="margin-bottom:6px">Pode editar. <b>{nome}</b> vira o primeiro nome do cliente e <b>{link}</b> vira o endereço do app. A alteração fica salva neste computador.</p>
    <textarea id="cvMsg" rows="12" style="width:100%;font-family:inherit" oninput="CRMX.salvarMsg(this.value)">${esc(msgConviteBase())}</textarea>
    <div style="margin-top:6px"><button class="btn-topo" onclick="CRMX.msgPadrao()">Voltar para a mensagem original</button></div></div>
  <div class="section-box"><div style="display:flex;gap:8px;flex-wrap:wrap">
    <input type="search" id="crmBusca" value="${esc(p.q || '')}" placeholder="Buscar por nome ou WhatsApp" style="flex:1;min-width:180px" onkeydown="if(event.key==='Enter')CRMX.buscarConvite()">
    <button class="btn-topo primario" onclick="CRMX.buscarConvite()"><i class="bi bi-search"></i> Buscar</button></div>
    <p class="text-sm text-muted" style="margin-top:6px">Quem veio mais recentemente aparece primeiro; quem você já chamou vai para o fim da lista.</p></div>
  <div class="section-box">${it.map(x => linhaAcao('convite', x, x.ultimo ? 'última visita ' + dataBR(diaSP(x.ultimo)) : 'sem visita recente', 'Convidar',
    () => msgConviteBase().replace(/\{nome\}/g, primeiro(x.nome)).replace(/\{link\}/g, linkApp()))).join('') || vazio('Ninguém encontrado.')}
    ${c.sem_cadastro > it.length ? `<p class="text-sm text-muted" style="margin-top:8px">Mostrando ${it.length} de ${c.sem_cadastro}. Use a busca para achar os outros.</p>` : ''}</div>`;
}


/* ═══ v41 · MIGRAÇÃO DOS PLANOS (CashPag/Cashbarber → Asaas) ═══ */
let MIG = { itens: [] };
let LINK = null;   // v43 · agendamento online ligado/desligado
const MIG_FILTROS = [['saida', 'Sair do CashPag'], ['todos', 'Todos'], ['gerar', 'Falta gerar o link'], ['enviar', 'Falta enviar o link'], ['pagou', 'Já pagou no Asaas'], ['cancelar', 'Falta cancelar no CashPag'], ['cashpag', 'CashPag'], ['manual', 'Manual (Pix)']];
const msgCartao = x => `Olá, ${primeiro(x.nome)}! Tudo bem? Aqui é da ${NEG}.\n\nCom o sistema novo, a mensalidade do seu plano passa a ser cobrada automaticamente no cartão, pelo Asaas, uma plataforma de pagamentos segura.\n\n${x.ultimo_pagamento ? `Seu plano já está pago até ${dataBR(x.venc)}. ` : ''}${x.venc ? `A próxima mensalidade (${dataBR(x.venc)}) já vem pelo Asaas, e o CashPag deixa de cobrar.\n\n` : ''}Para ativar, cadastre o cartão uma única vez neste link:\n${x.asaas_link || '{link}'}\n\nO vencimento continua o mesmo e você não paga em dobro. Os dados do cartão são digitados só na página do Asaas, nunca por WhatsApp.\n\nQualquer dúvida, é só responder aqui. Deus abençoe!`;
/* v83 · saída do CashPag: cancelar lá e passar a pagar pelo app (Pix da barbearia ou cartão no app) */
const foneTxt = w => { const d = String(w || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d; };
const linkConta = () => { const l = linkApp(); return l + (l.includes('?') ? '&' : '?') + 'aba=conta'; };
function msgSaida(x, hoje){
  /* v101: modelo do Thiago para quem vai pagar pelo sistema novo */
  const nome = String(primeiro(x.nome) || '').toLowerCase().replace(/^./, c => c.toUpperCase());
  const quando = x.venc ? ` No dia ${dataBR(x.venc).slice(0, 5)} o pagamento será feito pelo novo sistema.` : ' O pagamento agora será feito pelo novo sistema.';
  const senha = x.senha && !x.entrou ? `Senha provisória: ${x.senha}` : 'Senha: a que você já criou no app';
  return `${nome}, estamos com mudança de sistema! Já cancelamos seu plano no outro sistema.${quando} Segue aqui seu login e senha:\n\n*Seu acesso:*\nLink: ${linkConta()}\nLogin: seu WhatsApp ${foneTxt(x.whatsapp)}\n${senha}\n\nPor favor, entre e faça seu login! Lá você terá acesso aos nossos horários disponíveis e pode fazer seus agendamentos por lá.\n\nAgradecemos a compreensão!\n${NEG}`;
}
function abaSaidaCashpag(m){
  const hoje = diaSP(new Date().toISOString());
  const dd = v => Math.round((new Date(v + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
  const cp = (m.itens || []).filter(x => x.origem === 'cashpag').sort((a, b) => String(a.venc).localeCompare(String(b.venc)));
  const ativos = cp.filter(x => !x.cancelado_em), feitos = cp.filter(x => x.cancelado_em);
  const pago = x => x.ultimo_pagamento && x.venc && dd(x.venc) >= 0;
  const G = [
    ['bi-check2-all', '#2e7d4a', '1º · Já pagaram este mês', 'Cancele no CashPag e mande o acesso: a próxima mensalidade já é pelo app.', ativos.filter(pago)],
    ['bi-exclamation-triangle-fill', '#b3261e', '2º · Falta pagar: venceu ou vence em até 7 dias', 'Mande o acesso para pagar pelo app e cancele no CashPag ANTES do vencimento, senão o CashPag cobra.', ativos.filter(x => !pago(x) && x.venc && dd(x.venc) <= 7)],
    ['bi-calendar-check', 'var(--ouro)', '3º · Falta pagar: vence depois', 'Pode cancelar com calma, até o dia do vencimento de cada um.', ativos.filter(x => !pago(x) && (!x.venc || dd(x.venc) > 7))],
    ['bi-check2-circle', '#2e7d4a', 'Já cancelados no CashPag', 'Pagam pelo app a partir do próximo vencimento.', feitos],
  ];
  const linha = x => {
    const chave = 'saida:' + x.id; MSGS[chave] = { zap: x.whatsapp, texto: () => msgSaida(x, hoje), cliente: x.id };
    const d = x.venc ? dd(x.venc) : null;
    return `<div class="v15-rank crm-lin" id="crm-saida-${x.id}"><div><strong>${esc(x.nome)}</strong>
      <small>${esc(String(x.plano || 'Plano').replace(/^plano\s+/i, ''))} · ${moeda(x.valor || 0)}</small>
      <small>${x.ultimo_pagamento ? `<b>Pagou ${dataBR(x.ultimo_pagamento).slice(0, 5)}</b> · ` : ''}vencimento <b>${dataBR(x.venc)}</b>${d != null && d < 0 ? ' <span style="color:#b3261e">(vencido)</span>' : d != null && d <= 7 ? ` <span style="color:#b36b00">(${d === 0 ? 'hoje' : 'em ' + d + ' dia' + (d === 1 ? '' : 's')})</span>` : ''}</small>
      <small>${x.enviado_em ? chip('Aviso enviado ' + dataBR(diaSP(x.enviado_em)).slice(0, 5)) : chip('Aviso não enviado')} ${x.entrou ? chip('Já usa o app') : x.senha ? chip('Recebe o acesso junto') : ''} ${x.cancelado_em ? `<span class="v15-chip" style="color:#2e7d4a">Cancelado no CashPag ${dataBR(diaSP(x.cancelado_em)).slice(0, 5)}</span>` : ''}</small></div>
      <div class="v15-plano-acoes">
        ${x.whatsapp ? `<button class="btn-topo primario" onclick="CRMX.saidaZap('${x.id}')"><i class="bi bi-whatsapp"></i> ${x.enviado_em ? 'Mandar de novo' : 'Mandar aviso'}</button>` : '<span class="text-sm text-muted">Sem WhatsApp</span>'}
        <button class="btn-topo" onclick="CRMX.migMarcar('${x.id}','cashpag',${x.cancelado_em ? 'false' : 'true'})">${x.cancelado_em ? 'Desfazer cancelamento' : '<i class="bi bi-check2"></i> Cancelei no CashPag'}</button>
        <button class="btn-topo" onclick="CRMX.pagou('${x.id}')"><i class="bi bi-cash-coin"></i> Já pagou</button>
      </div></div>`;
  };
  return `<div class="v14-kpis">${kpi('Pagam no CashPag', cp.length, 'planos ativos')}${kpi('Falta cancelar lá', ativos.length, 'ainda cobram no CashPag', ativos.length ? 'destaque' : '')}${kpi('Urgente', G[1][4].length, 'falta pagar e vence em 7 dias', G[1][4].length ? 'destaque' : '')}${kpi('Já cancelados', feitos.length, 'passam a pagar pelo app')}</div>
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div><b>Para cada cliente:</b> 1) toque em <b>Mandar aviso</b>: a mensagem explica a mudança e já leva o acesso ao app; 2) cancele a assinatura dele no CashPag; 3) toque em <b>Cancelei no CashPag</b>. Na data do vencimento ele paga pelo app (Pix da barbearia ou cartão) e aparece na Cobrança como os outros.</div></div>
  <div class="section-box" style="display:flex;gap:6px;flex-wrap:wrap">${MIG_FILTROS.map(([k, t]) => `<button class="btn-topo ${k === 'saida' ? 'primario' : ''}" onclick="CRMX.migFiltro('${k}')">${t}</button>`).join('')}</div>
  ${G.map(([ic, cor, t, dica, l]) => l.length ? `<div class="section-box"><div class="box-tit" style="color:${cor}"><i class="bi ${ic}"></i> ${t} · ${l.length}</div><p class="text-sm text-muted" style="margin:-4px 0 8px">${dica}</p>${l.map(linha).join('')}</div>` : '').join('') || `<div class="section-box">${vazio('Ninguém paga no CashPag.')}</div>`}`;
}
function abaMigracao(m, filtro){
  if (filtro === 'saida') return abaSaidaCashpag(m);
  const todos = m.itens || [], hoje = diaSP(new Date().toISOString());
  const dias = v => Math.round((new Date(v + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
  const falta = x => !x.pago_asaas_em && x.asaas_link && !x.enviado_em;
  const gerar = x => !x.cartao;
  const pagouA = x => !!x.pago_asaas_em;
  const cancelar = x => x.pago_asaas_em && x.origem === 'cashpag' && !x.cancelado_em;
  const n = { gerar: todos.filter(gerar).length, pagou: todos.filter(pagouA).length, cartao: todos.filter(x => x.cartao).length, env: todos.filter(x => x.enviado_em && !x.cartao).length, falta: todos.filter(falta).length, canc: todos.filter(cancelar).length,
    cp: todos.filter(x => x.origem === 'cashpag').length, mn: todos.filter(x => x.origem === 'manual').length };
  const lista = todos.filter(x => filtro === 'gerar' ? gerar(x) : filtro === 'pagou' ? pagouA(x) : filtro === 'enviar' ? falta(x) : filtro === 'cancelar' ? cancelar(x) : filtro === 'cashpag' ? x.origem === 'cashpag' : filtro === 'manual' ? x.origem === 'manual' : true);
  const faixas = [['Já vencidos', x => dias(x.venc) < 0], ['Vencem nos próximos 7 dias', x => dias(x.venc) >= 0 && dias(x.venc) <= 7], ['De 8 a 14 dias', x => dias(x.venc) > 7 && dias(x.venc) <= 14], ['De 15 a 21 dias', x => dias(x.venc) > 14 && dias(x.venc) <= 21], ['Mais de 21 dias', x => dias(x.venc) > 21]];
  const linha = x => {
    const st = x.pago_asaas_em ? `<span class="v15-chip" style="background:#3f9b5f1f;color:#2e7d4a;border:1px solid #3f9b5f66"><i class="bi bi-check2-circle"></i> Pagou no Asaas ${dataBR(x.pago_asaas_em).slice(0, 5)}</span>` : !x.cartao ? chip('Falta gerar o link') : x.enviado_em ? chip('Link enviado ' + dataBR(diaSP(x.enviado_em)).slice(0, 5) + ' · aguardando pagamento') : chip('Link pronto · falta enviar');
    const fm = x.forma ? chip({ credito: 'Crédito', debito: 'Débito', pix: 'Pix' }[x.forma]) : '';
    const org = x.origem === 'cashpag' ? chip('CashPag') : x.origem === 'manual' ? chip('Manual (Pix)') : '';
    const canc = x.origem === 'cashpag' ? (x.cancelado_em ? `<span class="v15-chip" style="background:#3f9b5f1f;color:#2e7d4a;border:1px solid #3f9b5f66">Cancelado no CashPag</span>` : x.pago_asaas_em ? chip('Cancelar no CashPag!', 'ouro') : '') : '';
    const chave = 'mig:' + x.id; MSGS[chave] = { zap: x.whatsapp, texto: () => msgCartao(x), cliente: x.id };
    return `<div class="v15-rank crm-lin" id="crm-mig-${x.id}"><div><strong>${esc(x.nome)}</strong>
      <small>${esc(String(x.plano || 'Plano').replace(/^plano\s+/i, ''))} · ${moeda(x.valor || 0)}</small>
      <small>${x.ultimo_pagamento ? `<b>Já pagou ${x.origem === 'cashpag' ? 'no CashPag' : ''} em ${dataBR(x.ultimo_pagamento)}</b> · ` : ''}próxima mensalidade <b>${dataBR(x.venc)}</b>${dias(x.venc) < 0 ? ' <span style="color:var(--vermelho)">(vencida)</span>' : dias(x.venc) <= 7 ? ` <span style="color:#b36b00">(em ${dias(x.venc)} dia${dias(x.venc) === 1 ? '' : 's'})</span>` : ''}</small>
      <small>${org} ${fm} ${st} ${canc}</small></div>
      <div class="v15-plano-acoes">
        ${!x.cartao ? `<button class="btn-topo primario" onclick="CRMX.migGerar('${x.id}', ${x.tem_cliente_asaas ? 'true' : 'false'})"><i class="bi bi-link-45deg"></i> Gerar link do Asaas</button>`
          : x.whatsapp && x.asaas_link && !x.pago_asaas_em ? `<button class="btn-topo primario" onclick="CRMX.migZap('${x.id}')"><i class="bi bi-whatsapp"></i> ${x.enviado_em ? 'Mandar o link de novo' : 'Mandar link do Asaas'}</button>`
          : !x.whatsapp ? '<span class="text-sm text-muted">Sem WhatsApp</span>' : ''}
        <select onchange="CRMX.migForma('${x.id}', this.value)" title="Forma de pagamento escolhida" style="max-width:150px"><option value="">Forma: ?</option><option value="credito"${x.forma === 'credito' ? ' selected' : ''}>Crédito</option><option value="debito"${x.forma === 'debito' ? ' selected' : ''}>Débito</option><option value="pix"${x.forma === 'pix' ? ' selected' : ''}>Pix</option></select>
        <button class="btn-topo" onclick="CRMX.pagou('${x.id}')"><i class="bi bi-cash-coin"></i> Já pagou</button>
        <button class="btn-topo" onclick="CRMX.migMarcar('${x.id}','enviado',${x.enviado_em ? 'false' : 'true'})">${x.enviado_em ? 'Desfazer envio' : 'Já enviei'}</button>
        ${x.origem === 'cashpag' ? `<button class="btn-topo" onclick="CRMX.migMarcar('${x.id}','cashpag',${x.cancelado_em ? 'false' : 'true'})">${x.cancelado_em ? 'Desfazer cancelamento' : 'Cancelei no CashPag'}</button>` : ''}
      </div></div>`;
  };
  const corpo = faixas.map(([t, f]) => { const g = lista.filter(f); return g.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-calendar-event"></i> ${t} · ${g.length}</div>${g.map(linha).join('')}</div>` : ''; }).join('');
  return `<div class="section-box" id="migHook"><div class="box-tit"><i class="bi bi-broadcast"></i> Confirmação automática do Asaas</div>
    <p class="text-sm" id="migHookTxt">Conferindo…</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn-topo primario" onclick="CRMX.migConciliar(this)"><i class="bi bi-arrow-repeat"></i> Buscar pagamentos no Asaas</button>
    <button class="btn-topo" onclick="CRMX.migHookArrumar(this)"><i class="bi bi-wrench"></i> Arrumar o aviso automático</button></div></div>
  <div class="v14-kpis">${kpi('Planos ativos', todos.length, n.cp + ' CashPag · ' + n.mn + ' manuais')}${kpi('Falta gerar o link', n.gerar, 'sem cobrança no Asaas', n.gerar ? 'destaque' : '')}${kpi('Já pagou no Asaas', n.pagou, 'pagamento confirmado')}${kpi('Falta enviar o link', n.falta, 'ninguém chamado ainda', n.falta ? 'destaque' : '')}${kpi('Link enviado', n.env, 'aguardando o cartão')}${kpi('Cancelar no CashPag', n.canc, 'pagou no Asaas e ainda cobra lá', n.canc ? 'destaque' : '')}</div>
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>A lista segue a ordem de quem vence primeiro. Envie o link do cartão, marque <b>Já enviei</b> e, quando o cliente cadastrar, <b>cancele o plano dele no CashPag</b> e marque aqui. <b>CashPag</b> é quem pagava no cartão recorrente: depois de cadastrar o cartão no Asaas, cancele o plano dele lá. <b>Manual</b> é quem paga por Pix: não tem nada para cancelar. Com o Asaas ligado, <b>todos</b> passam a pagar no cartão, direto pelo Asaas.</div></div>
  <div class="section-box" style="display:flex;gap:6px;flex-wrap:wrap">${MIG_FILTROS.map(([k, t]) => `<button class="btn-topo ${filtro === k ? 'primario' : ''}" onclick="CRMX.migFiltro('${k}')">${t}</button>`).join('')}</div>
  ${corpo || `<div class="section-box">${vazio('Nenhum plano neste filtro.')}</div>`}`;
}

/* ═══ HOJE ═══ */
function blocoHoje(titulo, icone, grupo, linhaFn, vazioTxt){
  const it = (grupo && grupo.itens) || [];
  return`<div class="section-box"><div class="box-tit"><i class="bi ${icone}"></i> ${titulo} · ${grupo ? grupo.total : 0}</div>
    ${it.map(linhaFn).join('') || vazio(vazioTxt)}${grupo && grupo.total > it.length ?`<p class="text-sm text-muted" style="margin-top:8px">Mostrando os ${it.length} primeiros.</p>` : ''}</div>`;
}
const linhaPessoa = (x, sub, mensagem, rotulo) =>`<div class="v15-rank"><div><strong>${esc(x.nome)}</strong><small>${sub}</small></div>
  <div class="v15-plano-acoes">${wpp(x, mensagem, rotulo, 'primario')}${ficha(x.id)}</div></div>`;

function abaHoje(d){
  const t = d.tarefas || [];
  return`<div class="v14-kpis">
    ${kpi('Sumidos', d.sumidos.total, 'sem vir há mais de 45 dias', d.sumidos.total ? 'destaque' : '')}
    ${kpi('Planos vencendo', d.vencendo.total, 'próximos 7 dias e atrasados')}
    ${kpi('Aniversários', d.aniversario.total, 'nos próximos 7 dias')}
    ${kpi('Tarefas', t.length, t.filter(x => x.atrasada).length ? t.filter(x => x.atrasada).length + ' atrasada(s)' : 'em dia', t.some(x => x.atrasada) ? 'destaque' : '')}</div>
  ${t.length ?`<div class="section-box"><div class="box-tit"><i class="bi bi-check2-square"></i> Tarefas · ${t.length}</div>${t.map(linhaTarefa).join('')}</div>` : ''}
  ${blocoHoje('Sumidos', 'bi-person-dash', d.sumidos, x => linhaPessoa(x,`última visita há ${dia(x.dias)}${x.freq ? ' · costuma vir a cada ' + dia(x.freq) : ''}`, msg.sumido(x), 'Chamar'), 'Ninguém sumido. Ótimo!')}
  ${blocoHoje('Planos vencendo ou atrasados', 'bi-cash-coin', d.vencendo, x => linhaPessoa(x,`${esc(x.plano || 'Plano')} · ${x.atraso > 0 ? 'venceu há ' + dia(x.atraso) : x.atraso === 0 ? 'vence hoje' : 'vence em ' + dia(-x.atraso)} (${dataBR(x.vence)})`, msg.plano(x), x.atraso > 0 ? 'Cobrar' : 'Lembrar'), 'Nenhum plano para cobrar agora.')}
  ${blocoHoje('Aniversariantes da semana', 'bi-gift', d.aniversario, x => linhaPessoa(x, x.em === 0 ? '<b>faz aniversário hoje</b>' :`faz aniversário em ${dia(x.em)} (${dataBR(x.nascimento).slice(0, 5)})`, msg.aniv(x), 'Parabéns'), 'Nenhum aniversário nesta semana.')}
  ${blocoHoje('Clientes novos (últimos 14 dias)', 'bi-person-plus', d.novos, x => linhaPessoa(x, 'cadastrou há pouco e ainda não agendou', msg.novo(x), 'Boas-vindas'), 'Nenhum cliente novo sem agendamento.')}`;
}

function linhaTarefa(x){
  return`<div class="v15-rank"><div><strong>${esc(x.texto)}</strong><small>${esc(x.nome || '')} · ${dataBR(x.quando)} ${x.atrasada ? chip('atrasada', 'ouro') : ''}</small></div>
    <div class="v15-plano-acoes">${x.whatsapp ? wpp(x,`Oi, ${primeiro(x.nome)}!`, 'WhatsApp') : ''}
    ${x.cliente_id || x.lead_id ? ficha(x.cliente_id, x.lead_id) : ''}
    <button class="btn-topo" onclick="CRMX.feita('${x.id}')"><i class="bi bi-check2"></i> Feita</button></div></div>`;
}

/* ═══ FUNIL ═══ */
function abaFunil(f){
  const it = f.itens || [];
  const col = ([k, nome]) => {
    const l = it.filter(x => x.etapa === k);
    return`<div class="section-box"><div class="box-tit">${nome} · ${l.length}${l.length && k !== 'perdido' ? ' · ' + moeda(l.reduce((s, x) => s + Number(x.valor || 0), 0)) : ''}</div>
      ${l.map(x =>`<div class="v15-rank"><div><strong>${esc(x.nome)}</strong>
        <small>${esc(x.interesse || 'sem interesse informado')}${x.valor ? ' · ' + moeda(x.valor) : ''}${x.origem ? ' · ' + esc(x.origem) : ''}</small>
        ${x.proxima ?`<small>${chip('Próx.: ' + esc(x.proxima.texto) + ' · ' + dataBR(x.proxima.quando))}</small>` : ''}${x.motivo_perda ?`<small>Motivo: ${esc(x.motivo_perda)}</small>` : ''}</div>
        <div class="v15-plano-acoes">${wpp(x, msg.lead(x), 'WhatsApp', 'primario')}${ficha(null, x.id)}
        <select aria-label="Mover para" onchange="CRMX.mover('${x.id}',this.value);this.value=''"><option value="">Mover…</option>${ETAPAS.filter(e => e[0] !== k).map(e =>`<option value="${e[0]}">${e[1]}</option>`).join('')}</select></div></div>`).join('') || vazio('Ninguém aqui.')}</div>`;
  };
  return`<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Use o funil para quem <b>ainda não é cliente</b>: alguém que chamou no WhatsApp, pediu preço de noivo, de prótese, de plano. Anote o interesse, mova de etapa e, quando fechar, vire cliente com um toque na ficha.</div></div>
  <div style="margin-bottom:12px"><button class="btn-topo primario" onclick="CRMX.novoLead()"><i class="bi bi-plus-lg"></i> Novo contato</button></div>
  ${ETAPAS.map(col).join('')}`;
}

/* ═══ CONTATOS ═══ */
function abaContatos(c, p){
  const it = c.itens || [];
  return`<div class="section-box"><div style="display:flex;gap:8px;flex-wrap:wrap">
    <input type="search" id="crmBusca" value="${esc(p.q || '')}" placeholder="Buscar por nome ou WhatsApp" style="flex:1;min-width:180px" onkeydown="if(event.key==='Enter')CRMX.buscar()">
    <select id="crmEtq" onchange="CRMX.buscar()"><option value="">Todas as etiquetas</option>${ETQ.map(e =>`<option value="${e.id}"${p.et === e.id ? ' selected' : ''}>${esc(e.nome)}</option>`).join('')}</select>
    <button class="btn-topo primario" onclick="CRMX.buscar()"><i class="bi bi-search"></i> Buscar</button></div></div>
  <p class="text-sm text-muted" style="margin:6px 2px">${c.total} contato${c.total === 1 ? '' : 's'}${it.length < c.total ? ' · mostrando ' + it.length : ''}</p>
  <div class="section-box">${it.map(x =>`<div class="v15-rank"><div><strong>${esc(x.nome)}</strong>
    <small>${(x.etiquetas || []).map(tag).join(' ')}${x.proxima ? ' ' + chip('Tarefa: ' + esc(x.proxima.texto) + ' · ' + dataBR(x.proxima.quando)) : ''}</small></div>
    <div class="v15-plano-acoes">${wpp(x,`Oi, ${primeiro(x.nome)}!`, 'WhatsApp')}${ficha(x.id)}</div></div>`).join('') || vazio('Ninguém encontrado.')}</div>`;
}

/* ═══ ETIQUETAS ═══ */
function abaEtiquetas(){
  return`<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Etiquetas ajudam a separar a clientela: VIP, noivo, prótese, indicação… Marque na ficha de cada cliente e depois filtre em <b>Contatos</b>.</div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-tags"></i> Suas etiquetas</div>
  ${ETQ.map(e =>`<div class="v15-rank"><div>${tag(e)} <small>${e.qtd} cliente${e.qtd === 1 ? '' : 's'}</small></div>
    <div class="v15-plano-acoes"><button class="btn-topo" onclick="CRMX.etqForm('${e.id}')"><i class="bi bi-pencil"></i> Editar</button>
    <button class="btn-topo" onclick="CRMX.etqApagar('${e.id}')"><i class="bi bi-trash"></i></button></div></div>`).join('') || vazio('Nenhuma etiqueta ainda.')}
  <div style="margin-top:10px"><button class="btn-topo primario" onclick="CRMX.etqForm()"><i class="bi bi-plus-lg"></i> Nova etiqueta</button></div></div>`;
}

/* ═══ ACESSO: só quem a DuoTech liberou (recepção) vê o CRM ═══ */
/* Senha extra do CRM: true = pede senha ao abrir o CRM; false = abre direto (continua restrito a quem tem a permissão CRM no perfil). */
const CRM_PEDE_SENHA = false;
let LIBERADO = null, ATE = 0;
const esconder = () => document.querySelectorAll('[data-nav="crm"]').forEach(a => { const li = a.closest('li') || a; li.style.display = LIBERADO ? '' : 'none'; });
async function checarAcesso(){
  if (!V15.REAL) { LIBERADO = true; return; }
  try { LIBERADO = !!(await rpc('crm_acesso')); } catch (_) { LIBERADO = false; }
  esconder();
}
document.querySelectorAll('[data-nav="crm"]').forEach(a => { (a.closest('li') || a).style.display = 'none'; });
setTimeout(checarAcesso, 1500); setTimeout(checarAcesso, 5000);
/* v63: confere de novo enquanto não estiver liberado (login feito depois que a página abriu, sessão lenta, domínio novo) */
setInterval(() => { if (LIBERADO !== true) checarAcesso(); }, 8000);
window.addEventListener('focus', () => { if (LIBERADO !== true) checarAcesso(); });

/* ═══ TELA ═══ */

/* ═══ v43 · STORY DE VAGAS (manhã, tarde e noite) ═══ */
const ST = { dia: 'hoje', thiago: false, cache: null, dados: {} };
const ST_PER = [['manha', 'Manhã', '07:00', '12:00'], ['tarde', 'Tarde', '12:00', '18:00'], ['noite', 'Noite', '18:00', '20:00']];
const stMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const stHora = m => { const h = Math.floor(m / 60), mm = m % 60; return h + 'h' + (mm ? String(mm).padStart(2, '0') : ''); };
const stDiaAlvo = () => {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if (ST.dia === 'amanha') d.setDate(d.getDate() + 1);
  else if (/^\+\d$/.test(ST.dia)) d.setDate(d.getDate() + Number(ST.dia.slice(1)));
  return d;
};
function stJanelas(lista, alvo, ini, fim){
  const dd = String(alvo.getDate()).padStart(2, '0') + '/' + String(alvo.getMonth() + 1).padStart(2, '0');
  const a = stMin(ini), b = stMin(fim), por = {};
  (lista || []).filter(x => String(x.dia).startsWith(dd) && (ST.thiago || !x.ultimo_recurso)).forEach(x => {
    const de = Math.max(stMin(x.de), a), ate = Math.min(stMin(x.ate), b);
    if (ate - de >= 30) (por[x.barbeiro] = por[x.barbeiro] || { nome: x.barbeiro, ult: !!x.ultimo_recurso, iv: [] }).iv.push([de, ate]);
  });
  return Object.values(por).sort((p, q) => (p.ult - q.ult) || p.nome.localeCompare(q.nome)).map(bb => {
    bb.iv.sort((p, q) => p[0] - q[0]); const m = [];
    bb.iv.forEach(i => { const u = m[m.length - 1]; if (u && i[0] <= u[1]) u[1] = Math.max(u[1], i[1]); else m.push(i.slice()); });
    return { nome: bb.nome, jan: m };
  });
}
function abaStory(){
  const dias = [['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['+2', '+2 dias'], ['+3', '+3 dias'], ['+4', '+4 dias'], ['+5', '+5 dias']];
  const aviso = LINK && !LINK.ativo ? `<div class="section-box" style="border-left:4px solid #e08a2e"><i class="bi bi-exclamation-triangle"></i> O link de agendamento está <b>FECHADO</b>. Reabra no topo desta tela antes de publicar o story, senão o cliente cai na mensagem de pausa.</div>` : '';
  return `${aviso}<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Escolha o dia e toque em <b>Gerar</b>. O sistema lê a agenda, monta uma arte para <b>manhã, tarde e noite</b> (com o nome de cada barbeiro e os horários dele; o Thiago entra se você marcar) e você baixa ou compartilha direto para o status do WhatsApp.</div></div>
  <div class="section-box" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${dias.map(([k, t]) => `<button class="btn-topo ${ST.dia === k ? 'primario' : ''}" onclick="CRMX.storyDia('${k}')">${t}</button>`).join('')}
    <label class="aceite" style="margin-left:8px"><input type="checkbox" ${ST.thiago ? 'checked' : ''} onchange="CRMX.storyThiago(this.checked)"> <span>Incluir Thiago (última opção)</span></label>
    <button class="btn-topo primario" onclick="CRMX.storyGerar()"><i class="bi bi-image"></i> Gerar</button></div>
  <div id="stArea" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px"></div>`;
}
function stDesenhar(cv, per, alvo, jan, logo){
  const W = 1080, H = 1920, c = cv.getContext('2d'); cv.width = W; cv.height = H;
  const OURO = '#ffffff', OURO2 = '#ffffff';
  c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, 520, 80, W / 2, 520, 900); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = OURO; c.lineWidth = 4; c.strokeRect(46, 46, W - 92, H - 92); c.lineWidth = 1.5; c.strokeRect(62, 62, W - 124, H - 124);
  if (logo) { const lw = 380, lh = lw * logo.height / logo.width; c.drawImage(logo, (W - lw) / 2, 130, lw, lh); }
  c.textAlign = 'center'; c.fillStyle = OURO2; c.font = '700 150px Georgia, "Times New Roman", serif'; c.fillText('VAGAS', W / 2, 740);
  const dsem = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][alvo.getDay()];
  const hoje = new Date(); const ehHoje = alvo.toDateString() === hoje.toDateString();
  c.fillStyle = '#fff'; c.font = '600 54px Arial, sans-serif'; c.fillText((ehHoje ? 'HOJE · ' : '') + dsem.toUpperCase(), W / 2, 830);
  c.fillStyle = '#bdbdbd'; c.font = '500 46px Arial, sans-serif'; c.fillText(String(alvo.getDate()).padStart(2, '0') + '/' + String(alvo.getMonth() + 1).padStart(2, '0') + '  ·  ' + per[1].toUpperCase(), W / 2, 900);
  c.fillRect(W / 2 - 90, 940, 180, 3);
  let y = 1010;
  if (!jan.length) {
    c.fillStyle = '#bbb'; c.font = '500 52px Arial, sans-serif'; c.fillText('Agenda cheia neste período', W / 2, 1180);
    c.font = '400 40px Arial, sans-serif'; c.fillText('Veja outros horários no link', W / 2, 1250);
  } else {
    const lista = jan.slice(0, 3), apertado = lista.length >= 3;
    if (apertado) y = 985;
    lista.forEach(bb => {
      const x = 110, w = W - 220, h = apertado ? 158 : 184, r = 34;
      c.fillStyle = 'rgba(255,255,255,.10)'; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.font = (apertado ? '700 50px' : '700 56px') + ' Arial, sans-serif'; c.fillText(bb.nome.toUpperCase(), W / 2, y + (apertado ? 66 : 80));
      const txt = bb.jan.slice(0, 3).map(([p, q]) => stHora(p) + ' às ' + stHora(q)).join('   ·   ');
      c.fillStyle = '#d9d9d9'; c.font = (txt.length > 34 ? '500 38px' : apertado ? '500 44px' : '500 48px') + ' Arial, sans-serif'; c.fillText(txt, W / 2, y + (apertado ? 126 : 144));
      y += h + (apertado ? 18 : 26);
    });
  }
  c.fillStyle = OURO2; c.font = '700 54px Arial, sans-serif'; c.fillText('AGENDE PELO LINK', W / 2, 1640);
  c.fillStyle = '#fff'; c.font = '500 40px Arial, sans-serif'; c.fillText('Toque no link da bio ou do nosso status', W / 2, 1705);
  c.fillStyle = '#9a9a9a'; c.font = '500 34px Arial, sans-serif'; c.fillText(String(NEG), W / 2, 1790);
}

TELAS.crm = (p = {}) => tela('CRM', async () => {
  if (LIBERADO === null) await checarAcesso();
  if (!LIBERADO) return { bloqueado: true };
  if (CRM_PEDE_SENHA && Date.now() >= ATE) { const st = await rpc('crm_senha_status'); return { trancado: true, definida: !!st.definida }; }
  ATE = Date.now() + 15 * 60e3;
  const aba = p.aba || 'hoje';
  try { LINK = await rpc('crm_link_agendamento', { p_ativo: null }); } catch (_) { LINK = null; }
  const h = await rpc('crm_hoje'); ETQ = h.etiquetas || [];
  const [pend, nov] = await Promise.all([rpc('crm_confirmar', { p_dias: 1 }), rpc('crm_novos_agend', { p_todos: !!CRMX._todos })]);
  PEND = pend || { itens: [], confirmados: 0 }; NOV = nov || { itens: [] };
  try { MG = await rpc('crm_msgs_ler') || {}; } catch (_) { MG = {}; }
  if (aba === 'remarketing') return { aba, h, rm: await rpc('crm_remarketing', { p_busca: p.q || null, p_grupo: p.g || 'todos', p_ultima: p.u || 'todos', p_horario: p.hz || 'todos', p_oferta: p.o || 'todos', p_limite: Number(p.lim) || 60 }), p };
  if (aba === 'acessos') return { aba, h, ac: await rpc('crm_acessos', { p_busca: p.q || null, p_status: p.s || 'todos', p_grupo: p.g || 'urgencia', p_dia: p.d || 'todos', p_limite: Number(p.lim) || (p.g && p.g !== 'urgencia' ? 60 : 200) }), p };
  if (aba === 'story') return { aba, h };
  if (aba === 'caixa') return { aba, h, cx: await rpc('caixa_vendas_dia', { p_data: null }) };
  if (aba === 'migracao') { MIG = await rpc('crm_migracao'); return { aba, h, filtro: p.filtro || CRMX._migFiltro || 'saida' }; }
  if (aba === 'convite') return { aba, h, cv: await rpc('crm_convite', { p_busca: p.q || null, p_limite: 150 }), p };
  if (aba === 'funil') return { aba, h, f: await rpc('crm_funil') };
  if (aba === 'contatos') return { aba, h, c: await rpc('crm_contatos', { p_busca: p.q || null, p_etiqueta: p.et || null }) };
  return { aba, h };
}, d => {
  if (d.bloqueado) return`<div class="section-box v15-demo"><i class="bi bi-lock"></i> O CRM é de uso restrito da recepção.</div>`;
  if (d.trancado) return`<div class="section-box" style="max-width:420px;margin:20px auto"><div class="box-tit"><i class="bi bi-lock-fill"></i> CRM protegido</div>
    <p class="text-sm" style="margin-bottom:10px">${d.definida ? 'Digite a senha do CRM para entrar.' : 'Crie uma senha de 4 a 8 números para o CRM. Só quem souber a senha entra.'}</p>
    <div class="campo"><label for="cSenha">${d.definida ? 'Senha' : 'Nova senha'}</label><input id="cSenha" type="password" inputmode="numeric" maxlength="8" autocomplete="off" onkeydown="if(event.key==='Enter')CRMX.entrar(${d.definida})"></div>
    ${d.definida ? '' : '<div class="campo"><label for="cSenha2">Repita a senha</label><input id="cSenha2" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>'}
    <button class="btn-modal primario" onclick="CRMX.entrar(${d.definida})"><i class="bi bi-unlock"></i> Entrar</button></div>`;
  D = d.h;
  const n = D.sumidos.total + D.vencendo.total + D.aniversario.total + (D.tarefas || []).length;
  const corpo = d.aba === 'confirmar' ? abaConfirmar() : d.aba === 'novos' ? abaNovos() : d.aba === 'story' ? abaStory() : d.aba === 'caixa' ? abaCaixa(d.cx) : d.aba === 'migracao' ? abaMigracao(MIG, d.filtro) : d.aba === 'remarketing' ? abaRemarketing(d.rm, d.p || {}) : d.aba === 'acessos' ? abaAcessos(d.ac, d.p || {}) : d.aba === 'mensagens' ? abaMensagens() : d.aba === 'convite' ? abaConvite(d.cv, d.p || {}) : d.aba === 'funil' ? abaFunil(d.f) : d.aba === 'contatos' ? abaContatos(d.c, p) : d.aba === 'etiquetas' ? abaEtiquetas() : abaHoje(D);
  const faixaLink = LINK ? `<div class="section-box" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between;${LINK.ativo ? '' : 'border-left:4px solid #e08a2e'}">
    <div><strong><i class="bi ${LINK.ativo ? 'bi-unlock' : 'bi-lock'}"></i> Agendamento online: ${LINK.ativo ? 'ABERTO' : 'FECHADO'}</strong>
    <small style="display:block" class="text-muted">${LINK.ativo ? 'Os clientes conseguem marcar horário pelo link.' : 'O link mostra aviso de pausa. Ninguém marca pelo app.'}</small></div>
    <button class="btn-topo ${LINK.ativo ? '' : 'primario'}" onclick="CRMX.linkAlternar(${LINK.ativo ? 'false' : 'true'})"><i class="bi ${LINK.ativo ? 'bi-pause-circle' : 'bi-play-circle'}"></i> ${LINK.ativo ? 'Fechar o link' : 'Reabrir o link'}</button></div>` : '';
  if (d.aba === 'migracao') setTimeout(() => CRMX.migHookVer(), 50);
  return`<div class="section-header"><h2>CRM</h2>${CRM_PEDE_SENHA ? '<button class="btn-topo" onclick="CRMX.trancar()"><i class="bi bi-lock"></i> Trancar</button>' : ''}</div>
  ${faixaLink}
  <div class="crm-abas2">${abas('crm', d.aba, [['hoje', 'Hoje', n || ''], ['confirmar', 'Confirmar', (PEND.itens || []).filter(x => !x.contatado_em).length || ''], ['novos', 'Novos horários', (NOV.itens || []).filter(x => !x.visto_em).length || ''], ['convite', 'Convidar'], ['remarketing', 'Remarketing de planos'], ['acessos', 'Acessos dos clientes'], ['mensagens', 'Mensagens prontas'], ['caixa', 'Caixa e fechamento'], ['story', 'Story de vagas'], ['migracao', 'Migração'], ['funil', 'Funil'], ['contatos', 'Contatos'], ['etiquetas', 'Etiquetas']])}</div>
  ${corpo}`;
});

/* ═══ AÇÕES ═══ */
const ir = (aba, extra) => { CRMX._aba = aba; return navegar('crm', Object.assign({ aba }, extra || {})); };
const val = id => (document.getElementById(id) || {}).value || '';
async function chamar(nome, args, ok){
  try {
    const r = await rpc(nome, args);
    if (r && r.erro) { DB.toast(r.erro, 'aviso'); return null; }
    if (ok) DB.toast(ok, 'sucesso');
    return r || {};
  } catch (e) { DB.toast(String(e.message || e), 'erro'); return null; }
}

/* ═══ v47 · caixa (venda avulsa) e fechamento do dia ═══ */
const FORMAS = [['dinheiro', 'Dinheiro'], ['pix', 'Pix'], ['cartao_credito', 'Cartão crédito'], ['cartao_debito', 'Cartão débito']];
const brl = n => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
const IMP = { tipo: 'financeiro', linhas: [] };
const SINON = {
  data: ['data', 'dia', 'data do atendimento', 'data pagamento', 'data de pagamento', 'vencimento'],
  hora: ['hora', 'horario', 'horário', 'inicio', 'início'],
  cliente: ['cliente', 'nome', 'nome do cliente', 'comanda'],
  servico: ['servico', 'serviço', 'servicos', 'serviços', 'procedimento'],
  barbeiro: ['barbeiro', 'profissional', 'funcionario', 'funcionário', 'atendente'],
  valor: ['valor', 'total', 'valor total', 'valor pago', 'preco', 'preço'],
  forma: ['forma', 'forma de pagamento', 'pagamento', 'meio de pagamento', 'forma pagamento'],
  descricao: ['descricao', 'descrição', 'historico', 'histórico', 'detalhe'],
  tipo: ['tipo', 'natureza', 'entrada/saida', 'entrada/saída'],
  duracao: ['duracao', 'duração']
};
const nrm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
function impDivide(txt){
  const ls = txt.replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!ls.length) return [];
  const sep = ['\t', ';', ','].map(c => [c, ls[0].split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const lin = l => { const o = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
  return ls.map(lin);
}
function impLer(txt){
  const m = impDivide(txt); if (m.length < 2) return [];
  const cab = m[0].map(nrm), idx = {};
  Object.keys(SINON).forEach(k => { const i = cab.findIndex(c => SINON[k].map(nrm).includes(c)); if (i >= 0) idx[k] = i; });
  return m.slice(1).map(l => {
    const o = {}; Object.keys(idx).forEach(k => o[k] = l[idx[k]] || '');
    let dt = o.data || '', hr = o.hora || '';
    const mt = dt.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (mt) { const a = mt[3].length === 2 ? '20' + mt[3] : mt[3]; o.data = `${a}-${mt[2].padStart(2, '0')}-${mt[1].padStart(2, '0')}`; if (mt[4] && !hr) hr = `${mt[4].padStart(2, '0')}:${mt[5]}`; }
    else if (!/^\d{4}-\d{2}-\d{2}/.test(dt)) o.data = '';
    const mh = hr.match(/(\d{1,2})[:h](\d{2})?/); o.hora = mh ? `${mh[1].padStart(2, '0')}:${mh[2] || '00'}` : '';
    if (o.valor !== undefined) { const lim = String(o.valor).replace(/[^\d,.\-]/g, ''); const n = parseFloat(lim.includes(',') ? lim.replace(/\./g, '').replace(',', '.') : lim); o.valor = isNaN(n) ? '' : n.toFixed(2).replace('.', ','); }
    return o;
  }).filter(o => o.cliente || o.descricao);
}
function abaCaixa(cx){
  cx = cx || { itens: [], total: 0, por_forma: {} };
  const lista = cx.itens.length ? `<table class="tabela"><thead><tr><th>Hora</th><th>Produto</th><th>Qtd</th><th>Forma</th><th>Total</th><th></th></tr></thead><tbody>${cx.itens.map(i => `<tr><td>${i.hora}</td><td>${esc(i.item)}${i.cliente ? ` <small class="text-muted">(${esc(i.cliente)})</small>` : ''}</td><td>${i.qtd}</td><td>${(FORMAS.find(f => f[0] === i.forma) || [0, i.forma])[1]}</td><td>${brl(i.total)}</td><td><button class="btn-topo" title="Anular venda" onclick="CRMX.vendaAnular('${i.id}')"><i class="bi bi-x-circle"></i></button></td></tr>`).join('')}</tbody></table>
    <p class="text-sm" style="margin-top:8px"><b>Total do dia: ${brl(cx.total)}</b> · ${Object.keys(cx.por_forma).map(k => `${(FORMAS.find(f => f[0] === k) || [0, k])[1]}: ${brl(cx.por_forma[k])}`).join(' · ')}</p>` : '<p class="text-sm text-muted">Nenhuma venda de produto hoje.</p>';
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-cart3"></i> Venda no caixa (refrigerante, salgadinho, etc.)</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">Digite o que foi vendido. Entra no financeiro como entrada de "Produtos", na forma de pagamento escolhida. Quando tivermos estoque, esta tela passa a baixar o estoque sozinha.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">
      <div class="campo"><label for="vItem">Produto</label><input id="vItem" placeholder="Ex.: Coca-Cola lata" list="vSug"><datalist id="vSug"><option value="Coca-Cola lata"><option value="Refrigerante"><option value="Água"><option value="Salgadinho"><option value="Cerveja"></datalist></div>
      <div class="campo"><label for="vQtd">Qtd</label><input id="vQtd" type="number" min="1" value="1" inputmode="numeric"></div>
      <div class="campo"><label for="vVal">Valor unitário (R$)</label><input id="vVal" inputmode="decimal" placeholder="6,00"></div>
      <div class="campo"><label for="vForma">Pagamento</label><select id="vForma">${FORMAS.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('')}</select></div>
      <div class="campo"><label for="vCli">Cliente (opcional)</label><input id="vCli"></div></div>
    <button class="btn-modal primario" onclick="CRMX.vendaRegistrar()"><i class="bi bi-check2-circle"></i> Registrar venda</button>
    <div style="margin-top:12px">${lista}</div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-upload"></i> Subir o fechamento do dia (Cashbarber)</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">No Cashbarber, abra a tela (agenda, comandas ou financeiro), selecione a tabela, copie e cole aqui. Também aceita arquivo .csv. A primeira linha precisa ser o cabeçalho (Cliente, Data, Valor, Forma de pagamento...). Antes de gravar você vê uma prévia.</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${[['financeiro', 'Financeiro (quem pagou, quanto)'], ['comanda', 'Comandas'], ['agenda', 'Agenda']].map(([k, t]) => `<button class="btn-topo imp-tipo ${IMP.tipo === k ? 'primario' : ''}" data-k="${k}" onclick="CRMX.impTipo('${k}')">${t}</button>`).join('')}</div>
    <p class="text-sm" id="impDica">${CRMX_DICA[IMP.tipo]}</p>
    <div class="campo"><label for="impTxt">Cole aqui a tabela</label><textarea id="impTxt" rows="7" placeholder="Cliente;Data;Valor;Forma de pagamento"></textarea></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><input type="file" id="impArq" accept=".csv,.txt,text/csv,text/plain" onchange="CRMX.impArquivo(this)" style="max-width:240px"><button class="btn-topo primario" onclick="CRMX.impPrevia()"><i class="bi bi-eye"></i> Ver prévia</button></div>
    <div id="impPrev" style="margin-top:10px"></div></div>`;
}
const CRMX_DICA = {
  financeiro: 'Cada linha vira um lançamento no financeiro (entrada, ou saída se a coluna Tipo disser saída). Colunas: Data, Cliente ou Descrição, Valor, Forma de pagamento. Linhas repetidas são ignoradas.',
  comanda: 'Cada linha marca o atendimento do cliente naquele dia como concluído e pago, e lança o valor no financeiro. Colunas: Cliente, Data, Valor, Forma de pagamento (Barbeiro ajuda a achar o atendimento certo).',
  agenda: 'Cada linha cria um agendamento. Colunas: Cliente, Data, Hora, Barbeiro, Serviço (Duração opcional). Se o horário já estiver ocupado, a linha é pulada e avisada.'
};


/* ═══ v52 · MENSAGENS PRONTAS (secretária, atendimento e confirmações) ═══ */
let MG = {};
const MG_PAD = {
  apresentacao: 'Olá! Tudo bem? Aqui é da {casa}.\n\nQueremos te apresentar {secretaria}, nossa nova secretária. A partir de agora ela cuida dos seus agendamentos, confirmações e planos, para você ser atendido com ainda mais atenção.\n\nVocê também pode marcar e cancelar seu horário sozinho, a qualquer hora, pelo nosso app:\n{link}\n\nQualquer dúvida é só responder aqui. Deus abençoe!',
  saudacao: 'Olá! Seja bem-vindo à {casa}.\n\nAqui é {secretaria}, secretária da barbearia. Para agilizar, você pode:\n\n- Marcar ou cancelar seu horário pelo app: {link}\n- Conhecer e assinar nossos planos\n- Ou me contar aqui o que você precisa, que eu respondo em seguida.\n\nNosso horário de atendimento: {horario}.\nDeus abençoe!',
  ausencia: 'Olá! Aqui é a {casa}.\n\nNo momento estamos fora do horário de atendimento, mas sua mensagem é importante. {secretaria} responde assim que voltarmos ({retorno}).\n\nSe quiser adiantar, marque seu horário agora pelo app, é rapidinho: {link}\n\nDeus abençoe!',
  acesso: 'Olá, {nome}! Tudo bem? Aqui é da {casa}.\n\nA gente agora tem um app de agendamento novinho, e o seu acesso já está pronto:\n\nLogin: o número do seu WhatsApp, {whatsapp}\nSenha provisória: {senha}\n\nEntre por aqui: {link}\n\nNo primeiro acesso o app pede para você criar a sua senha definitiva (é rapidinho).\n\nPor ele você marca e cancela seu horário sozinho, a qualquer hora, e acompanha o seu plano.\n\nPara garantir o horário, o agendamento tem um sinal por Pix. Quem é assinante não paga sinal.\n\nQualquer dúvida é só responder aqui. Deus abençoe!',
  rmk_geral: 'Oi, {nome}! Tudo bem? Aqui é da {casa}.\n\nQueria te apresentar o nosso plano de assinatura: você corta com valor fixo no mês, sem pagar a cada visita, e quem é assinante não paga sinal para agendar.\n\n{planos}\n\nVer os planos e assinar: {linkplanos}\n\nSe quiser, te explico como funciona por aqui. Deus abençoe!',
  rmk_volta: 'Oi, {nome}! Sentimos sua falta aqui na {casa}. Faz um tempinho que você não aparece.\n\nPara facilitar a sua volta, temos o plano de assinatura: valor fixo no mês e sem sinal para agendar.\n\n{planos}\n\nVer os planos e assinar: {linkplanos}\n\nSe preferir, é só responder que eu te ajudo. Deus abençoe!',
  rmk_horario: 'Oi, {nome}! Vi que você tem horário marcado aqui na {casa} {dia} às {hora}.\n\nAproveitando, queria te contar do plano de assinatura: valor fixo no mês e sem sinal para agendar.\n\n{planos}\n\nVer os planos e assinar: {linkplanos}\n\nDeus abençoe!',
  ok: 'Perfeito, {nome}! Seu horário está confirmado.\n\n- {servico}{com}\n- {dia} às {hora}\n\nTe esperamos na {casa}. Se precisar desmarcar, é só avisar com antecedência. Deus abençoe!',
  dia: 'Oi, {nome}! Tudo bem? Passando para lembrar do seu horário na {casa}:\n- {servico}{com}\n- {dia} às {hora}\n\nToque para confirmar (ou avisar que não vai): {link}',
  h2: 'Oi, {nome}! Seu horário na {casa} é hoje às {hora} ({servico}{com}). Já estamos te esperando!\n\nToque para confirmar: {link}',
  sinal: 'Oi, {nome}! Para garantir seu horário de {dia} às {hora}, falta o sinal de {sinal}, que é descontado no dia do atendimento.\n\nPague pelo Pix aqui: {linksinal}\n\nSe precisar desmarcar, avise com antecedência. Deus abençoe!',
  plano: 'Oi, {nome}! Aqui é da {casa}. Queria te contar uma coisa: quem é assinante não paga sinal e corta com valor fixo no mês.\n\n{planos}\n\nVer os planos e assinar: {linkplanos}\n\nSe quiser, te explico como funciona por aqui. Deus abençoe!'
};
const mgTxt = k => (MG && MG[k]) || MG_PAD[k];
const nomeBonito = n => String(n || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, a, b) => a + b.toUpperCase());
const mgPreencher = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const mgVars = () => ({ secretaria: (MG && MG.secretaria) || 'nossa secretária', horario: (MG && MG.horario) || '(informe o horário de atendimento)', retorno: (MG && MG.retorno) || 'no próximo horário de atendimento', link: linkApp(), casa: NEG });
const mgVarsAg = x => Object.assign(mgVars(), { nome: nomeBonito(primeiro(x.nome)), servico: x.servico_nome || 'atendimento', com: x.barbeiro ? ' com ' + nomeBonito(primeiro(x.barbeiro)) : '', dia: rotDia(x.inicio).toLowerCase(), hora: hhmm(x.inicio), link: `${linkApp()}?confirmar=${x.id}` });

function abaMensagens(){
  const area = (k, rot, dica, copia) => `<div class="section-box"><div class="box-tit">${rot}</div><small class="text-muted" style="display:block;margin-bottom:6px">${dica}</small>
    <textarea id="mg-${k}" rows="7" style="width:100%">${esc(mgTxt(k))}</textarea>
    ${copia ? `<div class="v15-plano-acoes" style="margin-top:6px"><button class="btn-topo primario" onclick="CRMX.mgCopiar('${k}')"><i class="bi bi-clipboard"></i> Copiar</button><button class="btn-topo" onclick="CRMX.mgZap('${k}')"><i class="bi bi-whatsapp"></i> Abrir no WhatsApp</button></div>` : ''}</div>`;
  return `<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Mensagens prontas da recepção. Preencha os dados da secretária abaixo e toque em <b>Copiar</b> para colar no WhatsApp (as respostas automáticas vão em <b>WhatsApp Business → Ferramentas → Mensagem de saudação / ausência</b>). Os campos entre chaves, como {nome} e {hora}, o sistema preenche sozinho nas abas <b>Confirmar</b> e <b>Confirmações</b>.</div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-person-badge"></i> Dados da secretária</div>
    <div class="campo-row"><div class="campo"><label for="mg-secretaria">Nome da secretária</label><input id="mg-secretaria" maxlength="60" value="${esc((MG && MG.secretaria) || '')}"></div>
    <div class="campo"><label for="mg-horario">Horário de atendimento</label><input id="mg-horario" maxlength="120" placeholder="Ex.: seg a sáb, das 8h às 19h" value="${esc((MG && MG.horario) || '')}"></div>
    <div class="campo"><label for="mg-retorno">Quando volta a responder</label><input id="mg-retorno" maxlength="120" placeholder="Ex.: amanhã a partir das 8h" value="${esc((MG && MG.retorno) || '')}"></div></div></div>
  ${area('apresentacao', '<i class="bi bi-megaphone"></i> Apresentação da nova secretária', 'Para mandar aos clientes avisando quem passa a atender.', true)}
  ${area('saudacao', '<i class="bi bi-chat-heart"></i> Resposta automática: boas-vindas', 'Mensagem de saudação do WhatsApp Business.', true)}
  ${area('ausencia', '<i class="bi bi-moon-stars"></i> Resposta automática: fora do horário', 'Mensagem de ausência do WhatsApp Business.', true)}
  ${area('ok', '<i class="bi bi-check2-circle"></i> Quando o cliente confirma o horário', 'Resposta para mandar depois que ele confirma. Aparece como botão nas abas Confirmar e Confirmações.', true)}
  ${area('acesso', '<i class="bi bi-key"></i> Envio do acesso ao app', 'Usada na aba Acessos. O sistema preenche nome, WhatsApp e senha provisória de cada cliente.', false)}
  ${area('rmk_geral', '<i class="bi bi-stars"></i> Remarketing de plano: geral', 'Usada na aba Remarketing de planos, para quem vem de vez em quando. {planos} vira a lista com os preços.', false)}
  ${area('rmk_volta', '<i class="bi bi-arrow-repeat"></i> Remarketing de plano: cliente que sumiu', 'Usada para quem está há mais de 45 dias sem vir.', false)}
  ${area('rmk_horario', '<i class="bi bi-calendar-check"></i> Remarketing de plano: tem horário marcado', 'Usada para quem já tem horário marcado. {dia} e {hora} vêm do horário.', false)}
  ${area('dia', 'Confirmação do dia anterior', 'Usada nos botões Mandar. O sistema preenche nome, serviço, dia, hora e link.', false)}
  ${area('h2', 'Confirmação 2h antes', 'Usada na aba Confirmações, para os horários de hoje.', false)}
  ${area('sinal', 'Cobrança do sinal', 'Para quem não tem plano.', false)}
  ${area('plano', 'Oferta de plano', 'Para quem não tem plano. {planos} vira a lista com os preços.', false)}
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-modal primario" onclick="CRMX.mgSalvar(this)"><i class="bi bi-check2"></i> Salvar tudo</button><button class="btn-modal secundario" onclick="CRMX.mgPadrao(this)">Voltar aos textos originais</button></div>`;
}


/* ═══ v53 · ACESSOS DOS CLIENTES (login + senha provisória) ═══ */
let ACE = { resumo: {}, itens: [] };
const foneBR = w => { const d = String(w || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d; };
const aceTexto = x => mgPreencher(mgTxt('acesso'), Object.assign(mgVars(), { nome: nomeBonito(primeiro(x.nome)), whatsapp: foneBR(x.whatsapp), senha: x.senha || '' }));
function abaAcessos(d, p){
  ACE = d; const r = d.resumo || {}, it = d.itens || [], st = p.s || 'todos', gr = p.g || 'urgencia', di = p.d || 'todos', lim = Number(p.lim) || (gr === 'urgencia' ? 200 : 60);
  const U = r.urgencia || {}, PRI = { 1: ['Atrasados que pagam manual', 'bi-exclamation-triangle-fill', '#b3261e', 'Mande primeiro: o plano venceu e eles pagam no Pix ou no balcão.'], 2: ['Pagam no CashPag', 'bi-arrow-left-right', '#b36b00', 'Mande o acesso e combine a troca para o app. Depois é preciso cancelar a cobrança no CashPag.'], 3: ['Com horário marcado', 'bi-calendar-check', 'var(--ouro)', 'Em ordem do horário mais próximo.'], 4: ['Outros assinantes', 'bi-patch-check', '#2e7d4a', 'Em dia, pagam manual.'], 5: ['Demais clientes', 'bi-people', '#888', 'Sem plano e sem horário. Mande uns 30 por dia.'] };
  const grupoSt = [['todos', 'Todos'], ['nao_enviado', 'Não enviados'], ['enviado', 'Enviados'], ['entrou', 'Já entraram']];
  const grupoGr = [['urgencia', 'Ordem de urgência'], ['todos', 'Todos'], ['cashpag', 'Pagam no CashPag'], ['horario', 'Com horário marcado'], ['assinantes', 'Assinantes'], ['vencidos', `Plano vencido${r.vencidos ? ' (' + r.vencidos + ')' : ''}`], ['a_vencer', `Vence em 7 dias${r.a_vencer ? ' (' + r.a_vencer + ')' : ''}`]];
  const grupoDia = [['todos', 'Qualquer dia'], ['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Próximos 7 dias']];
  const botoes = (campo, lista, atual) => lista.map(([k, t]) => `<button class="btn-topo ${k === atual ? 'primario' : ''}" onclick="CRMX.aceFiltro('${campo}','${k}')">${t}</button>`).join('');
  const filtrando = st !== 'todos' || (gr !== 'todos' && gr !== 'urgencia') || di !== 'todos' || (p.q || '');
  const chipSt = x => x.entrou_em ? '<span class="v15-chip" style="color:#2e7d4a"><i class="bi bi-check2-circle"></i> Já criou a senha</span>' : x.primeiro_acesso_em ? '<span class="v15-chip" style="color:#b36b00"><i class="bi bi-box-arrow-in-right"></i> Entrou, falta trocar a senha</span>' : x.enviada_em ? `<span class="v15-chip"><i class="bi bi-send-check"></i> Enviado ${dataBR(diaSP(x.enviada_em)).slice(0, 5)} às ${hhmm(x.enviada_em)}</span>` : '<span class="v15-chip" style="color:#b3261e"><i class="bi bi-circle"></i> Não enviado</span>';
  const horarioTxt = x => x.proximo_inicio ? `<small><i class="bi bi-calendar-check" style="color:var(--ouro)"></i> <b>${rotDia(x.proximo_inicio)}, ${dataBR(diaSP(x.proximo_inicio)).slice(0, 5)} às ${hhmm(x.proximo_inicio)}</b>${x.proximo_servico ? ' · ' + esc(x.proximo_servico) : ''}${x.proximo_barbeiro ? ' com ' + esc(primeiro(x.proximo_barbeiro)) : ''}</small>` : '';
  const linha = x => { MSGS['acesso:' + x.id] = { zap: x.whatsapp, texto: () => aceTexto(x) };
    return `<div class="v15-rank" id="crm-acesso-${x.id}"><div><strong>${esc(x.nome)}</strong> ${x.tem_plano ? `<span class="v15-chip"><i class="bi bi-patch-check"></i> ${x.plano ? esc(x.plano) : 'Assinante'}</span>` : ''}${x.plano_anterior === 'cashpag' ? ` <span class="v15-chip" style="color:#b36b00"><i class="bi bi-credit-card"></i> CashPag${x.cashpag_cancelado_em ? ' · cancelado' : ' · falta cancelar lá'}</span>` : x.tem_plano && x.cobranca !== 'permuta' && x.cobranca !== 'asaas' ? ' <span class="v15-chip">paga manual</span>' : ''}${x.venc ? (x.venc < new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10) ? ` <span class="v15-chip" style="color:#b3261e">venceu ${dataBR(x.venc).slice(0, 5)}</span>` : ` <span class="v15-chip">pago até ${dataBR(x.venc).slice(0, 5)}</span>`) : ''}
      <small>Login: ${esc(foneBR(x.whatsapp))}${x.senha ? ` · Senha provisória: <b style="font-family:monospace;letter-spacing:1px">${esc(x.senha)}</b>` : ''}</small>${horarioTxt(x)}<small>${chipSt(x)}</small></div>
      <div class="v15-plano-acoes">
        ${x.senha ? `<button class="btn-topo primario" onclick="CRMX.aceMandar('${x.id}')"><i class="bi bi-whatsapp"></i> ${x.enviada_em ? 'Mandar de novo' : 'Mandar acesso'}</button>` : ''}
        ${x.senha && !x.enviada_em ? `<button class="btn-topo" onclick="CRMX.aceMarcar('${x.id}',true)">Já mandei</button>` : ''}
        <button class="btn-topo" onclick="CRMX.aceNova('${x.id}')"><i class="bi bi-arrow-repeat"></i> Nova senha</button></div></div>`; };
  return `<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>O login do cliente é o <b>WhatsApp</b>. Aqui cada um recebe uma <b>senha provisória</b>: você manda pelo WhatsApp e, no primeiro acesso, o app pede para ele criar a senha definitiva (a provisória some daqui). Mande em ondas: primeiro quem tem horário marcado e os assinantes, depois os outros, uns 30 por dia. Só solte depois de ligar o Asaas e reabrir o link.</div></div>
  <div class="v14-kpis">${kpi('Acessos criados', r.gerados || 0, 'senha provisória gerada')}${kpi('Com horário marcado', r.com_horario || 0, `${r.horario_nao_enviado || 0} ainda sem acesso enviado`, (r.horario_nao_enviado || 0) ? 'destaque' : '')}${kpi('Não enviados', r.nao_enviados || 0, 'falta mandar o WhatsApp')}${kpi('Enviados', r.enviados || 0, 'aguardando entrar')}${kpi('Já criaram a senha', r.entraram || 0, 'prontos')}${kpi('Sem WhatsApp válido', r.sem_zap || 0, 'cadastre o número na ficha')}</div>
  ${(r.a_gerar || 0) > 0 ? `<div class="section-box" style="border-left:4px solid var(--ouro)"><div class="box-tit"><i class="bi bi-magic"></i> ${r.a_gerar} clientes ainda sem acesso</div>
    <p class="text-sm" style="margin-bottom:8px">O sistema cria a senha provisória de cada um (em lotes, leva alguns segundos). Quem já tem conta própria não é alterado.</p>
    <button class="btn-modal primario" id="aceGerar" onclick="CRMX.aceGerar(this)"><i class="bi bi-key"></i> Gerar acessos de ${r.a_gerar} clientes</button></div>` : ''}
  ${gr === 'urgencia' ? `<div class="section-box" style="border-left:4px solid #b3261e"><div class="box-tit"><i class="bi bi-sort-numeric-down"></i> Ordem de envio dos acessos</div>
    <p class="text-sm" style="margin-bottom:6px">Quem ainda não criou a senha, do mais urgente para o menos urgente. Ainda falta mandar o acesso para:</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${[1, 2, 3, 4, 5].map(k => `<span class="v15-chip" style="color:${PRI[k][2]}"><i class="bi ${PRI[k][1]}"></i> ${k}º ${PRI[k][0]}: <b>${U[k] || 0}</b></span>`).join('')}</div></div>` : ''}
  <div class="section-box">
    <div class="text-sm text-muted" style="margin-bottom:4px">Situação do envio</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${botoes('s', grupoSt, st)}</div>
    <div class="text-sm text-muted" style="margin-bottom:4px">Quem</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${botoes('g', grupoGr, gr)}</div>
    <div class="text-sm text-muted" style="margin-bottom:4px">Dia do horário marcado</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${botoes('d', grupoDia, di)}</div>
    <div style="display:flex;gap:6px;margin-bottom:8px"><input id="aceBusca" placeholder="Buscar por nome ou WhatsApp" value="${esc(p.q || '')}" style="flex:1" onkeydown="if(event.key==='Enter')CRMX.aceBuscar()"><button class="btn-topo" onclick="CRMX.aceBuscar()"><i class="bi bi-search"></i></button>${filtrando ? '<button class="btn-topo" onclick="CRMX.aceLimpar()"><i class="bi bi-x-circle"></i> Limpar</button>' : ''}</div>
    <div class="text-sm text-muted" style="margin-bottom:6px">${it.length}${it.length >= lim ? '+' : ''} cliente(s) ${filtrando ? 'com esses filtros' : 'na lista'}${di !== 'todos' || gr === 'horario' ? ' · em ordem de horário' : ''}</div>
    ${gr === 'urgencia' && !(p.q || '') ? [1, 2, 3, 4, 5].map(k => { const l = it.filter(x => x.prioridade === k); if (!l.length) return ''; const [t, ic, cor, dica] = PRI[k];
        return `<div style="margin:14px 0 6px;padding-top:8px;border-top:1px solid rgba(255,255,255,.12)"><b style="color:${cor}"><i class="bi ${ic}"></i> ${k}º · ${t}</b> <span class="text-sm text-muted">· ${U[k] || 0} sem acesso enviado</span><div class="text-sm text-muted">${dica}</div></div>${l.map(linha).join('')}`; }).join('') || vazio('Todo mundo já recebeu o acesso.')
      : it.map(linha).join('') || vazio((r.gerados || 0) ? 'Ninguém com esses filtros.' : 'Gere os acessos para começar.')}
    ${it.length >= lim ? `<button class="btn-topo" style="margin-top:8px" onclick="CRMX.aceMais()">Mostrar mais</button>` : ''}</div>`;
}


/* ═══ v58 · REMARKETING DE PLANOS + ROTEIROS DE CONTEÚDO ═══ */
let RMK = { resumo: {}, itens: [], planos: [] };
const rmkLinhaPlanos = pl => (pl || []).map(x => `- ${x.nome}: ${moeda(x.preco)} por mês`).join('\n') || '- Veja os planos no app';
function rmkVar(x, m){ if (m && m !== 'auto') return m; if (x.proximo_inicio) return 'rmk_horario'; if ((x.dias_sem_vir || 0) > 45 || x.ex_assinante) return 'rmk_volta'; return 'rmk_geral'; }
function rmkTexto(x, m){
  const k = rmkVar(x, m);
  const v = Object.assign(mgVars(), { nome: nomeBonito(primeiro(x.nome)), planos: rmkLinhaPlanos(RMK.planos), linkplanos: linkApp() + '?aba=planos', dia: x.proximo_inicio ? rotDia(x.proximo_inicio).toLowerCase() : '', hora: x.proximo_inicio ? hhmm(x.proximo_inicio) : '' });
  return mgPreencher(mgTxt(k), v);
}
function rmkRoteiros(pl){
  const a = (pl && pl[0]) || { nome: 'Plano de assinatura', preco: 0 }, b = (pl && pl[1]) || a, inf = (pl || []).find(x => /infantil/i.test(x.nome));
  const pa = a.preco ? moeda(a.preco) : 'o valor do plano', pb = b.preco ? moeda(b.preco) : 'o valor do plano';
  return [
    { t: 'Quanto você gasta cortando o cabelo no mês?', f: 'Reel ou story, 20 a 30 segundos', o: 'Fazer o cliente comparar o avulso com o plano',
      c: ['Cena 1 (tela): "Faz a conta comigo" | Fala: "Quantas vezes você corta por mês? Duas? Três?"', 'Cena 2 (tela): conta na calculadora ou no papel, valor do corte avulso x número de visitas', `Cena 3 (tela): "${a.nome}: ${pa} por mês" | Fala: "No plano o valor é fixo, não importa quantas vezes você vier dentro das regras dele."`, 'Cena 4 (tela): "Link na bio" | Fala: "Veja o plano no nosso app e assine."'],
      l: `Quanto você gasta por mês para manter o visual em dia? No ${a.nome} o valor é fixo. Veja os planos no link da bio.` },
    { t: 'Assinante não paga sinal', f: 'Story, 3 telas', o: 'Usar o sinal como motivo para assinar',
      c: ['Tela 1: "Agora agendar tem sinal por Pix" | Fala: "Para garantir o horário de quem agenda, agora existe um sinal."', 'Tela 2: "Quem é assinante não paga sinal" | Fala: "Assinante agenda direto, sem sinal."', 'Tela 3: botão de link para os planos | Fala: "Quer deixar de pagar sinal? Veja os planos no app."'],
      l: 'Assinante agenda sem sinal e com valor fixo no mês. Veja os planos no link da bio.' },
    { t: 'Como assinar em 1 minuto', f: 'Reel com gravação de tela do app, 30 segundos', o: 'Tirar o medo de que seja complicado',
      c: ['Cena 1 (tela): "Assinar é rápido" | Fala: "Vou te mostrar como assinar em menos de 1 minuto."', 'Cena 2 (gravação de tela): abrir o app, entrar com o WhatsApp e a senha', 'Cena 3 (gravação de tela): ir em Planos, escolher o plano e finalizar o pagamento', 'Cena 4 (tela): "Pronto, é só agendar" | Fala: "Depois é só marcar o horário quando quiser."'],
      l: 'Assinar o plano leva menos de 1 minuto pelo app. Link na bio.' },
    { t: 'Plano de corte e barba para quem não abre mão do visual', f: 'Post ou Reel, 15 a 20 segundos', o: 'Vender o plano mais completo',
      c: [`Cena 1 (tela): "${b.nome}" | Fala: "Para quem corta e faz a barba sempre."`, `Cena 2 (tela): "${pb} por mês" | Fala: "Valor fixo, e você mantém o visual em dia o mês todo."`, 'Cena 3 (tela): fotos do antes e depois, com autorização do cliente', 'Cena 4 (tela): "Assine pelo app"'],
      l: `${b.nome}: ${pb} por mês. Assine pelo app, link na bio.` },
    { t: 'Depoimento de assinante', f: 'Reel de 20 segundos com a fala do cliente', o: 'Prova social',
      c: ['Cena 1: o cliente se apresenta pelo primeiro nome (com autorização dele)', 'Cena 2: ele conta por que assinou e o que mudou na rotina', 'Cena 3 (tela): "Quer ser o próximo?" | Fala do Thiago: "Os planos estão no nosso app."'],
      l: 'Quem assina conta como ficou. Veja os planos no link da bio.' },
    { t: 'Caixinha de perguntas sobre o plano', f: 'Story com adesivo de perguntas', o: 'Responder dúvidas e quebrar objeções',
      c: ['Story 1: adesivo "Pergunte sobre o plano de assinatura"', 'Stories seguintes: responder cada pergunta em vídeo curto, de 10 a 15 segundos', 'Último story: "Ficou com dúvida? Chama no WhatsApp" com o link dos planos'],
      l: 'Mandaram suas dúvidas e a gente respondeu. Link dos planos na bio.' },
    { t: 'Avulso x plano', f: 'Carrossel de 4 slides ou Reel', o: 'Mostrar a diferença de forma simples',
      c: ['Slide 1: "Avulso ou plano? Veja a diferença"', 'Slide 2: avulso: você paga a cada visita e agenda com sinal', 'Slide 3: plano: valor fixo no mês e agenda sem sinal', 'Slide 4: "Escolha o seu" com o link dos planos'],
      l: 'Avulso ou plano? Escolha o que combina com a sua rotina. Link na bio.' },
    { t: inf ? 'Plano infantil: o cabelo do pequeno sempre em dia' : 'Cabelo do filho sempre em dia', f: 'Post ou story, 10 a 15 segundos', o: 'Atingir pais de crianças',
      c: ['Cena 1: foto ou vídeo de um corte infantil (com autorização dos pais)', `Cena 2 (tela): "${inf ? inf.nome + ': ' + (inf.preco ? moeda(inf.preco) + ' por mês' : '') : 'Plano para o seu pequeno'}"`, 'Cena 3 (tela): "Veja no app"'],
      l: 'Cabelo do seu filho sempre em dia, com valor fixo no mês. Link na bio.' },
    { t: 'Bastidor: o que o assinante tem de vantagem', f: 'Reel com o dono falando para a câmera, 30 segundos', o: 'Criar proximidade e explicar o plano com a voz do dono',
      c: ['Cena 1: Thiago na cadeira | Fala: "Vou te explicar rapidinho como funciona o nosso plano."', 'Cena 2: ele lista 3 vantagens reais do plano (valor fixo, sem sinal, agendar pelo app)', 'Cena 3: "Se ficou alguma dúvida, me chama." com o link dos planos'],
      l: 'O Thiago explica como funciona o plano de assinatura. Veja no link da bio.' }
  ];
}
function rmkTextoRoteiro(r){ return `${r.t}\nFormato: ${r.f}\nObjetivo: ${r.o}\n\n${r.c.join('\n')}\n\nLegenda:\n${r.l}`; }

function abaRemarketing(d, p){
  RMK = d; const r = d.resumo || {}, it = d.itens || [], v = p.v || 'clientes', g = p.g || 'todos', u = p.u || 'todos', hz = p.hz || 'todos', o = p.o || 'todos', m = p.m || 'auto', lim = Number(p.lim) || 60;
  const sub = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"><button class="btn-topo ${v === 'clientes' ? 'primario' : ''}" onclick="CRMX.rmkVer('clientes')"><i class="bi bi-people"></i> Clientes para ofertar</button><button class="btn-topo ${v === 'roteiros' ? 'primario' : ''}" onclick="CRMX.rmkVer('roteiros')"><i class="bi bi-camera-reels"></i> Roteiros de conteúdo</button></div>`;
  if (v === 'roteiros'){
    RMK_ROT = rmkRoteiros(d.planos);
    return `${sub}<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Roteiros prontos para gravar e despertar o interesse pelo plano. Os nomes e valores dos planos vêm do que está cadastrado no sistema. Toque em <b>Copiar roteiro</b> e cole onde for organizar (notas, WhatsApp ou o seu calendário de conteúdo). Cuidado: só fale em vantagem que o plano realmente tem.</div></div>
    ${RMK_ROT.map((x, i) => `<div class="section-box"><div class="box-tit">${i + 1}. ${esc(x.t)}</div><small class="text-muted" style="display:block;margin-bottom:6px">${esc(x.f)} · Objetivo: ${esc(x.o)}</small>
      <ol style="margin:0 0 8px 18px;font-size:.84rem;line-height:1.5">${x.c.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      <div class="text-sm" style="margin-bottom:8px"><b>Legenda:</b> ${esc(x.l)}</div>
      <button class="btn-topo primario" onclick="CRMX.rmkCopiarRot(${i})"><i class="bi bi-clipboard"></i> Copiar roteiro</button></div>`).join('')}`;
  }
  const lista = (campo, itens, atual) => `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${itens.map(([k, t]) => `<button class="btn-topo ${k === atual ? 'primario' : ''}" onclick="CRMX.rmkFiltro('${campo}','${k}')">${t}</button>`).join('')}</div>`;
  const filtrando = g !== 'todos' || u !== 'todos' || hz !== 'todos' || o !== 'todos' || (p.q || '');
  const dm = x => { const d0 = dataBR(diaSP(x)); return d0.slice(0, 5); };
  const linha = x => { MSGS['rmk:' + x.id] = { zap: x.whatsapp, texto: () => rmkTexto(x, CRMX._rm.m) };
    const vis = x.ultima_visita ? `Última visita: ${dataBR(x.ultima_visita).slice(0, 5)} (há ${x.dias_sem_vir} dia${x.dias_sem_vir === 1 ? '' : 's'})` : 'Sem visita registrada';
    const hor = x.proximo_inicio ? `<small><i class="bi bi-calendar-check" style="color:var(--ouro)"></i> <b>Horário: ${rotDia(x.proximo_inicio)}, ${dm(x.proximo_inicio)} às ${hhmm(x.proximo_inicio)}</b></small>` : '';
    const of = x.ofertas ? `<span class="v15-chip"><i class="bi bi-send-check"></i> Oferta enviada ${x.ofertas}x, última em ${dm(x.ultima_oferta)}</span>` : '<span class="v15-chip" style="color:#b3261e"><i class="bi bi-circle"></i> Nunca ofertado</span>';
    return `<div class="v15-rank" id="crm-rmk-${x.id}"><div><strong>${esc(x.nome)}</strong> ${x.ex_assinante ? '<span class="v15-chip"><i class="bi bi-arrow-counterclockwise"></i> Ex-assinante</span>' : ''}
      <small>${esc(foneBR(x.whatsapp))} · ${vis}${x.visitas ? ` · ${x.visitas} visita(s) no sistema` : ''}</small>${hor}<small>${of}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="CRMX.rmkMandar('${x.id}')"><i class="bi bi-whatsapp"></i> ${x.ofertas ? 'Oferecer de novo' : 'Oferecer plano'}</button>
        ${x.ofertas ? `<button class="btn-topo" onclick="CRMX.rmkMarcar('${x.id}',false)">Desfazer</button>` : `<button class="btn-topo" onclick="CRMX.rmkMarcar('${x.id}',true)">Já ofereci</button>`}</div></div>`; };
  return `${sub}<div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Clientes que ainda <b>não têm plano ativo</b> e têm WhatsApp. Escolha quem vai receber, toque em <b>Oferecer plano</b> e o WhatsApp abre com a mensagem pronta (o sistema marca que você ofereceu). Os textos podem ser editados em <b>Mensagens prontas</b>. Mande aos poucos, uns 30 por dia, para o WhatsApp não bloquear.</div></div>
  <div class="v14-kpis">${kpi('Sem plano', r.sem_plano || 0, 'com WhatsApp')}${kpi('Nunca ofertados', r.nunca_ofertados || 0, 'ainda sem oferta', (r.nunca_ofertados || 0) ? 'destaque' : '')}${kpi('Já ofertados', r.ofertados || 0, 'receberam a oferta')}${kpi('Com horário marcado', r.com_horario || 0, 'bom momento para ofertar')}${kpi('Vieram em 30 dias', r.vieram_30d || 0, 'clientes ativos')}${kpi('Ex-assinantes', r.ex_assinantes || 0, 'já tiveram plano')}</div>
  <div class="section-box">
    <div class="text-sm text-muted" style="margin-bottom:4px">Quem</div>${lista('g', [['todos', 'Todos sem plano'], ['nunca', 'Nunca tiveram plano'], ['ex', 'Ex-assinantes'], ['recorrentes', 'Vieram 2 vezes ou mais']], g)}
    <div class="text-sm text-muted" style="margin-bottom:4px">Última visita</div>${lista('u', [['todos', 'Qualquer'], ['30', 'Até 30 dias'], ['60', '31 a 60 dias'], ['mais60', 'Mais de 60 dias'], ['sem', 'Sem visita registrada']], u)}
    <div class="text-sm text-muted" style="margin-bottom:4px">Horário marcado</div>${lista('hz', [['todos', 'Todos'], ['sim', 'Com horário marcado']], hz)}
    <div class="text-sm text-muted" style="margin-bottom:4px">Oferta</div>${lista('o', [['todos', 'Todos'], ['nunca', 'Nunca ofertados'], ['ja', 'Já ofertados']], o)}
    <div class="text-sm text-muted" style="margin-bottom:4px">Mensagem a enviar</div>${lista('m', [['auto', 'Automática (pelo perfil do cliente)'], ['rmk_geral', 'Geral'], ['rmk_volta', 'Cliente que sumiu'], ['rmk_horario', 'Com horário marcado']], m)}
    <div style="display:flex;gap:6px;margin-bottom:8px"><input id="rmkBusca" placeholder="Buscar por nome ou WhatsApp" value="${esc(p.q || '')}" style="flex:1" onkeydown="if(event.key==='Enter')CRMX.rmkBuscar()"><button class="btn-topo" onclick="CRMX.rmkBuscar()"><i class="bi bi-search"></i></button>${filtrando ? '<button class="btn-topo" onclick="CRMX.rmkLimpar()"><i class="bi bi-x-circle"></i> Limpar</button>' : ''}</div>
    <div class="text-sm text-muted" style="margin-bottom:6px">${it.length}${it.length >= lim ? '+' : ''} cliente(s) ${filtrando ? 'com esses filtros' : 'na lista'}</div>
    ${it.map(linha).join('') || vazio('Ninguém com esses filtros.')}
    ${it.length >= lim ? `<button class="btn-topo" style="margin-top:8px" onclick="CRMX.rmkMais()">Mostrar mais</button>` : ''}</div>`;
}
let RMK_ROT = [];

window.CRMX = {
  /* v47 · caixa e fechamento */
  async vendaRegistrar(){
    const vv = val('vVal').replace(/[^\d,.]/g, ''); const n = parseFloat(vv.includes(',') ? vv.replace(/\./g, '').replace(',', '.') : vv);
    const r = await chamar('caixa_venda_registrar', { p_item: val('vItem'), p_qtd: parseInt(val('vQtd')) || 1, p_valor: isNaN(n) ? null : n, p_forma: val('vForma'), p_cliente: val('vCli') || null, p_barbeiro: null }, 'Venda registrada.');
    if (r) ir('caixa');
  },
  async vendaAnular(id){ if (!confirm('Anular esta venda? O valor sai do financeiro.')) return; if (await chamar('caixa_venda_anular', { p_id: id }, 'Venda anulada.')) ir('caixa'); },
  impTipo(k){ IMP.tipo = k; IMP.linhas = []; document.querySelectorAll('.imp-tipo').forEach(b => b.classList.toggle('primario', b.dataset.k === k)); const d = document.getElementById('impDica'); if (d) d.textContent = CRMX_DICA[k]; const pv = document.getElementById('impPrev'); if (pv) pv.innerHTML = ''; },
  impArquivo(inp){ const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { document.getElementById('impTxt').value = String(r.result || ''); CRMX.impPrevia(); }; r.readAsText(f, 'utf-8'); },
  impPrevia(){
    const L = impLer(val('impTxt')); IMP.linhas = L; const box = document.getElementById('impPrev');
    if (!L.length) { box.innerHTML = '<p class="text-sm" style="color:#c0392b">Não consegui ler. Confira se a primeira linha é o cabeçalho e se tem pelo menos uma linha de dados.</p>'; return; }
    const cols = ['data', 'hora', 'cliente', 'servico', 'barbeiro', 'descricao', 'valor', 'forma', 'tipo'].filter(c => L.some(l => l[c]));
    const tot = L.reduce((a, l) => a + (parseFloat(String(l.valor || '0').replace(',', '.')) || 0), 0);
    box.innerHTML = `<p class="text-sm"><b>${L.length}</b> linhas lidas${IMP.tipo !== 'agenda' ? ` · soma ${brl(tot)}` : ''}. Confira e confirme:</p>
      <div style="max-height:260px;overflow:auto"><table class="tabela"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${L.slice(0, 60).map(l => `<tr>${cols.map(c => `<td>${esc(l[c] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${L.length > 60 ? '<small class="text-muted">Mostrando as 60 primeiras; todas serão importadas.</small>' : ''}
      <button class="btn-modal primario" style="margin-top:8px" onclick="CRMX.impGravar()"><i class="bi bi-check2-circle"></i> Importar ${L.length} linhas</button>`;
  },
  async impGravar(){
    if (!IMP.linhas.length) return;
    const r = await chamar('fechamento_importar', { p_tipo: IMP.tipo, p_linhas: IMP.linhas }); if (!r) return;
    document.getElementById('impPrev').innerHTML = `<div class="section-box"><b>Pronto.</b> Importadas: ${r.ok} · já existiam: ${r.repetidos} · não importadas: ${r.nao_importados}${r.sem_agendamento ? ` · sem agendamento no sistema: ${r.sem_agendamento}` : ''}${(r.avisos || []).length ? `<ul style="margin-top:6px">${r.avisos.slice(0, 30).map(a => `<li class="text-sm">${esc(a)}</li>`).join('')}</ul>` : ''}</div>`;
    IMP.linhas = [];
  },

  /* v43 · story de vagas */
  storyDia(k){ ST.dia = k; ir('story'); },
  storyThiago(v){ ST.thiago = !!v; },
  async storyGerar(){
    const area = document.getElementById('stArea'); if (!area) return;
    area.innerHTML = '<p class="text-sm text-muted">Lendo a agenda…</p>';
    let lista; try { lista = await rpc('ia_horarios_livres', { p_dias: 8 }); } catch (e) { DB.toast(String(e.message || e), 'erro'); return; }
    const logo = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'img/logo-branca.png'; });
    const alvo = stDiaAlvo(); ST.dados = {};
    area.innerHTML = ST_PER.map(([k, t]) => `<div class="section-box" style="text-align:center"><div class="box-tit">${t}</div><canvas id="stCv-${k}" style="width:100%;max-width:300px;border-radius:10px;background:#000"></canvas>
      <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap"><button class="btn-topo primario" onclick="CRMX.storyBaixar('${k}')"><i class="bi bi-download"></i> Baixar</button><button class="btn-topo" onclick="CRMX.storyEnviar('${k}')"><i class="bi bi-share"></i> Compartilhar</button></div></div>`).join('');
    ST_PER.forEach(per => { const jan = stJanelas(lista, alvo, per[2], per[3]); ST.dados[per[0]] = { alvo, per }; stDesenhar(document.getElementById('stCv-' + per[0]), per, alvo, jan, logo); });
  },
  storyBaixar(k){
    const cv = document.getElementById('stCv-' + k), d = ST.dados[k]; if (!cv || !d) return;
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'vagas-' + String(d.alvo.getDate()).padStart(2, '0') + String(d.alvo.getMonth() + 1).padStart(2, '0') + '-' + k + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
  },
  storyEnviar(k){
    const cv = document.getElementById('stCv-' + k); if (!cv) return;
    cv.toBlob(async b => {
      const f = new File([b], 'vagas-' + k + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: 'Vagas · ' + String(NEG) + '' }); } catch (_) {} }
      else { DB.toast('Este aparelho não compartilha direto. Use o botão Baixar.', 'aviso'); }
    }, 'image/png');
  },
  /* v43 · link de agendamento e baixa de pagamento */
  async linkAlternar(ativo){
    if (!confirm(ativo ? 'Reabrir o agendamento online? Os clientes poderão marcar horário pelo link.' : 'Fechar o agendamento online? O link passa a mostrar aviso de pausa.')) return;
    const r = await chamar('crm_link_agendamento', { p_ativo: !!ativo }, ativo ? 'Agendamento online aberto.' : 'Agendamento online fechado.');
    if (r) { LINK = r; navegar('crm', { aba: (CRMX._aba || 'hoje'), filtro: CRMX._migFiltro }); }
  },
  pagou(id){
    const x = (MIG.itens || []).find(i => i.id === id); if (!x) return;
    janela('<i class="bi bi-cash-coin"></i> Registrar pagamento', `
      <p class="text-sm" style="margin-bottom:10px"><b>${esc(x.nome)}</b> · ${esc(String(x.plano || 'Plano').replace(/^plano\s+/i, ''))}<br>Vence em ${dataBR(x.venc)}. Ao confirmar, a mensalidade entra no financeiro e o próximo vencimento avança 1 mês.</p>
      <div class="campo"><label for="pgForma">Como pagou?</label><select id="pgForma"><option value="pix">Pix</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="dinheiro">Dinheiro (precisa de caixa aberto)</option><option value="asaas">Asaas · pagou pelo app (cartão/Pix do Asaas)</option><option value="cashpag">CashPag · cartão no CashBarber</option></select></div>
      <button class="btn-modal primario" onclick="CRMX.pagouOk('${id}')"><i class="bi bi-check2"></i> Confirmar pagamento</button>`);
  },
  async pagouOk(id){
    const r = await chamar('clube_receber', { p_assinatura: id, p_forma: val('pgForma') }, 'Pagamento registrado.');
    if (!r) return; fechar(); ir('migracao', { filtro: CRMX._migFiltro });
  },
  /* v41 · migração dos planos */
  _migFiltro: 'saida',
  async migGerar(id, temCliente){
    let cpf = '';
    if (!temCliente) { cpf = (prompt('CPF do cliente (o Asaas pede para criar a cobrança):') || '').replace(/\D/g, ''); if (!cpf) return; }
    const r = await funcao('asaas', { acao: 'assinar', assinatura_id: id, cpf, forma: 'CREDIT_CARD' });
    if (r && (r.link || r.ok)) { DB.toast(r.primeira ? `Link criado · primeira cobrança em ${dataBR(r.primeira)}` : 'Link criado', 'sucesso'); ir('migracao', { filtro: CRMX._migFiltro }); }
  },
  async migHookVer(){
    const el = document.getElementById('migHookTxt'); if (!el) return;
    let r = null; try { r = await funcao('asaas', { acao: 'webhook_ver' }); } catch (_) {}
    const w = r && (r.webhooks || []).find(x => x.url_certa);
    if (!r) { el.innerHTML = 'Não consegui conferir agora.'; return; }
    if (!w) { el.innerHTML = '<span style="color:var(--vermelho)"><b>O aviso automático não está cadastrado no Asaas.</b></span> Toque em “Arrumar o aviso automático”.'; return; }
    const ok = w.ativo && !w.interrompido;
    el.innerHTML = ok ? `<span style="color:#2e7d4a"><b>Ligado.</b></span> Quando o cliente paga no Asaas, o sistema dá baixa sozinho. ${w.penalizados ? `(${w.penalizados} aviso(s) com erro na fila: o Asaas tenta de novo.)` : ''}<br><small class="text-muted">Se algum pagamento não aparecer, use “Buscar pagamentos no Asaas”.</small>`
      : `<span style="color:var(--vermelho)"><b>${w.interrompido ? 'Fila interrompida' : 'Desligado'} no Asaas.</b></span> Toque em “Arrumar o aviso automático”.`;
  },
  async migHookArrumar(btn){
    const r = await funcao('asaas', { acao: 'webhook_arrumar' }, btn);
    if (r && r.ok) { DB.toast('Aviso automático ligado e com a senha certa.', 'sucesso'); CRMX.migHookVer(); }
    if (btn) btn.disabled = false;
  },
  async migConciliar(btn){
    const r = await funcao('asaas', { acao: 'conciliar' }, btn);
    if (r && r.ok) { DB.toast(r.novos ? `${r.novos} pagamento(s) novo(s) lançado(s): ${r.nomes.join(', ')}` : `Tudo em dia: ${r.conferidas} cobrança(s) conferida(s), nada novo.`, 'sucesso', 6000); ir('migracao', { filtro: CRMX._migFiltro }); }
    if (btn) btn.disabled = false;
  },
  migFiltro(k){ CRMX._migFiltro = k; ir('migracao', { filtro: k }); },
  async migMarcar(id, campo, feito){
    if (!(await chamar('crm_migracao_marcar', { p_uso: id, p_campo: campo, p_feito: feito }))) return;
    ir('migracao', { filtro: CRMX._migFiltro });
  },
  async migForma(id, forma){
    if (!(await chamar('crm_migracao_forma', { p_uso: id, p_forma: forma || null }, 'Forma salva.'))) return;
    const x = (MIG.itens || []).find(i => i.id === id); if (x) x.forma = forma || null;
  },
  async saidaZap(id){
    const m = MSGS['saida:' + id]; if (!m || !m.zap) return;
    window.open(DB.linkWa(m.texto(), m.zap), '_blank', 'noopener');
    const x = (MIG.itens || []).find(i => i.id === id);
    if (x && x.senha && !x.entrou) rpc('crm_acesso_enviado', { p_cliente: x.cliente_id, p_feito: true }).catch(() => {});
    await CRMX.migMarcar(id, 'enviado', true);
  },
  async migZap(id){
    const m = MSGS['mig:' + id]; if (!m || !m.zap) return;
    window.open(DB.linkWa(m.texto(), m.zap), '_blank', 'noopener');
    await CRMX.migMarcar(id, 'enviado', true);
  },
  /* v39 · fazer hoje */
  _todos: false,
  todos(v){ CRMX._todos = !!v; ir('novos'); },
  salvarMsg(v){ try { localStorage.setItem('crm_msg_convite', v); } catch (_) {} },
  msgPadrao(){ try { localStorage.removeItem('crm_msg_convite'); } catch (_) {} ir('convite'); },
  buscarConvite(){ ir('convite', { q: val('crmBusca').trim() }); },
  async marcar(tipo, id, feito){
    const m = MSGS[tipo + ':' + id] || {};
    const r = await chamar('crm_acao', { p_tipo: tipo, p_agendamento: tipo === 'convite' ? null : id, p_cliente: tipo === 'convite' ? id : null, p_feito: feito });
    if (!r) return false;
    const el = document.getElementById('crm-' + tipo + '-' + id); if (!el) return true;
    el.style.opacity = feito ? '.72' : '';
    el.querySelector('.crm-ct-w').innerHTML = feito ? feitoChip(new Date().toISOString(), tipo === 'novo_agend' ? 'Visto' : 'Contatado') : '';
    const bt = el.querySelector('.crm-bt'); if (bt) bt.textContent = feito ? 'Chamar de novo' : ({ confirmar: 'Confirmar', novo_agend: 'Dar boas-vindas', convite: 'Convidar' })[tipo];
    el.querySelector('[data-ac=fazer]').style.display = feito ? 'none' : '';
    el.querySelector('[data-ac=desfazer]').style.display = feito ? '' : 'none';
    return true;
  },
  async contato(tipo, id){
    const m = MSGS[tipo + ':' + id]; if (!m || !m.zap) return;
    window.open(DB.linkWa(m.texto(), m.zap), '_blank', 'noopener');
    await CRMX.marcar(tipo, id, true);
  },
  /* v58 · remarketing de planos */
  _rm: { v: 'clientes', g: 'todos', u: 'todos', hz: 'todos', o: 'todos', m: 'auto', q: '', lim: 60 },
  rmkIr(){ const a = CRMX._rm; ir('remarketing', { v: a.v, g: a.g, u: a.u, hz: a.hz, o: a.o, m: a.m, q: a.q, lim: a.lim }); },
  rmkVer(v){ CRMX._rm.v = v; CRMX.rmkIr(); },
  rmkFiltro(campo, valor){ CRMX._rm[campo] = valor; if (campo !== 'm') CRMX._rm.lim = 60; CRMX.rmkIr(); },
  rmkBuscar(){ CRMX._rm.q = val('rmkBusca').trim(); CRMX._rm.lim = 60; CRMX.rmkIr(); },
  rmkMais(){ CRMX._rm.lim += 100; CRMX.rmkIr(); },
  rmkLimpar(){ const v = CRMX._rm.v, m = CRMX._rm.m; CRMX._rm = { v, g: 'todos', u: 'todos', hz: 'todos', o: 'todos', m, q: '', lim: 60 }; CRMX.rmkIr(); },
  async rmkMandar(id){
    const m = MSGS['rmk:' + id]; if (!m || !m.zap) return;
    window.open(DB.linkWa(m.texto(), m.zap), '_blank', 'noopener');
    if (await chamar('crm_remarketing_marcar', { p_cliente: id, p_feito: true })) CRMX.rmkIr();
  },
  async rmkMarcar(id, feito){ if (await chamar('crm_remarketing_marcar', { p_cliente: id, p_feito: feito })) CRMX.rmkIr(); },
  async rmkCopiarRot(i){ try { await navigator.clipboard.writeText(rmkTextoRoteiro(RMK_ROT[i])); DB.toast('Roteiro copiado.', 'sucesso'); } catch (_) { DB.toast('Não consegui copiar. Selecione o texto e copie.', 'aviso'); } },
  /* v53 · acessos */
  _ace: { s: 'todos', g: 'urgencia', d: 'todos', q: '', lim: 200 },
  aceIr(){ const a = CRMX._ace; ir('acessos', { s: a.s, g: a.g, d: a.d, q: a.q, lim: a.lim }); },
  aceFiltro(campo, v){ CRMX._ace[campo] = v; if (campo === 'g' && v !== 'horario' && v !== 'todos') CRMX._ace.d = 'todos'; CRMX._ace.lim = (CRMX._ace.g || 'urgencia') === 'urgencia' ? 200 : 60; CRMX.aceIr(); },
  aceLimpar(){ CRMX._ace = { s: 'todos', g: 'urgencia', d: 'todos', q: '', lim: 200 }; CRMX.aceIr(); },
  aceBuscar(){ CRMX._ace.q = val('aceBusca').trim(); CRMX._ace.lim = 60; CRMX.aceIr(); },
  aceMais(){ CRMX._ace.lim += 100; CRMX.aceIr(); },
  async aceGerar(btn){
    btn.disabled = true; let total = 0, faltam = 1;
    while (faltam > 0) {
      btn.innerHTML = `<i class="bi bi-hourglass-split"></i> Gerando… ${total}`;
      const r = await chamar('crm_acessos_gerar', { p_lote: 80 }); if (!r) { btn.disabled = false; return; }
      total += r.criados || 0; faltam = r.faltam || 0; if (!(r.criados > 0)) break;
    }
    DB.toast(`${total} acessos criados.`, 'sucesso'); CRMX.aceIr();
  },
  async aceMandar(id){
    const m = MSGS['acesso:' + id]; if (!m || !m.zap) return;
    window.open(DB.linkWa(m.texto(), m.zap), '_blank', 'noopener');
    if (await chamar('crm_acesso_enviado', { p_cliente: id, p_feito: true })) CRMX.aceIr();
  },
  async aceMarcar(id, feito){ if (await chamar('crm_acesso_enviado', { p_cliente: id, p_feito: feito })) CRMX.aceIr(); },
  async aceNova(id){ if (!confirm('Gerar uma nova senha provisória para este cliente? A anterior deixa de valer.')) return; if (await chamar('crm_acesso_novo', { p_cliente: id }, 'Nova senha gerada.')) CRMX.aceIr(); },
  async confirmouMsg(id){
    const m = MSGS['confirmar:' + id]; if (m && m.ok && m.zap) window.open(DB.linkWa(m.ok(), m.zap), '_blank', 'noopener');
    await CRMX.confirmou(id);
  },
  mgLer(){ const o = {}; ['secretaria','horario','retorno','apresentacao','saudacao','ausencia','acesso','rmk_geral','rmk_volta','rmk_horario','ok','dia','h2','sinal','plano'].forEach(k => { const v = val('mg-' + k).trim(); o[k] = (MG_PAD[k] !== undefined && v === MG_PAD[k]) ? '' : v; }); return o; },
  mgTexto(k){ const o = CRMX.mgLer(); const v = Object.assign(mgVars(), { secretaria: o.secretaria || 'nossa secretária', horario: o.horario || '(informe o horário de atendimento)', retorno: o.retorno || 'no próximo horário de atendimento' }); return mgPreencher(val('mg-' + k), v); },
  async mgCopiar(k){ try { await navigator.clipboard.writeText(CRMX.mgTexto(k)); DB.toast('Mensagem copiada.', 'sucesso'); } catch (_) { DB.toast('Não consegui copiar. Selecione o texto e copie.', 'aviso'); } },
  mgZap(k){ window.open('https://wa.me/?text=' + encodeURIComponent(CRMX.mgTexto(k)), '_blank', 'noopener'); },
  async mgSalvar(btn){ if (btn) btn.disabled = true; if (await chamar('crm_msgs_salvar', { p: CRMX.mgLer() }, 'Mensagens salvas.')) ir('mensagens'); else if (btn) btn.disabled = false; },
  async mgPadrao(btn){ if (await chamar('crm_msgs_salvar', { p: {} }, 'Voltou aos textos originais.')) ir('mensagens'); },
  async confirmou(id){
    if (!(await chamar('crm_confirmar_manual', { p_id: id }, 'Confirmado.'))) return;
    const el = document.getElementById('crm-confirmar-' + id); if (el) el.remove();
  },

  async entrar(definida){
    const a = val('cSenha').trim();
    if (!definida && a !== val('cSenha2').trim()) { DB.toast('As senhas não são iguais.', 'aviso'); return; }
    const r = await chamar(definida ? 'crm_senha_conferir' : 'crm_senha_definir', definida ? { p_senha: a } : { p_senha: a, p_atual: null });
    if (r) { ATE = Date.now() + 15 * 60e3; ir('hoje'); }
  },
  trancar(){ ATE = 0; ir('hoje'); },
  buscar(){ ir('contatos', { q: val('crmBusca').trim(), et: val('crmEtq') }); },
  async feita(id){ if (await chamar('crm_tarefa_feita', { p_id: id, p_feito: true }, 'Tarefa feita.')) ir('hoje'); },

  /* funil */
  novoLead(){
    janela('<i class="bi bi-person-plus"></i> Novo contato',`
      <div class="campo"><label for="lNome">Nome</label><input id="lNome" maxlength="80"></div>
      <div class="campo"><label for="lZap">WhatsApp (com DDD)</label><input id="lZap" inputmode="tel" placeholder="16 99999-9999"></div>
      <div class="campo"><label for="lInt">Interesse</label><input id="lInt" maxlength="120" placeholder="Ex.: plano, noivo, prótese capilar"></div>
      <div class="campo"><label for="lVal">Valor estimado (opcional)</label><input id="lVal" inputmode="decimal" placeholder="0,00"></div>
      <div class="campo"><label for="lOri">Como chegou</label><select id="lOri"><option>WhatsApp</option><option>Instagram</option><option>Indicação</option><option>Passou na porta</option><option>Outro</option></select></div>
      <button class="btn-modal primario" onclick="CRMX.salvarLead()"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarLead(){
    const nome = val('lNome').trim(); if (!nome) { DB.toast('Informe o nome.', 'aviso'); return; }
    const v = parseFloat(val('lVal').replace(/\./g, '').replace(',', '.')) || null;
    if (await chamar('crm_lead_salvar', { p_id: null, p_nome: nome, p_whatsapp: val('lZap').trim() || null, p_interesse: val('lInt').trim() || null, p_valor: v, p_origem: val('lOri') }, 'Contato salvo.')) { fechar(); ir('funil'); }
  },
  async mover(id, etapa){
    if (!etapa) return;
    let motivo = null;
    if (etapa === 'perdido') { motivo = prompt('Por que perdeu? (opcional)') || null; }
    if (await chamar('crm_lead_mover', { p_id: id, p_etapa: etapa, p_motivo: motivo })) ir('funil');
  },

  /* etiquetas */
  etqForm(id){
    const e = ETQ.find(x => x.id === id) || { nome: '', cor: 'ouro' };
    janela('<i class="bi bi-tag"></i> ' + (id ? 'Editar etiqueta' : 'Nova etiqueta'),`
      <div class="campo"><label for="eNome">Nome</label><input id="eNome" maxlength="30" value="${esc(e.nome)}"></div>
      <div class="campo"><label>Cor</label><div style="display:flex;gap:8px;flex-wrap:wrap">${Object.keys(CORES).map(c =>`<label style="cursor:pointer"><input type="radio" name="eCor" value="${c}"${c === e.cor ? ' checked' : ''} style="display:none"><span class="v15-chip" style="background:${CORES[c]};color:#fff;padding:6px 12px">${c}</span></label>`).join('')}</div></div>
      <button class="btn-modal primario" onclick="CRMX.etqSalvar('${id || ''}')"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async etqSalvar(id){
    const nome = val('eNome').trim(); if (!nome) { DB.toast('Informe o nome.', 'aviso'); return; }
    const cor = (document.querySelector('input[name=eCor]:checked') || {}).value || 'cinza';
    if (await chamar('crm_etiqueta_salvar', { p_id: id || null, p_nome: nome, p_cor: cor }, 'Etiqueta salva.')) { fechar(); ir('etiquetas'); }
  },
  async etqApagar(id){
    if (!confirm('Apagar esta etiqueta? Ela sai de todos os clientes.')) return;
    if (await chamar('crm_etiqueta_apagar', { p_id: id }, 'Etiqueta apagada.')) ir('etiquetas');
  },

  /* ficha */
  async ficha(cid, lid){
    let f;
    try { f = await rpc('crm_ficha', { p_cliente: cid, p_lead: lid }); } catch (e) { DB.toast(String(e.message || e), 'erro'); return; }
    if (!f || f.erro) { DB.toast((f && f.erro) || 'Não encontrei.', 'aviso'); return; }
    CRMX._f = { cid, lid };
    const cli = f.tipo === 'cliente';
    const info = cli ?`
      <div class="v14-kpis">${kpi('Última visita', f.ultima ? dataBR(f.ultima) : '—')}${kpi('Próximo horário', f.proximo ? dataBR(f.proximo) : '—')}${kpi('Visitas', f.visitas || 0)}${kpi('Gasto (12 meses)', moeda(f.gasto || 0))}</div>
      ${f.plano ?`<p class="text-sm" style="margin:8px 0">${chip('Plano: ' + esc(f.plano.nome) + ' · vence ' + dataBR(f.plano.vence), 'ouro')}</p>${f.plano.regra ? `<div class="section-box" style="margin:6px 0"><b><i class="bi bi-info-circle"></i> Como funciona o plano deste cliente</b><p class="text-sm" style="margin-top:4px">${esc(f.plano.regra)}</p></div>` : ''}` : ''}
      ${f.nascimento ?`<p class="text-sm text-muted">Aniversário: ${dataBR(f.nascimento)}</p>` : ''}
      ${f.observacoes ?`<p class="text-sm text-muted" style="margin-top:4px">${esc(f.observacoes)}</p>` : ''}
      <div class="box-tit" style="margin-top:12px">Etiquetas</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${(f.etiquetas || []).map(e =>`<button class="v15-chip" style="cursor:pointer;opacity:${e.tem ? 1 : .45};background:${CORES[e.cor] || CORES.cinza}${e.tem ? '33' : '14'};border:1px solid ${CORES[e.cor] || CORES.cinza}" onclick="CRMX.etiquetar('${e.id}',${!e.tem})">${e.tem ? '✓ ' : ''}${esc(e.nome)}</button>`).join('') || '<small class="text-muted">Crie etiquetas na aba Etiquetas.</small>'}</div>`
      :`<p class="text-sm">${chip('Etapa: ' + (ETAPAS.find(e => e[0] === f.etapa) || [0, f.etapa])[1])} ${f.interesse ? chip(esc(f.interesse)) : ''} ${f.valor ? chip(moeda(f.valor)) : ''} ${f.origem ? chip(esc(f.origem)) : ''}</p>
         ${f.motivo_perda ?`<p class="text-sm text-muted">Motivo da perda: ${esc(f.motivo_perda)}</p>` : ''}
         ${f.cliente_id ? '<p class="text-sm">Já é cliente.</p>' :`<button class="btn-topo primario" style="margin-top:8px" onclick="CRMX.virarCliente('${f.id}')"><i class="bi bi-person-check"></i> Virar cliente</button> <button class="btn-topo" onclick="CRMX.apagarLead('${f.id}')"><i class="bi bi-trash"></i></button>`}`;
    const tar = (f.tarefas || []).map(t =>`<div class="v15-rank"><div><strong${t.feito ? ' style="text-decoration:line-through;opacity:.6"' : ''}>${esc(t.texto)}</strong><small>${dataBR(t.quando)} ${t.atrasada ? chip('atrasada', 'ouro') : ''}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="CRMX.tarefaFeita('${t.id}',${!t.feito})">${t.feito ? 'Reabrir' : '<i class="bi bi-check2"></i> Feita'}</button></div></div>`).join('');
    const notas = (f.notas || []).map(n =>`<div class="v15-rank"><div><small>${esc(n.autor || '')} · ${new Date(n.criado_em).toLocaleDateString('pt-BR')}</small><span>${esc(n.texto)}</span></div></div>`).join('');
    janela(`<i class="bi bi-person-lines-fill"></i> ${esc(f.nome)}`,`
      <div style="margin-bottom:10px">${wpp(f,`Oi, ${primeiro(f.nome)}!`, 'Abrir WhatsApp', 'primario')} ${f.whatsapp ?`<small class="text-muted">${esc(f.whatsapp)}</small>` : ''}</div>
      ${info}
      <div class="box-tit" style="margin-top:14px">Tarefas</div>${tar || '<small class="text-muted">Nenhuma tarefa.</small>'}
      <div style="display:flex;gap:6px;margin:8px 0;flex-wrap:wrap"><input id="tTxt" placeholder="Ex.: ligar para confirmar plano" style="flex:2;min-width:150px"><input id="tQuando" type="date" value="${V15.hojeISO()}" style="flex:1"><button class="btn-topo primario" onclick="CRMX.tarefaAdd()"><i class="bi bi-plus-lg"></i></button></div>
      <div class="box-tit" style="margin-top:14px">Notas</div>
      <div style="display:flex;gap:6px;margin:8px 0"><input id="nTxt" placeholder="Escreva uma anotação…" style="flex:1"><button class="btn-topo primario" onclick="CRMX.notaAdd()"><i class="bi bi-plus-lg"></i></button></div>
      ${notas || '<small class="text-muted">Nenhuma nota.</small>'}`, true);
  },
  _reabrir(){ const f = CRMX._f; if (f) CRMX.ficha(f.cid, f.lid); },
  async notaAdd(){
    const t = val('nTxt').trim(); if (!t) return;
    if (await chamar('crm_nota_add', { p_cliente: CRMX._f.cid, p_lead: CRMX._f.lid, p_texto: t }, 'Nota salva.')) CRMX._reabrir();
  },
  async tarefaAdd(){
    const t = val('tTxt').trim(); if (!t) { DB.toast('Escreva a tarefa.', 'aviso'); return; }
    if (await chamar('crm_tarefa_add', { p_cliente: CRMX._f.cid, p_lead: CRMX._f.lid, p_texto: t, p_quando: val('tQuando') || V15.hojeISO() }, 'Tarefa criada.')) CRMX._reabrir();
  },
  async tarefaFeita(id, feito){ if (await chamar('crm_tarefa_feita', { p_id: id, p_feito: feito })) CRMX._reabrir(); },
  async etiquetar(eid, ligar){ if (await chamar('crm_etiquetar', { p_cliente: CRMX._f.cid, p_etiqueta: eid, p_ligar: ligar })) CRMX._reabrir(); },
  async virarCliente(id){
    if (await chamar('crm_lead_virar_cliente', { p_id: id }, 'Agora é cliente.')) { fechar(); ir('funil'); }
  },
  async apagarLead(id){
    if (!confirm('Apagar este contato do funil?')) return;
    if (await chamar('crm_lead_apagar', { p_id: id }, 'Contato apagado.')) { fechar(); ir('funil'); }
  }
};
Object.assign(TITULOS, { crm: 'CRM' });
})();
