/* ═══════════════════════════════════════════════
   v15-clube.js · Clube Gold completo
   Assinantes · A receber · Pensando em sair · Calendário · Ajustes
   Venda no balcão, Pix manual ou cobrança automática pelo Asaas.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, num, primeiro, rpc, acao, funcao, tela, janela, fechar, kpi, wa, vazio, abas, FORMAS } = V15;
let C = null, CLIENTES = null, ASAAS = null, FORMA = 'todos';

const situacao = a => {
  if (a.status === 'aguardando_pagamento') return a.pagamento_informado_em ? ['amarelo', 'Disse que pagou'] : ['amarelo', 'Aguardando 1º pagamento'];
  if (a.status === 'pausado') return ['cinza', 'Pausado desde ' + dataBR(a.pausado_em)];
  if (a.cobranca === 'permuta') return ['verde', a.permuta_ate ? `Permuta até ${dataBR(a.permuta_ate)} · depois volta a pagar` : 'Permuta · sem mensalidade'];
  if (a.cancelar_no_fim) return ['vermelho', 'Cancela em ' + dataBR(a.proximo_vencimento)];
  if (a.bloqueado) return ['vermelho', `Atrasado ${a.dias_atraso} dias · plano parado`];
  if (a.dias_atraso > 0) return ['amarelo', `Atrasado ${a.dias_atraso} dia${a.dias_atraso > 1 ? 's' : ''}`];
  return ['verde', 'Em dia até ' + dataBR(a.proximo_vencimento)];
};
/* v86: todos os planos cadastrados (os da vitrine e os personalizados) para vender e trocar */
const todosPlanos = () => (C && C.planos_todos && C.planos_todos.length) ? C.planos_todos : ((C && C.planos) || []);
const opPlanos = (filtro) => { const L = todosPlanos().filter(filtro || (() => true)), op = x => `<option value="${x.id}" ${x.vagas != null && x.assinantes >= x.vagas ? 'disabled' : ''}>${esc(x.nome)} · ${moeda(x.preco)}/${V15.per(x.periodo)}${x.vagas != null ? ` (${Math.max(x.vagas - x.assinantes, 0)} vagas)` : ''}</option>`;
  const vit = L.filter(x => x.ativo !== false), per = L.filter(x => x.ativo === false);
  return (vit.length ? `<optgroup label="Planos da vitrine">${vit.map(op).join('')}</optgroup>` : '') + (per.length ? `<optgroup label="Planos personalizados (não aparecem no app)">${per.map(op).join('')}</optgroup>` : ''); };
/* v82: como cada assinante paga */
const formaPag = a => a.cobranca === 'permuta' ? 'permuta' : a.cobranca === 'asaas' ? 'asaas' : a.origem_pag === 'cashpag' ? 'cashpag' : 'manual';
const FORMA_PAG = {
  cashpag: ['CashPag', 'bi-credit-card', 'Cobrado no cartão pelo CashPag (CashBarber). O pagamento cai lá, não no Pix. Dê baixa aqui quando o CashPag mostrar "em dia". Para passar para o app, cancele a assinatura no CashPag.'],
  manual: ['Pix manual', 'bi-qr-code', 'Paga no Pix da barbearia ou no balcão, todo mês. Confira o comprovante e dê baixa em "Recebi".'],
  asaas: ['Automático', 'bi-arrow-repeat', 'Cartão cadastrado no app (Asaas). Cobra sozinho e já entra no financeiro.'],
  permuta: ['Permuta', 'bi-arrow-left-right', 'Troca de serviço com a barbearia. Não paga mensalidade e não aparece na cobrança.'],
};
const tagCobranca = a => { const f = formaPag(a), [t, ic] = FORMA_PAG[f];
  return `<span class="v15-chip${f === 'asaas' ? ' ouro' : ''}"${f === 'cashpag' ? ' style="color:#b36b00"' : ''}><i class="bi ${ic}"></i> ${t}${f === 'cashpag' && a.cashpag_cancelado ? ' · cancelado lá' : ''}</span>`; };
const msgLembrete = a => `Oi, ${primeiro(a.cliente)}! Passando com carinho para lembrar da mensalidade do seu ${a.plano} (${moeda(a.preco)}).`
  + (a.asaas_link ? `\nPode pagar por aqui, com Pix ou cartão: ${a.asaas_link}` : ' Qualquer dúvida, estamos aqui.') + '\nDeus abençoe!';
const msgSaudade = a => `Oi, ${primeiro(a.cliente)}! Sentimos sua falta aqui na barbearia. Seu ${a.plano} está te esperando. Quer que eu reserve um horário essa semana?`;

function linhaAssinante(a){
  const [cor, txt] = situacao(a);
  return `<div class="v15-assin">
    <div class="v15-assin-info"><strong>${esc(a.cliente)}</strong>
      <span>${esc(a.plano)} · ${moeda(a.preco)}/${V15.per(a.periodo)}${a.personalizado ? ` <i class="bi bi-star-fill" style="color:var(--accent)" title="Valor especial (plano: ${moeda(a.preco_plano)})"></i>` : ''}${a.meses ? ` · assinante há ${a.meses} ${a.meses === 1 ? 'mês' : 'meses'}` : ''}${num(a.total_pago) ? ` · pagou ${moeda(a.total_pago)}` : ''}</span>
      <span class="v15-assin-tags"><span class="badge ${cor}">${txt}</span>${tagCobranca(a)}
        ${a.limite > 0 ? `<span class="v15-chip">${a.usados}/${a.limite} no mês</span>` : ''}
        ${a.ultima_visita ? `<span class="v15-chip">veio ${dataBR(a.ultima_visita)}</span>` : ''}</span></div>
    <div class="v15-assin-acoes">${wa(a.whatsapp, a.dias_atraso > 0 || a.status === 'aguardando_pagamento' ? msgLembrete(a) : `Oi, ${primeiro(a.cliente)}! Tudo bem?`)}
      <button class="v14-btn" onclick="CLUBE.acoes('${a.id}')" aria-label="Ações de ${esc(a.cliente)}"><i class="bi bi-three-dots"></i></button></div>
  </div>`;
}

const ALIAS = { receber: 'atraso', sair: 'saida' };
const ABAS = [['geral', 'Visão geral'], ['assinantes', 'Assinantes'], ['atraso', 'Inadimplentes'], ['inicio', 'Aguardando início'], ['saida', 'De saída'],
  ['risco', 'Em risco'], ['vencimentos', 'Vencimentos'], ['recebimentos', 'Recebimentos'], ['planos', 'Planos'], ['historico', 'Histórico'], ['ajustes', 'Ajustes']];
const caixa = (tit, sub, html) => `<div class="section-box"><div class="box-tit">${tit}${sub ? `<small>${sub}</small>` : ''}</div>${html}</div>`;
const quando = t => new Date(t).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });

TELAS.planos = (p = {}) => tela('Clube Gold', () => rpc('clube_painel'), d => {
  C = d;
  const aba = ALIAS[p.aba] || p.aba || 'geral', L = d.assinantes, V = d.visao || {};
  const atraso = L.filter(a => a.status === 'ativo' && a.dias_atraso > 0 && !a.cancelar_no_fim);
  const pix = L.filter(a => a.pagamento_informado_em);
  const inicio = L.filter(a => a.status === 'aguardando_pagamento');
  const saida = L.filter(a => a.cancelar_no_fim);
  const risco = L.filter(a => !a.cancelar_no_fim && a.status === 'ativo' && (a.riscos || []).some(r => !/atrasada/.test(r)));
  const lista = (l, txt) => l.length ? l.map(linhaAssinante).join('') : vazio(txt);
  const churn = num(V.ativos_inicio_mes) ? d.cancelados_mes / num(V.ativos_inicio_mes) * 100 : null;
  let corpo = '';
  if (aba === 'geral') {
    corpo = `<div class="v14-kpis">
      ${kpi('Em atraso', `<span class="${num(V.em_atraso_valor) ? 'vermelho' : ''}">${moeda(V.em_atraso_valor)}</span>`, `${atraso.length} assinante(s) · ${num(d.receita_mensal) ? V15.pct(num(V.em_atraso_valor) / num(d.receita_mensal) * 100) : '—'} da receita`)}
      ${kpi('Saídas no mês', churn == null ? d.cancelados_mes : V15.pct(churn), `${d.cancelados_mes} cancelamento(s) · ${saida.length} de saída`)}
      ${kpi('Fica em média', V.permanencia_meses != null ? String(V.permanencia_meses).replace('.', ',') + ' meses' : '—', 'tempo de assinatura')}
      ${kpi('Valor por assinante', V.ltv_medio != null ? moeda(V.ltv_medio) : '—', 'total pago em média (desde a versão 15)')}
    </div>
    <div class="v14-duas">
      ${caixa('<i class="bi bi-graph-up"></i> Mensalidades recebidas', 'últimos 6 meses', V15.barras((V.serie || []).map(x => ({ rot: V15.nomeMes(x.mes).slice(0, 3), val: x.valor, destaque: x.mes === V15.mesAtual() }))))}
      ${caixa('<i class="bi bi-pie-chart"></i> Assinantes por plano', '', V15.ranking(d.planos.filter(x => x.ativos).map(x => ({ rot: x.nome, val: x.ativos, sub: moeda(x.receita) + '/mês (média)' })), v => v + ' ativo(s)'))}
    </div>
    <div class="v14-blocos">
      <div class="v14-bloco"><div class="v14-bloco-topo"><i class="bi bi-hourglass-split amarelo"></i><div><strong>Aguardando início</strong><span>pediram o plano e ainda não pagaram</span></div><b class="amarelo">${inicio.length}</b></div>
        <a class="v14-link" href="#" onclick="event.preventDefault();navegar('planos',{aba:'inicio'})">Ver <i class="bi bi-chevron-right"></i></a></div>
      <div class="v14-bloco"><div class="v14-bloco-topo"><i class="bi bi-qr-code ouro"></i><div><strong>Pix para conferir</strong><span>o cliente disse que pagou</span></div><b class="ouro">${pix.length}</b></div>
        <a class="v14-link" href="#" onclick="event.preventDefault();navegar('planos',{aba:'atraso'})">Conferir <i class="bi bi-chevron-right"></i></a></div>
      <div class="v14-bloco"><div class="v14-bloco-topo"><i class="bi bi-heart vermelho"></i><div><strong>De saída e em risco</strong><span>vale uma conversa</span></div><b class="vermelho">${saida.length + risco.length}</b></div>
        <a class="v14-link" href="#" onclick="event.preventDefault();navegar('planos',{aba:'saida'})">Ver <i class="bi bi-chevron-right"></i></a></div>
    </div>
    ${caixa('<i class="bi bi-arrow-repeat"></i> Como pagam', '', `<div class="v15-trio"><span>Automático (Asaas) <b>${d.pelo_asaas}</b></span><span>Pix manual / balcão <b>${d.ativos - d.pelo_asaas}</b></span><span>Previsto em 30 dias <b>${moeda(V.previsto_30d)}</b></span></div>`)}`;
  } else if (aba === 'assinantes') {
    corpo = `<div class="v15-busca"><i class="bi bi-search"></i><input id="clBusca" placeholder="Buscar assinante ou plano" oninput="CLUBE.filtrar(this.value)" aria-label="Buscar assinante"></div>
      <div class="v15-linha-acoes"><span class="text-sm text-muted">${L.length} assinatura(s) · ${moeda(d.receita_mensal)}/mês</span>
        <button class="btn-topo" onclick="CLUBE.csv()"><i class="bi bi-download"></i> Baixar lista</button></div>
      <div class="v15-chips" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${[['todos', 'Todos', L.length], ...Object.keys(FORMA_PAG).map(k => [k, FORMA_PAG[k][0], L.filter(a => formaPag(a) === k).length])].filter(x => x[0] === 'todos' || x[2])
        .map(([k, t, n]) => `<button class="v15-chip${FORMA === k ? ' ouro' : ''}" style="cursor:pointer" onclick="CLUBE.porForma('${k}')">${k === 'todos' ? '' : `<i class="bi ${FORMA_PAG[k][1]}"></i> `}${t} <b>${n}</b></button>`).join('')}</div>
      <div id="clFormaInfo" class="text-sm text-muted" style="margin-bottom:8px">${FORMA !== 'todos' ? esc(FORMA_PAG[FORMA][2]) : 'Toque numa forma de pagamento para ver só esses assinantes e como cada um paga.'}</div>
      <div id="clLista">${lista(FORMA !== 'todos' ? L.filter(a => formaPag(a) === FORMA) : L, 'Nenhum assinante ainda. Toque em "Vender plano" para começar.')}</div>`;
  } else if (aba === 'atraso') {
    /* v89: inadimplentes separados por como pagam, do mais atrasado para o menos */
    const ord = l => l.slice().sort((a, b) => (b.dias_atraso || 0) - (a.dias_atraso || 0));
    const soma = l => l.reduce((t, a) => t + num(a.preco), 0);
    const cp = ord(atraso.filter(a => formaPag(a) === 'cashpag')), mn = ord(atraso.filter(a => formaPag(a) === 'manual')), aa = ord(atraso.filter(a => formaPag(a) === 'asaas'));
    const grupo = (ic, cor, tit, como, l) => l.length ? `<div class="section-box"><div class="box-tit" style="color:${cor}"><i class="bi ${ic}"></i> ${tit} · ${l.length} · ${moeda(soma(l))}</div>
      <p class="text-sm text-muted" style="margin:-4px 0 8px">${como}</p>${l.map(a => `<div class="v15-inad-dias"><span class="badge ${a.dias_atraso > 15 ? 'vermelho' : 'amarelo'}">${a.dias_atraso} dia(s) · venceu ${dataBR(a.proximo_vencimento)}</span></div>${linhaAssinante(a)}`).join('')}</div>` : '';
    corpo = `<div class="v14-kpis">${kpi('Inadimplentes', `<span class="${atraso.length ? 'vermelho' : ''}">${atraso.length}</span>`, moeda(soma(atraso)) + ' em aberto', 'destaque')}
        ${kpi('Cartão do CashPag falhou', cp.length, moeda(soma(cp)))}${kpi('Pix / balcão', mn.length, moeda(soma(mn)))}${kpi('Cartão do app (Asaas)', aa.length, moeda(soma(aa)))}</div>
      <div class="v15-linha-acoes"><span class="text-sm text-muted">Permutas não entram aqui. Depois de ${d.tolerancia} dia(s) de atraso o plano para de valer na agenda.</span>
        <button class="btn-topo" onclick="CLUBE.csvInad()"><i class="bi bi-download"></i> Baixar lista</button></div>
      ${pix.length ? caixa('<i class="bi bi-qr-code"></i> Pix para conferir', 'o cliente disse que pagou — confira no app do banco antes de confirmar', lista(pix, '')) : ''}
      ${grupo('bi-credit-card', '#b3261e', 'CashPag · o cartão não passou', 'A cobrança no cartão pelo CashPag falhou. Mande o acesso do app para ele pagar no Pix ou no cartão, e cancele a assinatura dele no CashPag (Inadimplentes → Cancelar plano) para o CashPag parar de tentar.', cp)}
      ${grupo('bi-qr-code', '#b36b00', 'Pix / balcão · não pagou', 'Paga no Pix da barbearia ou no balcão. Mande o lembrete com a chave Pix (ou o link do app) e dê baixa em "Recebi" quando chegar.', mn)}
      ${grupo('bi-arrow-repeat', '#2f80ed', 'Cartão do app (Asaas) · cobrança recusada', 'O cartão cadastrado no app foi recusado. Peça para ele trocar o cartão em Minha conta → Meu plano, ou pagar no Pix.', aa)}
      ${atraso.length ? '' : `<div class="section-box">${vazio('Ninguém inadimplente. Glória a Deus!')}</div>`}`;
  } else if (aba === 'inicio') {
    corpo = caixa('<i class="bi bi-hourglass-split"></i> Aguardando início', 'pediram o plano (pelo app ou no balcão) e ainda não pagaram a 1ª mensalidade · no Pix manual, sem pagar em 7 dias a vaga é liberada', lista(inicio, 'Ninguém aguardando.'));
  } else if (aba === 'saida') {
    corpo = caixa('<i class="bi bi-box-arrow-right"></i> De saída', 'pediram para cancelar e usam até o fim do mês já pago · uma conversa pode mudar tudo', lista(saida, 'Ninguém de saída.'))
      + caixa('<i class="bi bi-chat-left-text"></i> Por que saíram', 'últimos 90 dias', V15.ranking(d.motivos.map(m => ({ rot: m.motivo, val: m.qtd })), v => v + (v === 1 ? ' pessoa' : ' pessoas')));
  } else if (aba === 'risco') {
    corpo = caixa('<i class="bi bi-heart"></i> Em risco', 'sumiram, usam pouco o plano ou a cobrança automática falhou', risco.length ? risco.map(a => `<div class="v15-assin"><div class="v15-assin-info"><strong>${esc(a.cliente)}</strong><span>${esc(a.plano)}</span>
        <span class="v15-assin-tags">${a.riscos.map(r => `<span class="badge amarelo">${esc(r)}</span>`).join('')}</span></div>
        <div class="v15-assin-acoes">${wa(a.whatsapp, msgSaudade(a))}<button class="v14-btn" onclick="CLUBE.acoes('${a.id}')" aria-label="Ações"><i class="bi bi-three-dots"></i></button></div></div>`).join('') : vazio('Ninguém em risco agora.'));
  } else if (aba === 'vencimentos') {
    corpo = calendario(d, 'venc');
  } else if (aba === 'recebimentos') {
    const mes = V15.mesAtual(), noMes = d.pagamentos.filter(x => String(x.data).startsWith(mes));
    corpo = `<div class="v14-kpis">${kpi('Recebido no mês', moeda(d.recebido_mes), `${noMes.length} mensalidade(s)`, 'destaque')}${kpi('Previsto em 30 dias', moeda(V.previsto_30d))}
      ${kpi('Em atraso', moeda(V.em_atraso_valor))}${kpi('Vencem em 7 dias', moeda(d.vencem_7d_valor), `${d.vencem_7d} mensalidade(s)`)}</div>
      ${calendario(d, 'rec')}
      ${caixa('<i class="bi bi-receipt"></i> Últimos recebimentos', 'mensalidades dos últimos 2 meses', d.pagamentos.length ? d.pagamentos.map(x => `<div class="v14-linha"><div><strong>${esc(x.descricao)}</strong>
        <span>${dataBR(x.data)} · ${FORMAS[x.forma] || esc(x.forma || '')}${x.origem === 'asaas' ? ' · automático' : ''}</span></div><b class="verde">${moeda(x.valor)}</b></div>`).join('') : vazio('Nenhuma mensalidade recebida ainda.'))}`;
  } else if (aba === 'planos') {
    corpo = `<div class="v15-linha-acoes"><span class="text-sm text-muted">O cliente vê e assina pelo app.</span><button class="btn-topo primario" onclick="CAD.abrirPlano()"><i class="bi bi-plus-lg"></i> Novo plano</button></div>
      <div class="v15-planos">${d.planos.map(x => `<div class="v15-plano${x.mais_vendido ? ' destaque' : ''}">
        ${x.mais_vendido ? '<span class="v15-chip ouro"><i class="bi bi-fire"></i> Mais vendido</span>' : ''}
        <strong>${esc(x.nome)}</strong><b>${moeda(x.preco)}<small>/mês</small></b>
        ${Object.keys(x.precos_periodo || {}).length ? `<span class="ouro"><i class="bi bi-credit-card"></i> Adiantado: ${[2, 3, 6, 12].filter(n => (x.precos_periodo || {})[n] != null).map(n => `${n} meses ${moeda(x.precos_periodo[n])}`).join(' · ')}</span>` : ''}
        <span>${x.limite > 0 ? `${x.limite} atendimento(s) no mês` : 'Sem limite de atendimentos'}${x.vagas != null ? ` · ${Math.max(x.vagas - x.assinantes, 0)} de ${x.vagas} vagas livres` : ''}</span>
        <div class="v15-trio"><span>Ativos <b>${x.ativos}</b></span><span>Receita <b>${moeda(x.receita)}</b></span><span>Saídas 90d <b>${x.saidas_90d}</b></span></div>
        <div class="v15-plano-acoes"><button class="btn-topo" onclick="CAD.abrirPlano('${x.id}')"><i class="bi bi-pencil"></i> Editar</button>
          <button class="btn-topo" onclick="copiarLink('planos')"><i class="bi bi-link-45deg"></i> Link</button></div></div>`).join('') || vazio('Nenhum plano. Toque em "Novo plano".')}</div>
      ${caixa(`<i class="bi bi-collection"></i> Todos os planos cadastrados · ${todosPlanos().length}`, 'os que aparecem no app e os personalizados · use o botão para mostrar ou tirar do app de agendamento',
        todosPlanos().map(x => `<div class="v14-linha"><div><strong>${esc(x.nome)}</strong>
          <span>${moeda(x.preco)}/${V15.per(x.periodo)} · ${x.assinantes || 0} assinante(s) · ${x.ativo !== false ? '<b class="verde"><i class="bi bi-eye"></i> aparece no app</b>' : '<span class="text-muted"><i class="bi bi-eye-slash"></i> não aparece no app</span>'}</span></div>
          <div class="v15-plano-acoes"><button class="btn-topo" onclick="CAD.abrirPlano('${x.id}')"><i class="bi bi-pencil"></i> Editar</button>
          ${x.ativo !== false ? `<button class="btn-topo" onclick="CLUBE.vitrine('${x.id}', false)"><i class="bi bi-eye-slash"></i> Tirar do app</button>`
            : `<button class="btn-topo primario" onclick="CLUBE.vitrine('${x.id}', true)"><i class="bi bi-eye"></i> Aparecer no app</button>`}</div></div>`).join('') || vazio('Nenhum plano cadastrado.'))}
      <p class="text-sm text-muted">Para mudar o preço de vários planos de uma vez, com prévia do impacto, use <a href="#" onclick="event.preventDefault();navegar('reajuste')">Reajuste</a>.</p>`;
  } else if (aba === 'historico') {
    corpo = caixa('<i class="bi bi-clock-history"></i> Histórico do Clube Gold', 'vendas, pagamentos, trocas, pausas e cancelamentos', d.historico.length ? d.historico.map(h => `<div class="v14-linha"><div><strong>${esc(h.cliente)} · ${esc(h.acao)}</strong>
      <span>${quando(h.quando)}${h.detalhe ? ' · ' + esc(h.detalhe) : ''}</span></div></div>`).join('') : vazio('O histórico começa a ser registrado a partir desta versão.'));
  } else if (aba === 'ajustes') {
    corpo = ajustes(d);
  }
  const conta = { atraso: atraso.length + pix.length, inicio: inicio.length, saida: saida.length, risco: risco.length, assinantes: L.length };
  return `
<div class="section-header"><h2><i class="bi bi-gem" style="color:var(--accent)"></i> Clube Gold</h2>
  <button class="btn-topo primario" onclick="CLUBE.vender()"><i class="bi bi-plus-lg"></i> Vender plano</button>
  <button class="btn-topo" onclick="CLUBE.novaPermuta()"><i class="bi bi-arrow-left-right"></i> Cadastrar permuta</button></div>
<div class="v14-kpis">
  ${kpi('Assinantes ativos', d.ativos, [`${d.em_dia} em dia · ${d.atrasados} atrasado(s)`, `${d.aguardando} aguardando · ${d.pausados} pausado(s)`], 'destaque')}
  ${kpi('Receita mensal', moeda(d.receita_mensal), [`${d.pelo_asaas} no automático`, 'sem quem vai cancelar'])}
  ${kpi('Recebido no mês', moeda(d.recebido_mes), [`▲ ${d.novos_mes} novo(s) · ▼ ${d.cancelados_mes} saída(s)`])}
  ${kpi('Vencem em 7 dias', moeda(d.vencem_7d_valor), `${d.vencem_7d} mensalidade(s)`)}
</div>
${abas('planos', aba, ABAS.map(([k, t]) => [k, t, conta[k]]))}
${corpo}`;
});
TELAS.planosDepois = () => { if (C && document.getElementById('clStatusAsaas')) CLUBE.statusAsaas(); };

function calendario(d, modo){
  const hoje = d.hoje, base = new Date(hoje + 'T12:00:00');
  const venc = {}, rec = {};
  d.calendario.forEach(x => venc[x.data] = x); d.recebidos.forEach(x => rec[x.data] = x);
  const mes = (ano, m) => {
    const ini = new Date(ano, m, 1), dias = new Date(ano, m + 1, 0).getDate();
    let html = `<div class="v15-cal"><div class="v15-cal-tit">${ini.toLocaleDateString('pt-BR', { month:'long', year:'numeric' })}</div>
      <div class="v15-cal-grade">${['D','S','T','Q','Q','S','S'].map(s => `<b>${s}</b>`).join('')}${'<i></i>'.repeat(ini.getDay())}`;
    let totalV = 0, totalR = 0;
    for (let i = 1; i <= dias; i++) {
      const iso = `${ano}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const v = venc[iso], r = rec[iso];
      if (v && iso >= hoje) totalV += num(v.valor); if (r) totalR += num(r.valor);
      const rr = modo === 'rec' ? r : null;
      html += `<button class="v15-dia${iso === hoje ? ' hoje' : ''}${v ? ' tem' : ''}${rr ? ' recebeu' : ''}" ${v ? `onclick="CLUBE.dia('${iso}')"` : 'tabindex="-1"'}>
        <span>${i}</span>${rr ? `<em class="verde">${moeda(rr.valor).replace('R$ ', '')}</em>` : ''}${v && iso >= hoje ? `<em>${modo === 'rec' ? moeda(v.valor).replace('R$ ', '') : v.qtd + (v.qtd > 1 ? ' pessoas' : ' pessoa')}</em>` : v ? `<em class="vermelho">${v.qtd} venc.</em>` : ''}</button>`;
    }
    return html + `</div><div class="v15-cal-tot">${modo === 'rec' ? `<span><i class="ponto verde"></i> recebido ${moeda(totalR)}</span>` : ''}<span><i class="ponto"></i> a vencer ${moeda(totalV)}</span></div></div>`;
  };
  const prox = d.calendario.filter(x => x.data >= hoje).slice(0, 10);
  if (modo === 'rec') return `<div class="v14-duas">${mes(base.getFullYear(), base.getMonth())}${mes(base.getFullYear(), base.getMonth() + 1)}</div>`;
  return `<div class="v14-duas">${mes(base.getFullYear(), base.getMonth())}${mes(base.getFullYear(), base.getMonth() + 1)}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-calendar-check"></i> Próximos recebimentos</div>
    ${prox.length ? prox.map(x => `<div class="v14-linha"><div><strong>${V15.dataLonga(x.data)}</strong><span>${x.nomes.map(esc).join(', ')}</span></div><b>${moeda(x.valor)}</b></div>`).join('') : vazio('Nenhum vencimento nos próximos dias.')}
    <p class="text-sm text-muted" style="margin-top:8px">Vencidos e não pagos aparecem em vermelho no dia em que venceram.</p></div>`;
}
function ajustes(d){
  return `<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-hourglass"></i> Prazo da mensalidade</div>
    <p class="text-sm" style="margin-bottom:10px">Quantos dias depois do vencimento o cliente ainda pode usar o plano na agenda.</p>
    <div class="campo"><label for="ajTol">Dias de tolerância</label><input id="ajTol" type="number" min="0" max="30" value="${d.tolerancia}" inputmode="numeric"></div>
    <button class="btn-modal primario" onclick="CLUBE.salvarTol(this)"><i class="bi bi-check2"></i> Salvar</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-repeat"></i> Cobrança automática (Asaas)</div>
    <p class="text-sm" style="margin-bottom:8px">O Asaas cobra todo mês sozinho, com <b>Pix Automático</b> ou <b>cartão</b>. Quando o cliente paga, o plano é renovado e entra no Financeiro sem ninguém clicar.</p>
    <div id="clStatusAsaas" class="text-sm text-muted">Conferindo a configuração…</div>
    <label class="v15-check"><input type="checkbox" id="ajAsaas" ${d.asaas_ativo ? 'checked' : ''} onchange="CLUBE.salvarAsaas(this)"> Oferecer cobrança automática ao vender plano</label>
    <p class="text-sm text-muted">A chave do Asaas fica guardada só no Supabase (Secrets), nunca no painel.</p></div></div>`;
}

async function sincronizar(id, r){
  if (r && r.asaas) {
    const s = await funcao('asaas', { acao: 'sincronizar', assinatura_id: id });
    if (s) DB.toast('Cobrança automática do Asaas atualizada.', 'sucesso');
  }
}
const CLUBE = window.CLUBE = {
  csvInad(){
    const L = C.assinantes.filter(a => a.status === 'ativo' && a.dias_atraso > 0 && !a.cancelar_no_fim);
    V15.baixarCSV(`inadimplentes-${V15.hojeISO()}.csv`, [['Cliente', 'WhatsApp', 'Plano', 'Valor', 'Como paga', 'Venceu em', 'Dias de atraso'],
      ...L.sort((a, b) => b.dias_atraso - a.dias_atraso).map(a => [a.cliente, a.whatsapp, a.plano, String(a.preco).replace('.', ','), FORMA_PAG[formaPag(a)][0], dataBR(a.proximo_vencimento), a.dias_atraso])]);
  },
  async vitrine(id, mostrar){
    const r = await acao('plano_vitrine', { p_plano: id, p_mostrar: mostrar });
    if (r) { DB.toast(mostrar ? `${r.nome || 'Plano'} agora aparece no app.` : `${r.nome || 'Plano'} saiu do app (quem já tem continua com ele).`, 'sucesso'); navegar('planos', { aba: 'planos' }); }
  },
  csv(){
    V15.baixarCSV(`clube-gold-${V15.hojeISO()}.csv`, [['Cliente', 'WhatsApp', 'Plano', 'Valor', 'Situação', 'Cobrança', 'Início', 'Próximo vencimento', 'Total pago', 'Última visita'],
      ...C.assinantes.map(a => [a.cliente, a.whatsapp, a.plano, String(a.preco).replace('.', ','), situacao(a)[1], FORMA_PAG[formaPag(a)][0],
        dataBR(a.inicio), dataBR(a.proximo_vencimento), String(a.total_pago).replace('.', ','), a.ultima_visita ? dataBR(a.ultima_visita) : ''])]);
  },
  async detalhes(id){
    const a = C.assinantes.find(x => x.id === id);
    let d; try { d = await rpc('clube_assinante', { p_assinatura: id }); } catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    const [cor, txt] = situacao(a);
    janela(`<i class="bi bi-person-vcard"></i> ${esc(a.cliente)}`, `
      <p style="margin-bottom:6px">${esc(a.plano)} · <b>${moeda(a.preco)}/${V15.per(a.periodo)}</b>${a.personalizado ? ` <small class="text-muted">(valor especial · plano ${moeda(a.preco_plano)})</small>` : ''}</p>
      <p style="margin-bottom:12px"><span class="badge ${cor}">${txt}</span> ${tagCobranca(a)}</p>
      <div class="v15-trio" style="margin-bottom:12px"><span>Desde <b>${dataBR(a.inicio)}</b></span><span>Total pago <b>${moeda(a.total_pago)}</b></span><span>Visitas 60d <b>${a.visitas_60d}</b></span></div>
      <div class="box-tit"><i class="bi bi-receipt"></i> Pagamentos</div>
      ${d.pagamentos.length ? d.pagamentos.map(x => `<div class="v14-linha"><div><strong>${dataBR(x.data)}</strong><span>${FORMAS[x.forma] || esc(x.forma || '')}${x.origem === 'asaas' ? ' · automático' : ''}</span></div><b class="verde">${moeda(x.valor)}</b></div>`).join('') : vazio('Nenhum pagamento registrado nesta versão ainda.')}
      <div class="box-tit" style="margin-top:12px"><i class="bi bi-scissors"></i> Últimas visitas</div>
      ${d.visitas.length ? d.visitas.map(x => `<div class="v14-linha"><div><strong>${dataBR(x.dia)}</strong><span>${esc(x.servico || '')}${x.plano ? ' · pelo plano' : ''}${x.quem ? ' · usado por ' + esc(x.quem) : ''}</span></div></div>`).join('') : vazio('Nenhuma visita registrada.')}
      <div class="box-tit" style="margin-top:12px"><i class="bi bi-clock-history"></i> Histórico</div>
      ${d.historico.length ? d.historico.map(h => `<div class="v14-linha"><div><strong>${esc(h.acao)}</strong><span>${quando(h.quando)}${h.detalhe ? ' · ' + esc(h.detalhe) : ''}</span></div></div>`).join('') : vazio('Sem registros ainda.')}`, true);
  },
  /* ───────── v109 · regras deste assinante e quem mais pode usar o plano ───────── */
  async regras(id){
    const a = C.assinantes.find(x => x.id === id);
    let d; try { d = await rpc('clube_assinante', { p_assinatura: id }); } catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    if (!d || !d.regras) return DB.toast('Esta parte precisa da atualização do banco da versão 109. Peça para aplicar antes de usar.', 'aviso', 7000);
    if (!CLIENTES) {
      try { const { data, error } = await (await Equipe.sb()).from('clientes').select('id,nome,whatsapp').is('excluido_em', null).order('nome').limit(3000); if (error) throw error; CLIENTES = data; }
      catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    }
    const g = d.regras, us = d.usuarios || [];
    CLUBE._com = new Set([a.cliente_id, ...us.map(u => u.cliente_id), ...C.assinantes.filter(x => x.status === 'ativo').map(x => x.cliente_id)]);
    const ints = [7, 10, 14, 15, 20, 21, 30], iv = g.intervalo_dias;
    const doPlano = [g.plano_intervalo ? `1 a cada ${g.plano_intervalo} dias` : '', g.plano_limite ? `${g.plano_limite} por mês` : 'sem limite no mês', g.plano_regra || ''].filter(Boolean).join(' · ');
    janela(`<i class="bi bi-sliders"></i> ${esc(a.cliente)}`, `
      <p class="text-sm" style="margin-bottom:4px">${esc(a.plano)} · ${moeda(a.preco)}/${V15.per(a.periodo)}</p>
      <p class="text-sm text-muted" style="margin-bottom:12px">Regra do plano: ${esc(doPlano)}. O que você mudar aqui vale só para este assinante. Deixe em branco para seguir o plano.</p>
      <div class="box-tit"><i class="bi bi-calendar-range"></i> Regras deste assinante</div>
      <div class="campo-row">
        <div class="campo"><label for="rgInt">De quanto em quanto tempo</label><select id="rgInt" onchange="document.getElementById('rgIntOutro').style.display=this.value==='outro'?'':'none'">
          <option value="">Como o plano</option>${ints.map(n => `<option value="${n}" ${iv === n ? 'selected' : ''}>1 atendimento a cada ${n} dias</option>`).join('')}
          <option value="outro" ${iv && !ints.includes(iv) ? 'selected' : ''}>Outro número de dias</option></select>
          <input id="rgIntOutro" type="number" min="1" max="90" placeholder="dias" value="${iv && !ints.includes(iv) ? iv : ''}" style="margin-top:6px;${iv && !ints.includes(iv) ? '' : 'display:none'}"></div>
        <div class="campo"><label for="rgLim">Atendimentos por mês</label><input id="rgLim" type="number" min="0" max="60" placeholder="${g.plano_limite ? 'plano: ' + g.plano_limite : 'sem limite'}" value="${g.atendimentos_mes != null ? g.atendimentos_mes : ''}"></div></div>
      <div class="campo"><label for="rgObs">Anotação para a equipe <span class="text-muted">(opcional)</span></label><input id="rgObs" maxlength="200" placeholder="Ex.: vem de 15 em 15 dias; o filho usa os atendimentos do pai" value="${esc(g.obs || '')}"></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">Com intervalo, a agenda não deixa fechar pelo plano antes do prazo. No mesmo dia pode usar de novo (pai e filho juntos contam como a mesma visita). Usou ${g.usados_mes || 0} no mês.</p>
      <button class="btn-modal primario" id="rgOk" onclick="CLUBE.salvarRegras('${id}')"><i class="bi bi-check2"></i> Salvar regras</button>
      <div class="box-tit" style="margin-top:16px"><i class="bi bi-people"></i> Quem mais pode usar este plano</div>
      <p class="text-sm text-muted" style="margin-bottom:8px">Outra pessoa usa os atendimentos que o titular paga (ex.: o filho). Na agenda, a comanda dela fecha pelo plano do titular e conta no limite dele.</p>
      ${us.length ? us.map(u => `<div class="v14-linha"><div><strong>${esc(u.nome)}</strong><span>usa o plano de ${esc(primeiro(a.cliente))}</span></div><button class="btn-topo" onclick="CLUBE.usuario('${id}','${u.cliente_id}',false,this)"><i class="bi bi-x"></i> Tirar</button></div>`).join('') : vazio('Só o titular usa este plano.')}
      <div class="campo" style="margin-top:8px"><label for="cvBusca">Adicionar pessoa</label><input id="cvBusca" placeholder="Digite o nome ou WhatsApp" oninput="CLUBE.buscarCliente(this.value)" autocomplete="off"></div>
      <input type="hidden" id="cvCliente"><div id="cvClientes" class="v15-opcoes"></div>
      <button class="btn-modal" id="rgAdd" onclick="CLUBE.usuario('${id}',document.getElementById('cvCliente').value,true,this)"><i class="bi bi-person-plus"></i> Pode usar o plano</button>`);
  },
  async salvarRegras(id){
    const s = document.getElementById('rgInt').value, lim = document.getElementById('rgLim').value.trim();
    const int = s === 'outro' ? parseInt(document.getElementById('rgIntOutro').value, 10) : (s ? parseInt(s, 10) : null);
    if (s === 'outro' && !(int >= 1 && int <= 90)) return DB.toast('Digite de 1 a 90 dias.', 'aviso');
    const r = await acao('clube_regras_salvar', { p_assinatura: id, p_intervalo: int, p_atendimentos_mes: lim === '' ? null : parseInt(lim, 10),
      p_obs: document.getElementById('rgObs').value.trim() || null }, document.getElementById('rgOk'));
    if (r) { DB.toast('Regras salvas para este assinante.', 'sucesso'); CLUBE.regras(id); }
  },
  async usuario(id, cliente, ligar, btn){
    if (!cliente) return DB.toast('Escolha a pessoa na lista.', 'aviso');
    const r = await acao('clube_usuario', { p_assinatura: id, p_cliente: cliente, p_ligar: ligar }, btn);
    if (r) { DB.toast(ligar ? 'Pronto. Essa pessoa já pode fechar pelo plano na agenda.' : 'Pronto. Essa pessoa não usa mais o plano.', 'sucesso'); CLUBE.regras(id); }
  },
  fimPermuta(id){
    const a = C.assinantes.find(x => x.id === id);
    const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    janela('<i class="bi bi-calendar-check"></i> Fim da permuta', `<p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> começa a pagar.</p>
      <div class="campo"><label for="fpPlano">Plano</label><select id="fpPlano">${opPlanos(x => Number(x.preco) > 0)}</select></div>
      <div class="campo"><label for="fpVenc">1ª mensalidade em</label><input type="date" id="fpVenc" value="${amanha}"></div>
      <div class="campo"><label for="fpCob">Como vai pagar</label><select id="fpCob"><option value="balcao">Balcão / Pix da barbearia</option><option value="pix_manual">Pix pelo app</option></select></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">Até essa data ele continua usando o plano sem pagar. Uma semana antes ele entra na lista de Cobrança.</p>
      <button class="btn-modal primario" id="fpOk" onclick="CLUBE.confirmarFimPermuta('${id}')"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async confirmarFimPermuta(id){
    const r = await acao('clube_permuta_fim', { p_assinatura: id, p_plano: document.getElementById('fpPlano').value, p_venc: document.getElementById('fpVenc').value, p_cobranca: document.getElementById('fpCob').value }, document.getElementById('fpOk'));
    if (r) { DB.toast(`Pronto. 1ª mensalidade em ${dataBR(r.proximo_vencimento)}.`, 'sucesso'); fechar(); navegar('planos', { aba: 'assinantes' }); }
  },
  async encerrarPermuta(id, btn){
    if (!confirm('Encerrar a permuta? Ele fica sem plano e passa a pagar cada corte no balcão.')) return;
    if (await acao('clube_permuta_fim', { p_assinatura: id, p_plano: null }, btn, 'Permuta encerrada.')) { fechar(); navegar('planos', { aba: 'assinantes' }); }
  },
  trocar(id){
    const a = C.assinantes.find(x => x.id === id);
    janela('<i class="bi bi-arrow-left-right"></i> Trocar de plano', `<p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · hoje no ${esc(a.plano)} (${moeda(a.preco)})</p>
      <div class="campo"><label for="ctPlano">Novo plano</label><select id="ctPlano">${opPlanos(x => x.id !== a.plano_id)}</select></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">Vale na hora. O vencimento continua o mesmo (${dataBR(a.proximo_vencimento)}) e a próxima mensalidade já vem no valor do novo plano.${a.personalizado ? ' O valor especial deixa de valer.' : ''}${a.tem_asaas ? ' A cobrança automática do Asaas é atualizada junto.' : ''}</p>
      <button class="btn-modal primario" id="ctOk" onclick="CLUBE.confirmarTroca('${id}')"><i class="bi bi-check2"></i> Trocar plano</button>`);
  },
  async confirmarTroca(id){
    const r = await acao('clube_trocar_plano', { p_assinatura: id, p_plano: document.getElementById('ctPlano').value }, document.getElementById('ctOk'), 'Plano trocado.');
    if (r) { await sincronizar(id, r); fechar(); navegar('planos', { aba: 'assinantes' }); }
  },
  alterar(id){
    const a = C.assinantes.find(x => x.id === id);
    janela('<i class="bi bi-calendar2-week"></i> Alterar assinatura', `<p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · ${esc(a.plano)}</p>
      <div class="campo"><label for="caVenc">Próximo vencimento</label><input id="caVenc" type="date" value="${a.proximo_vencimento || ''}"></div>
      <p class="text-sm text-muted" style="margin:-4px 0 10px">Ex.: o cliente recebe no dia 10 e quer pagar sempre no dia 10.</p>
      <div class="campo"><label for="caValor">Valor da mensalidade deste cliente (R$)</label><input id="caValor" inputmode="decimal" value="${String(a.preco).replace('.', ',')}"></div>
      <p class="text-sm text-muted" style="margin:-4px 0 10px">Valor do plano: ${moeda(a.preco_plano)}. Mude só para quem tem condição especial.</p>
      ${a.personalizado ? `<label class="v15-check"><input type="checkbox" id="caVolta"> Voltar para o valor do plano (${moeda(a.preco_plano)})</label>` : ''}
      <div class="campo"><label for="caMot">Motivo (fica no histórico)</label><input id="caMot" maxlength="120" placeholder="Ex.: combinado com o Thiago"></div>
      ${a.tem_asaas ? '<p class="text-sm text-muted" style="margin-bottom:10px">A cobrança automática do Asaas é atualizada junto.</p>' : ''}
      <button class="btn-modal primario" id="caOk" onclick="CLUBE.confirmarAlterar('${id}')"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async confirmarAlterar(id){
    const a = C.assinantes.find(x => x.id === id), venc = document.getElementById('caVenc').value || null;
    const volta = !!(document.getElementById('caVolta') || {}).checked, v = V15.numBR(document.getElementById('caValor').value);
    const r = await acao('clube_alterar', { p_assinatura: id, p_vencimento: venc && venc !== a.proximo_vencimento ? venc : null,
      p_valor: !volta && Number.isFinite(v) && Math.abs(v - num(a.preco)) > 0.001 ? v : null, p_voltar_valor_plano: volta,
      p_motivo: document.getElementById('caMot').value }, document.getElementById('caOk'), 'Assinatura alterada.');
    if (r) { await sincronizar(id, r); fechar(); navegar('planos', { aba: 'assinantes' }); }
  },
  filtrar(t){
    const q = t.trim().toLowerCase(), f = FORMA;
    document.getElementById('clLista').innerHTML = C.assinantes.filter(a => (f === 'todos' || formaPag(a) === f) && (!q || a.cliente.toLowerCase().includes(q) || a.plano.toLowerCase().includes(q))).map(linhaAssinante).join('') || vazio('Ninguém com esse nome.');
  },
  porForma(f){ FORMA = f; navegar('planos', { aba: 'assinantes' }); },
  dia(iso){
    const v = C.calendario.find(x => x.data === iso); if (!v) return;
    janela(`<i class="bi bi-calendar-event"></i> ${V15.dataLonga(iso)}`, `<p class="text-sm" style="margin-bottom:8px">${v.qtd} mensalidade(s) · ${moeda(v.valor)}</p>
      ${v.nomes.map(n => `<div class="v14-linha"><div><strong>${esc(n)}</strong></div></div>`).join('')}`);
  },
  async statusAsaas(){
    const el = document.getElementById('clStatusAsaas'); if (!el) return;
    const r = await funcao('asaas', { acao: 'status' }).catch(() => null);
    ASAAS = r;
    el.innerHTML = r && r.configurado ? `<span class="badge verde"><i class="bi bi-check2"></i> Asaas configurado · ${r.ambiente === 'producao' ? 'conta de verdade' : 'modo de teste (sandbox)'}</span>`
      : `<span class="badge amarelo">Asaas ainda não configurado</span> <small>Veja o passo a passo no LEIA-ME da versão 15.</small>`;
  },
  async salvarTol(btn){
    const v = parseInt(document.getElementById('ajTol').value, 10);
    if (!(v >= 0 && v <= 30)) return DB.toast('Escolha de 0 a 30 dias.', 'aviso');
    if (await acao('ajustes_salvar', { p_dados: { tolerancia_plano: v } }, btn, 'Prazo salvo.')) navegar('planos', { aba: 'ajustes' });
  },
  async salvarAsaas(el){ await acao('ajustes_salvar', { p_dados: { asaas_ativo: el.checked } }, null, el.checked ? 'Cobrança automática ligada.' : 'Cobrança automática desligada.'); C.asaas_ativo = el.checked; },

  acoes(id){
    const a = C.assinantes.find(x => x.id === id); if (!a) return;
    const [cor, txt] = situacao(a);
    const b = (ic, t, fn, cls = '') => `<button class="v14-escolha ${cls}" onclick="${fn}"><i class="bi ${ic}"></i><span>${t}</span><i class="bi bi-chevron-right"></i></button>`;
    const itens = [b('bi-person-vcard', 'Ver detalhes, pagamentos e histórico', `CLUBE.detalhes('${id}')`)];
    if (a.cobranca === 'permuta') {
      itens.push(b('bi-calendar-check', 'Acabou a permuta: escolher plano e 1ª mensalidade', `CLUBE.fimPermuta('${id}')`));
      itens.push(b('bi-x-circle', 'Encerrar a permuta sem plano', `CLUBE.encerrarPermuta('${id}', this)`, 'perigo'));
      return janela(`<i class="bi bi-arrow-left-right"></i> ${esc(a.cliente)}`, `<p style="margin-bottom:12px"><span class="badge verde">Permuta · sem mensalidade</span></p>
        <p class="text-sm text-muted" style="margin-bottom:12px">Troca de serviço com a barbearia${a.permuta_detalhe ? ': ' + esc(a.permuta_detalhe) : ''}. Ele não aparece na cobrança.${a.permuta_ate ? ` Vale até <b>${dataBR(a.permuta_ate)}</b>; no dia seguinte volta a pagar sozinho.` : ' Quando ele for começar a pagar, escolha o plano e o dia da 1ª mensalidade.'}</p>
        ${b('bi-pencil', 'Mudar o prazo da permuta', `CLUBE.novaPermuta('${a.cliente_id}')`)}${itens.join('')}`);
    }
    if (a.status !== 'pausado') itens.push(b('bi-cash-coin', a.status === 'aguardando_pagamento' ? 'Receber 1ª mensalidade' : 'Receber mensalidade', `CLUBE.receber('${id}')`));
    if (a.asaas_link) itens.push(b('bi-link-45deg', 'Mandar link de pagamento', `CLUBE.link('${id}')`));
    if (!a.tem_asaas && C.asaas_ativo && ['ativo', 'aguardando_pagamento'].includes(a.status)) itens.push(b('bi-arrow-repeat', 'Passar para cobrança automática', `CLUBE.formAsaas('${id}')`));
    if (['ativo', 'aguardando_pagamento', 'pausado'].includes(a.status) && !a.cancelar_no_fim) {
      itens.push(b('bi-arrow-left-right', 'Trocar de plano', `CLUBE.trocar('${id}')`));
      if (Equipe.podeEditar !== false) itens.push(b('bi-calendar2-week', 'Mudar vencimento ou dar valor especial', `CLUBE.alterar('${id}')`));
      if (Equipe.podeEditar !== false) itens.push(b('bi-sliders', 'Regras deste assinante e quem mais pode usar', `CLUBE.regras('${id}')`));
    }
    if (a.status === 'ativo' && !a.tem_asaas && !a.cancelar_no_fim) itens.push(b('bi-pause-circle', 'Pausar (viagem, saúde)', `CLUBE.pausar('${id}')`));
    if (a.status === 'pausado') itens.push(b('bi-play-circle', 'Retomar o plano', `CLUBE.retomar('${id}', this)`));
    if (a.cancelar_no_fim && !a.tem_asaas) itens.push(b('bi-heart', 'Ele ficou — desistir do cancelamento', `CLUBE.manter('${id}', this)`));
    if (!a.cancelar_no_fim || a.status !== 'ativo') itens.push(b('bi-x-circle', 'Cancelar plano', `CLUBE.cancelar('${id}')`, 'perigo'));
    janela(`<i class="bi bi-gem"></i> ${esc(a.cliente)}`, `<p class="text-sm" style="margin-bottom:4px">${esc(a.plano)} · ${moeda(a.preco)}/${V15.per(a.periodo)}</p>
      <p style="margin-bottom:12px"><span class="badge ${cor}">${txt}</span> ${tagCobranca(a)}</p>
      ${a.motivo ? `<p class="text-sm text-muted" style="margin-bottom:10px">Motivo informado: ${esc(a.motivo)}</p>` : ''}
      ${itens.join('')}`);
  },
  receber(id){
    const a = C.assinantes.find(x => x.id === id);
    janela('<i class="bi bi-cash-coin" style="color:var(--verde)"></i> Receber mensalidade', `
      <p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · ${esc(a.plano)} · <b>${moeda(a.preco)}</b></p>
      ${a.cobranca === 'asaas' ? '<p class="v14-alerta"><i class="bi bi-info-circle"></i> Este plano é cobrado pelo Asaas. Se ele pagou lá e não entrou sozinho no financeiro, escolha <b>Asaas</b> abaixo.</p>' : ''}
      <div class="campo"><label for="crForma">Como pagou</label><select id="crForma">${(a.cobranca === 'asaas' ? '<option value="asaas">Asaas · pagou pelo app (cartão/Pix do Asaas)</option>' : '') + ['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<option value="${f}">${FORMAS[f]}</option>`).join('') + (a.cobranca === 'asaas' ? '' : '<option value="asaas">Asaas · pagou pelo app (cartão/Pix do Asaas)</option>') + '<option value="cashpag">CashPag · cartão no CashBarber</option>'}</select></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">Pix, dinheiro e cartão da maquininha entram no caixa aberto. <b>Asaas</b> e <b>CashPag</b> entram só no financeiro (o dinheiro está lá, não na gaveta). Confira o pagamento antes de confirmar.</p>
      <button class="btn-modal primario" id="crOk" onclick="CLUBE.confirmarReceber('${id}')"><i class="bi bi-check2"></i> Confirmar recebimento</button>`);
  },
  async confirmarReceber(id){
    const r = await acao('clube_receber', { p_assinatura: id, p_forma: document.getElementById('crForma').value }, document.getElementById('crOk'));
    if (r) { DB.toast(`Recebido. Plano liberado até ${dataBR(r.proximo_vencimento)}.`, 'sucesso'); fechar(); navegar('planos', { aba: 'receber' }); }
  },
  link(id){
    const a = C.assinantes.find(x => x.id === id);
    janela('<i class="bi bi-link-45deg"></i> Link de pagamento', `<p class="text-sm" style="margin-bottom:10px">Link seguro do Asaas. O cliente escolhe Pix ou cartão.</p>
      <div class="pix-cola v15-link"><code>${esc(a.asaas_link)}</code></div>
      <a class="btn-modal primario" style="display:flex;justify-content:center;gap:6px;text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(msgLembrete(a), a.whatsapp)}"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a>
      <button class="btn-modal secundario" style="margin-top:8px" onclick="navigator.clipboard.writeText('${esc(a.asaas_link)}').then(()=>DB.toast('Link copiado','sucesso'))"><i class="bi bi-copy"></i> Copiar link</button>`);
  },
  pausar(id){
    janela('<i class="bi bi-pause-circle"></i> Pausar plano', `<p class="text-sm" style="margin-bottom:10px">Os dias parados voltam para o cliente quando o plano for retomado. Enquanto estiver pausado, o plano não vale na agenda.</p>
      <div class="campo"><label for="cpMot">Motivo (opcional)</label><input id="cpMot" maxlength="120" placeholder="Ex.: viagem a trabalho"></div>
      <button class="btn-modal primario" id="cpOk" onclick="CLUBE.confirmarPausa('${id}')"><i class="bi bi-pause"></i> Pausar</button>`);
  },
  async confirmarPausa(id){
    if (await acao('clube_pausar', { p_assinatura: id, p_motivo: document.getElementById('cpMot').value }, document.getElementById('cpOk'), 'Plano pausado.')) { fechar(); navegar('planos'); }
  },
  async retomar(id, btn){
    const r = await acao('clube_retomar', { p_assinatura: id }, btn);
    if (r) { DB.toast('Plano retomado' + (r.proximo_vencimento ? ` · vence em ${dataBR(r.proximo_vencimento)}` : '') + '.', 'sucesso'); fechar(); navegar('planos'); }
  },
  async manter(id, btn){ if (await acao('clube_manter', { p_assinatura: id }, btn, 'Que bom! O plano continua.')) { fechar(); navegar('planos', { aba: 'sair' }); } },
  cancelar(id){
    const a = C.assinantes.find(x => x.id === id);
    const temMes = a.status === 'ativo' && a.proximo_vencimento && a.proximo_vencimento >= C.hoje;
    janela('<i class="bi bi-x-circle" style="color:var(--vermelho)"></i> Cancelar plano', `
      <p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · ${esc(a.plano)}</p>
      <div class="campo"><label for="ccMot">Por que está saindo?</label><select id="ccMot">${['Mudou de cidade', 'Preço', 'Não estava usando', 'Insatisfeito com o atendimento', 'Questão financeira', 'Outro'].map(m => `<option>${m}</option>`).join('')}</select></div>
      ${temMes ? `<label class="v15-check"><input type="checkbox" id="ccAgora"> Cancelar agora (sem esperar o fim do mês pago, ${dataBR(a.proximo_vencimento)})</label>` : ''}
      ${a.tem_asaas ? '<p class="text-sm text-muted" style="margin-bottom:10px">A cobrança automática no Asaas também será cancelada.</p>' : ''}
      <button class="btn-modal perigo" id="ccOk" onclick="CLUBE.confirmarCancelar('${id}')"><i class="bi bi-x-lg"></i> Confirmar cancelamento</button>`);
  },
  async confirmarCancelar(id){
    const a = C.assinantes.find(x => x.id === id), agora = !!(document.getElementById('ccAgora') || {}).checked, mot = document.getElementById('ccMot').value;
    const btn = document.getElementById('ccOk');
    const r = a.tem_asaas ? await funcao('asaas', { acao: 'cancelar', assinatura_id: id, agora, motivo: mot }, btn)
                          : await acao('clube_cancelar', { p_assinatura: id, p_agora: agora, p_motivo: mot }, btn);
    if (!r) return;
    if (r.aviso) DB.toast(r.aviso, 'aviso', 7000);
    DB.toast(r.ate ? `Plano vale até ${dataBR(r.ate)} e depois encerra.` : 'Plano cancelado.', 'sucesso');
    fechar(); navegar('planos');
  },

  /* ───────── v87 · cadastrar permuta ───────── */
  async novaPermuta(clienteId){
    if (!CLIENTES) {
      try { const { data, error } = await (await Equipe.sb()).from('clientes').select('id,nome,whatsapp').order('nome').limit(3000); if (error) throw error; CLIENTES = data; }
      catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    }
    CLUBE._com = new Set();
    const hoje = new Date(), fimMes = (m) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + m + 1, 0); return d.toISOString().slice(0, 10); };
    janela('<i class="bi bi-arrow-left-right"></i> Cadastrar permuta', `
      <p class="text-sm text-muted" style="margin-bottom:10px">Troca de serviço: o cliente usa o plano sem pagar mensalidade. Se ele já tem plano, o plano dele fica guardado e volta sozinho quando a permuta acabar.</p>
      <div class="campo"><label for="cvBusca">Cliente</label><input id="cvBusca" placeholder="Digite o nome ou WhatsApp" oninput="CLUBE.buscarCliente(this.value)" autocomplete="off"></div>
      <input type="hidden" id="cvCliente"><div id="cvClientes" class="v15-opcoes"></div>
      <div class="campo"><label for="pmAte">Até quando vale a permuta</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
          <button type="button" class="btn-topo" onclick="document.getElementById('pmAte').value=''">Sem prazo</button>
          <button type="button" class="btn-topo" onclick="document.getElementById('pmAte').value='${fimMes(0)}'">Até o fim deste mês</button>
          <button type="button" class="btn-topo" onclick="document.getElementById('pmAte').value='${fimMes(1)}'">Até o fim do próximo mês</button></div>
        <input type="date" id="pmAte"><small class="text-muted">Último dia da permuta. No dia seguinte ele volta a pagar sozinho (a 1ª mensalidade vence nesse dia).</small></div>
      <div class="campo"><label for="pmVolta">Depois volta para qual plano</label><select id="pmVolta"><option value="">O plano que ele já tem (ou nenhum)</option>${opPlanos()}</select></div>
      <div class="campo"><label for="pmDet">O que é a troca <span class="text-muted">(opcional)</span></label><input id="pmDet" maxlength="200" placeholder="Ex.: vídeo do anúncio, fotos para o Instagram, serviço de elétrica"></div>
      <button class="btn-modal primario" id="pmOk" onclick="CLUBE.salvarPermuta()"><i class="bi bi-check2"></i> Cadastrar permuta</button>`);
    if (clienteId) CLUBE.escolher(clienteId);
  },
  async salvarPermuta(){
    const cli = document.getElementById('cvCliente').value;
    if (!cli) return DB.toast('Escolha o cliente na lista.', 'aviso');
    const r = await acao('permuta_criar', { p_cliente: cli, p_ate: document.getElementById('pmAte').value || null, p_volta: document.getElementById('pmVolta').value || null,
      p_detalhe: document.getElementById('pmDet').value.trim() || null }, document.getElementById('pmOk'));
    if (r) { DB.toast('Permuta cadastrada. Ele não aparece na cobrança enquanto durar.', 'sucesso'); fechar(); navegar('planos', { aba: 'assinantes' }); }
  },
  /* ───────── vender plano ───────── */
  async vender(){
    if (!C || !todosPlanos().length) return DB.toast('Cadastre os planos primeiro em Cadastros.', 'aviso');
    if (!CLIENTES) {
      try { const { data, error } = await (await Equipe.sb()).from('clientes').select('id,nome,whatsapp').order('nome').limit(3000); if (error) throw error; CLIENTES = data; }
      catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    }
    const com = new Set(C.assinantes.map(a => a.cliente_id));
    janela('<i class="bi bi-gem"></i> Vender plano', `
      <div class="campo"><label for="cvBusca">Cliente</label><input id="cvBusca" placeholder="Digite o nome ou WhatsApp" oninput="CLUBE.buscarCliente(this.value)" autocomplete="off"></div>
      <input type="hidden" id="cvCliente"><div id="cvClientes" class="v15-opcoes"></div>
      <div class="campo"><label for="cvPlano">Plano</label><select id="cvPlano" onchange="CLUBE.trocaPlanoVenda()">${opPlanos()}</select></div>
      <div class="campo"><label for="cvPer">Período</label><select id="cvPer"></select></div>
      <div class="campo"><label>Como vai cobrar</label><div class="v15-radios">
        ${C.asaas_ativo ? `<label><input type="radio" name="cvCob" value="asaas" checked onchange="CLUBE.trocaCob()"><span><b>Automático (Asaas)</b><small>cobra todo mês sozinho, Pix ou cartão</small></span></label>` : ''}
        <label><input type="radio" name="cvCob" value="balcao" ${C.asaas_ativo ? '' : 'checked'} onchange="CLUBE.trocaCob()"><span><b>Pagou agora no balcão</b><small>já libera o plano e entra no caixa</small></span></label>
        <label><input type="radio" name="cvCob" value="pix_manual" onchange="CLUBE.trocaCob()"><span><b>Pix manual</b><small>o cliente paga pelo QR do app e você confirma</small></span></label></div></div>
      <div id="cvExtra"></div>
      <button class="btn-modal primario" id="cvOk" onclick="CLUBE.confirmarVenda()"><i class="bi bi-check2"></i> Vender</button>`);
    CLUBE._com = com; CLUBE.trocaCob(); CLUBE.trocaPlanoVenda(); setTimeout(() => document.getElementById('cvBusca').focus(), 60);
  },
  trocaPlanoVenda(){
    const pl = todosPlanos().find(x => x.id === document.getElementById('cvPlano').value), pp = (pl && pl.precos_periodo) || {};
    const nomes = { 1: 'Mensal', 2: 'Bimestral', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };
    document.getElementById('cvPer').innerHTML = `<option value="1">Mensal · ${moeda(pl ? pl.preco : 0)}/mês</option>`
      + [2, 3, 6, 12].filter(n => pp[n] != null).map(n => `<option value="${n}">${nomes[n]} · ${moeda(pp[n])} (${moeda(pp[n] / n)}/mês)</option>`).join('');
  },
  buscarCliente(t){
    const q = t.trim().toLowerCase(), d = q.replace(/\D/g, ''), el = document.getElementById('cvClientes');
    document.getElementById('cvCliente').value = '';
    if (q.length < 2) { el.innerHTML = ''; return; }
    const l = CLIENTES.filter(c => c.nome.toLowerCase().includes(q) || (d.length >= 4 && String(c.whatsapp || '').includes(d))).slice(0, 6);
    el.innerHTML = l.map(c => `<button type="button" ${CLUBE._com.has(c.id) ? 'disabled title="Já tem plano"' : ''} onclick="CLUBE.escolher('${c.id}')">${esc(c.nome)}<small>${esc(c.whatsapp || '')}${CLUBE._com.has(c.id) ? ' · já tem plano' : ''}</small></button>`).join('')
      || '<p class="text-sm text-muted">Ninguém encontrado. Cadastre o cliente em Clientes.</p>';
  },
  escolher(id){
    const c = CLIENTES.find(x => x.id === id);
    document.getElementById('cvCliente').value = id; document.getElementById('cvBusca').value = c.nome;
    document.getElementById('cvClientes').innerHTML = '';
  },
  trocaCob(){
    const v = (document.querySelector('input[name="cvCob"]:checked') || {}).value, el = document.getElementById('cvExtra');
    if (v === 'balcao') el.innerHTML = `<div class="campo"><label for="cvForma">Forma de pagamento</label><select id="cvForma">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<option value="${f}">${FORMAS[f]}</option>`).join('')}</select></div>`;
    else if (v === 'asaas') el.innerHTML = `<div class="campo-row"><div class="campo"><label for="cvCpf">CPF do cliente</label><input id="cvCpf" inputmode="numeric" maxlength="18" placeholder="só para emitir a cobrança"></div>
        <div class="campo"><label for="cvFormaA">Cobrar por</label><select id="cvFormaA"><option value="UNDEFINED">Cliente escolhe</option><option value="PIX">Pix (Automático)</option><option value="CREDIT_CARD">Cartão de crédito</option></select></div></div>
        <p class="text-sm text-muted" style="margin-bottom:10px">O CPF vai direto para o Asaas e não fica guardado no painel. Se o cliente já foi cobrado pelo Asaas antes, pode deixar em branco.</p>`;
    else el.innerHTML = '<p class="text-sm text-muted" style="margin-bottom:10px">O plano fica aguardando o primeiro Pix. Sem pagamento em 7 dias, a vaga é liberada.</p>';
  },
  async confirmarVenda(){
    const cli = document.getElementById('cvCliente').value, plano = document.getElementById('cvPlano').value;
    const cob = (document.querySelector('input[name="cvCob"]:checked') || {}).value, btn = document.getElementById('cvOk');
    if (!cli) return DB.toast('Escolha o cliente na lista.', 'aviso');
    const r = await acao('clube_vender', { p_cliente: cli, p_plano: plano, p_cobranca: cob, p_forma: cob === 'balcao' ? document.getElementById('cvForma').value : null,
      p_periodo: Number(document.getElementById('cvPer').value) || 1 }, btn);
    if (!r) return;
    if (cob !== 'asaas') { DB.toast(r.status === 'ativo' ? `Plano vendido! Vale até ${dataBR(r.proximo_vencimento)}.` : 'Plano criado. Aguardando o primeiro Pix.', 'sucesso'); fechar(); return navegar('planos'); }
    btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Criando cobrança no Asaas…';
    const s = await funcao('asaas', { acao: 'assinar', assinatura_id: r.assinatura_id, cpf: document.getElementById('cvCpf').value, forma: document.getElementById('cvFormaA').value });
    if (!s) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check2"></i> Vender'; DB.toast('O plano foi criado, mas a cobrança no Asaas não. Tente de novo pelo menu do assinante ou venda como Pix manual.', 'aviso', 8000); return; }
    await CLUBE._depoisAsaas(r.assinatura_id, s);
  },
  formAsaas(id){
    const a = C.assinantes.find(x => x.id === id);
    janela('<i class="bi bi-arrow-repeat"></i> Cobrança automática', `<p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · ${esc(a.plano)} · ${moeda(a.preco)}/${V15.per(a.periodo)}</p>
      ${a.status === 'ativo' ? `<p class="text-sm" style="margin-bottom:10px">A primeira cobrança automática será no próximo vencimento, <b>${dataBR(a.proximo_vencimento)}</b>.</p>` : ''}
      <div class="campo-row"><div class="campo"><label for="cvCpf">CPF do cliente</label><input id="cvCpf" inputmode="numeric" maxlength="18"></div>
        <div class="campo"><label for="cvFormaA">Cobrar por</label><select id="cvFormaA"><option value="UNDEFINED">Cliente escolhe</option><option value="PIX">Pix (Automático)</option><option value="CREDIT_CARD">Cartão de crédito</option></select></div></div>
      <button class="btn-modal primario" id="caOk" onclick="CLUBE.confirmarAsaas('${id}')"><i class="bi bi-check2"></i> Criar cobrança automática</button>`);
  },
  async confirmarAsaas(id){
    const s = await funcao('asaas', { acao: 'assinar', assinatura_id: id, cpf: document.getElementById('cvCpf').value, forma: document.getElementById('cvFormaA').value }, document.getElementById('caOk'));
    if (s) await CLUBE._depoisAsaas(id, s);
  },
  async _depoisAsaas(id, s){
    await navegar('planos');
    const a = (C.assinantes || []).find(x => x.id === id) || {};
    janela('<i class="bi bi-check2-circle" style="color:var(--verde)"></i> Cobrança criada', `
      <p style="margin-bottom:10px">Mande o link para <b>${esc(a.cliente || 'o cliente')}</b>. Ao pagar com Pix ou cartão, os próximos meses são cobrados sozinhos.</p>
      ${s.link ? `<div class="pix-cola v15-link"><code>${esc(s.link)}</code></div>
      <a class="btn-modal primario" style="display:flex;justify-content:center;gap:6px;text-decoration:none" target="_blank" rel="noopener"
         href="${DB.linkWa(`Oi, ${primeiro(a.cliente)}! Seja bem-vindo ao ${a.plano || 'Clube Gold'}. Para ativar, é só pagar por este link seguro (Pix ou cartão): ${s.link}\nDeus abençoe!`, a.whatsapp)}"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a>`
      : '<p class="text-sm text-muted">O link aparece aqui em instantes, quando o Asaas avisar. Abra o assinante de novo em alguns segundos.</p>'}`);
  },
};
})();
