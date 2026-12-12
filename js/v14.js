/* ═══════════════════════════════════════════════
   v14.js · Thiago Prado Barbearia · versão 14 (fase 1)
   • Palavra do dia no Início e tela "Palavra do dia" (semana)
   • Caixa ligado ao banco: abrir, entrada, saída, fechar com
     conferência da gaveta, histórico
   • Início com "Como está a casa" e "Cuidar hoje" (dados reais)
   • Botão "Fechar atendimento" do topo: escolhe o horário de hoje
     e abre o fechamento completo (serviço, desconto, produtos)
   • Tema escuro (preto e dourado) com botão claro/escuro
   No modo demonstração, só a palavra do dia e o tema funcionam.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const esc = DB.esc, moeda = DB.moeda;
const REAL = !CONFIG.MODO_DEMO;
const FORMAS = { dinheiro:'Dinheiro', pix:'Pix', cartao_credito:'Crédito', cartao_debito:'Débito' };
const numBR = v => Number(String(v || '0').replace(/\./g, '').replace(',', '.'));
const sb = () => Equipe.sb();

Object.assign(TITULOS, { caixa:'Caixa', palavra:'Palavra do dia', inicio:'Início', planos:'Clube Gold', personalizar:'A Barbearia' });

/* ───────── tema claro / escuro ───────── */
window.trocarTemaPainel = function(){
  const novo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  document.documentElement.dataset.tema = novo;
  try { localStorage.setItem('tp_tema_painel', novo); } catch(e){}
};

/* ───────── palavra do dia ───────── */
function bannerPalavra(){
  const p = palavraDoDia();
  const texto = `📖 Palavra do dia\n\n“${p.texto}”\n${p.ref}\n\n${p.reflexao}`;
  return `
<section class="v14-palavra" aria-label="Palavra do dia">
  <span class="v14-tag"><i class="bi bi-book"></i> Palavra do dia</span>
  <blockquote>“${esc(p.texto)}”</blockquote>
  <cite>${esc(p.ref)}</cite>
  <p>${esc(p.reflexao)}</p>
  <div class="v14-acoes">
    <a class="v14-btn claro" href="${DB.linkWa(texto, '')}" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Mandar para a equipe</a>
    <button class="v14-btn" onclick="navegar('palavra')">Palavra da semana</button>
  </div>
</section>`;
}
TELAS.palavra = ()=>{
  const dias = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { d, p: palavraDoDia(d) }; });
  return `${bannerPalavra()}
<div class="section-box">
  <div class="box-tit"><i class="bi bi-calendar-week"></i> Palavra da semana</div>
  ${dias.map(({d, p}, i) => `<div class="v14-semana"><b>${i === 0 ? 'Hoje' : d.toLocaleDateString('pt-BR', {weekday:'short', day:'numeric'})}</b>
    <div><strong>${esc(p.ref)}</strong><span>${esc(p.texto)}</span></div></div>`).join('')}
  <p class="text-sm text-muted" style="margin-top:10px">A mesma palavra aparece no topo do app de agendamento. Muda sozinha todo dia.</p>
</div>`;
};

/* ───────── Início ───────── */
const inicioDemo = TELAS.inicio;
TELAS.inicio = (p) => {
  if (!REAL) return bannerPalavra() + inicioDemo(p);
  return (async () => {
    let d;
    let pace = null;
    try { const c = await sb(); const [r, rp] = await Promise.all([c.rpc('painel_inicio'), c.rpc('painel_pace')]); if (r.error) throw r.error; d = r.data; pace = rp.error ? null : rp.data; }
    catch(e){ return bannerPalavra() + `<div class="section-box">Não foi possível carregar os números agora. ${esc(e.message || '')}</div>`; }
    const hora = new Date().getHours(), oi = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const nome = (document.getElementById('userNome') || {}).textContent || '';
    const dif = d.faturamento_mes_passado > 0 ? (d.faturamento_mes - d.faturamento_mes_passado) / d.faturamento_mes_passado * 100 : null;
    const ticket = d.atendimentos_mes ? d.faturamento_mes / d.atendimentos_mes : 0;
    const bloco = (ico, cor, tit, sub, itens, rodape) => `
      <div class="v14-bloco"><div class="v14-bloco-topo"><i class="bi ${ico} ${cor}"></i><div><strong>${tit}</strong><span>${sub}</span></div><b class="${cor}">${itens.length}</b></div>
        ${itens.length ? itens.join('') : '<p class="text-sm text-muted"><i class="bi bi-check2-circle"></i> Tudo em dia.</p>'}${rodape || ''}</div>`;
    const linha = (nome, sub, dir='') => `<div class="v14-linha"><div><strong>${esc(nome)}</strong><span>${sub}</span></div>${dir}</div>`;
    const wa = (num, msg) => num ? `<a class="v14-wa" href="${DB.linkWa(msg, num)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="bi bi-whatsapp"></i></a>` : '';
    const cuidar = [];
    if (!d.caixa_aberto) cuidar.push(`<div class="v14-alerta"><i class="bi bi-cash-coin"></i> O caixa ainda não foi aberto hoje. <a href="#" onclick="event.preventDefault();navegar('caixa')">Abrir caixa</a></div>`);
    if (d.abertos_outros_dias) cuidar.push(`<div class="v14-alerta"><i class="bi bi-hourglass-split"></i> ${d.abertos_outros_dias} atendimento(s) de dias anteriores sem fechar. <a href="#" onclick="event.preventDefault();navegar('agenda')">Ver na agenda</a></div>`);
    return `${bannerPalavra()}
<div class="v14-ola"><h1>${oi}${nome ? ', ' + esc(nome.split(' ')[0]) : ''}</h1><span>${new Date().toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'})}</span></div>
${cuidar.join('')}
<div class="v14-secao"><span class="ponto"></span><strong>Como está a casa</strong><span>o que entrou e como está a agenda</span></div>
${pace && pace.meta ? (() => {
  const pc = Math.min(pace.entrou / pace.meta * 100, 100), pa = Math.min(pace.assinaturas_a_cair / pace.meta * 100, 100 - pc);
  const f = pace.fechamento, cor = x => x >= pace.meta ? 'verde' : 'vermelho', pct = x => Math.round(x / pace.meta * 100) + '%';
  return `<div class="v24-pace"><div class="v24-pace-topo"><span><i class="bi bi-speedometer2"></i> Ritmo da meta do mês</span><a href="#" onclick="event.preventDefault();navegar('meta')">Ver meta <i class="bi bi-chevron-right"></i></a></div>
  <div class="v24-pace-num"><b>${moeda(pace.entrou)}</b><span>entrou no mês, de ${moeda(pace.meta)} · <strong>${Math.round(pace.entrou / pace.meta * 100)}%</strong> da meta</span></div>
  <div class="v24-barra"><i class="a" style="width:${pc}%"></i><i class="b" style="width:${pa}%"></i></div>
  <div class="v24-leg"><span>Assinaturas <b>${moeda(pace.assinaturas)}</b></span><span>Atendimentos e produtos <b>${moeda(pace.comandas)}</b></span><span>Assinaturas que ainda caem <b>${moeda(pace.assinaturas_a_cair)}</b></span></div>
  <div class="v24-pace-grade">
    <div><small>Precisa por dia</small><b>${moeda(pace.precisa_por_dia)}</b><em>${pace.dias_abertos_restantes} dia(s) aberto(s) até o fim do mês</em></div>
    <div><small>Média por dia</small><b>${moeda(pace.media_por_dia)}</b><em>em atendimentos, até ontem</em></div>
    <div><small>Se o ritmo continuar</small><b class="${cor(f.provavel)}">${moeda(f.provavel)}</b><em>${pct(f.pessimista)} a ${pct(f.otimista)} da meta</em></div>
  </div></div>`; })() : ''}
${d.meta ? `<a href="#" class="v15-meta-mini" onclick="event.preventDefault();navegar('meta')"><span><i class="bi bi-bullseye"></i> Meta do mês</span>
  <div class="v14-barra"><i style="width:${Math.min(d.faturamento_mes / d.meta.valor * 100, 100)}%"></i></div>
  <b>${Math.round(d.faturamento_mes / d.meta.valor * 100)}% de ${moeda(d.meta.valor)}</b></a>` : ''}
<div class="v14-kpis">
  <div class="v14-kpi"><span>Faturamento do mês</span><b>${moeda(d.faturamento_mes)}</b>
    <small>${dif === null ? 'primeiro mês com dados' : `${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif).toFixed(1).replace('.', ',')}% sobre o mês passado`}</small>
    <small>Hoje: ${moeda(d.faturamento_hoje)} · no ano: ${moeda(d.faturamento_ano)}</small></div>
  <div class="v14-kpi"><span>Ocupação da agenda</span><b>${String(d.ocupacao).replace('.', ',')}%</b>
    <div class="v14-barra"><i style="width:${Math.min(d.ocupacao, 100)}%"></i></div><small>${d.agenda_hoje} horário(s) hoje</small></div>
  <div class="v14-kpi"><span>Clube Gold</span><b>${d.planos_ativos} ${d.planos_ativos === 1 ? 'assinante' : 'assinantes'}</b>
    <small>▲ ${d.planos_vendidos_mes} novos · ▼ ${d.planos_cancelados_mes} cancelados no mês</small><small>${moeda(d.mensalidade_planos)} por mês</small></div>
  <div class="v14-kpi"><span>Ticket médio</span><b>${moeda(ticket)}</b>
    <small>${d.atendimentos_mes} atendimentos · ${d.clientes_mes} clientes</small><small>${d.clientes_novos_mes} clientes novos no mês</small></div>
</div>
<div class="v14-secao"><span class="ponto vermelho"></span><strong>Cuidar hoje</strong><span>o que precisa da sua atenção</span></div>
<div class="v14-blocos">
  ${bloco('bi-qr-code', 'ouro', 'Pix de plano para conferir', 'o cliente disse que pagou',
     d.pix_conferir.slice(0, 4).map(x => linha(x.cliente, `${esc(x.plano)} · ${moeda(x.valor)}`)),
     d.pix_conferir.length ? `<a class="v14-link" href="#" onclick="event.preventDefault();navegar('planos',{aba:'receber'})">Conferir no Clube Gold <i class="bi bi-chevron-right"></i></a>` : '')}
  ${bloco('bi-hourglass', 'amarelo', 'Mensalidade em aberto', 'venceu e ainda não foi paga',
     d.mensalidade_aberta.slice(0, 4).map(x => linha(x.cliente, `${esc(x.plano)} · venceu há ${x.dias} dia(s)`,
       wa(x.whatsapp, `Oi, ${String(x.cliente).split(' ')[0]}! Passando para lembrar com carinho da mensalidade do seu ${x.plano}. Qualquer coisa, estamos aqui. Deus abençoe!`))))}
  ${d.contas_hoje ? bloco('bi-receipt', 'vermelho', 'Contas para hoje', 'vencem hoje ou já venceram',
     d.contas_hoje.slice(0, 4).map(x => linha(x.descricao, `${x.tipo === 'saida' ? 'pagar' : 'receber'} ${moeda(x.valor)} · ${new Date(x.vencimento + 'T12:00:00').toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'})}`)),
     d.contas_hoje.length ? `<a class="v14-link" href="#" onclick="event.preventDefault();navegar('contas')">Ver contas <i class="bi bi-chevron-right"></i></a>` : '') : ''}
  ${d.pensando_sair ? bloco('bi-heart', 'amarelo', 'Pensando em sair', 'pediram para cancelar o plano', [`<p class="text-sm">${d.pensando_sair} assinante(s). Uma conversa pode mudar tudo.</p>`],
     `<a class="v14-link" href="#" onclick="event.preventDefault();navegar('planos',{aba:'sair'})">Ver no Clube Gold <i class="bi bi-chevron-right"></i></a>`) : ''}
  ${bloco('bi-box-seam', 'vermelho', 'Estoque mínimo', 'repor antes de faltar',
     d.estoque_minimo.slice(0, 4).map(x => linha(x.nome, `tem ${Number(x.atual)} · mínimo ${Number(x.minimo)}`)),
     d.estoque_minimo.length ? `<a class="v14-link" href="#" onclick="event.preventDefault();navegar('estoque')">Ver estoque <i class="bi bi-chevron-right"></i></a>` : '')}
  ${bloco('bi-gift', 'verde', 'Aniversariantes de hoje', 'mande um abraço',
     d.aniversariantes_hoje.map(x => linha(x.nome, 'faz aniversário hoje',
       wa(x.whatsapp, `Feliz aniversário, ${String(x.nome).split(' ')[0]}! Que Deus abençoe seu novo ano. Um abraço de toda a equipe da barbearia!`))))}
</div>`;
  })();
};

/* ───────── Caixa ───────── */
let CX = null;
TELAS.caixa = () => {
  if (!REAL) return `${bannerPalavra()}<div class="section-box">No modo demonstração o caixa não grava. Entre com o login da barbearia para usar o caixa de verdade.</div>`;
  return (async () => {
    try { const r = await (await sb()).rpc('caixa_atual'); if (r.error) throw r.error; CX = r.data; }
    catch(e){ return `<div class="section-box">Não foi possível abrir o caixa. ${esc(e.message || '')}<br><small>Confira se o SQL da versão 14 já foi rodado.</small></div>`; }
    const quando = t => new Date(t).toLocaleString('pt-BR', {weekday:'short', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
    const hist = CX.anteriores.length ? CX.anteriores.map(c => {
      const dif = Number(c.diferenca || 0);
      return `<div class="v14-linha"><div><strong>${quando(c.aberto_em)}</strong><span>entrou ${moeda(c.entrou)} · na gaveta ${moeda(c.contado)}</span></div>
        <span class="badge ${dif === 0 ? 'verde' : dif < 0 ? 'vermelho' : 'amarelo'}">${dif === 0 ? 'Bateu' : dif < 0 ? 'Faltou ' + moeda(-dif) : 'Sobrou ' + moeda(dif)}</span></div>`; }).join('')
      : '<p class="text-sm text-muted">Nenhum caixa fechado ainda.</p>';
    if (!CX.aberto) return `
<div class="v14-caixa fechado">
  <div><span class="v14-tag"><i class="bi bi-lock"></i> Caixa fechado</span><h2>Abrir o caixa de hoje</h2>
    <p>Conte o troco que está na gaveta e abra o caixa. Sem caixa aberto, o atendimento pago em dinheiro, Pix ou cartão não fecha.</p></div>
  <div class="v14-caixa-form"><div class="campo"><label for="cxTroco">Troco na gaveta (R$)</label><input id="cxTroco" inputmode="decimal" value="0,00"></div>
    <button class="btn-modal primario" id="cxAbrir" onclick="V14.abrirCaixa()"><i class="bi bi-unlock"></i> Abrir caixa</button></div>
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Caixas anteriores</div>${hist}</div>`;
    const f = CX.formas || {};
    const movs = CX.movimentos.length ? CX.movimentos.map(m => `<div class="v14-linha"><div><strong>${esc(m.descricao)}</strong>
        <span>${new Date(m.criado_em).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})} · ${FORMAS[m.forma] || m.forma} · ${esc(m.categoria)}</span></div>
        <b class="${m.tipo === 'entrada' ? 'verde' : 'vermelho'}">${m.tipo === 'entrada' ? '+' : '−'} ${moeda(m.valor)}</b></div>`).join('')
      : '<p class="text-sm text-muted">Nenhuma movimentação ainda. Cada atendimento fechado entra aqui sozinho.</p>';
    return `
<div class="v14-caixa">
  <div><span class="v14-tag verde"><i class="bi bi-unlock"></i> Caixa aberto</span>
    <small class="v14-desde">desde ${quando(CX.caixa.aberto_em)} · troco inicial ${moeda(CX.caixa.troco_inicial)}</small>
    <span class="v14-rot">Entrou</span><h2>${moeda(CX.entrou)}</h2><small>saiu ${moeda(CX.saiu)} · na gaveta deve ter ${moeda(CX.gaveta)}</small></div>
  <div class="v14-acoes">
    <button class="v14-btn verde" onclick="V14.lancar('entrada')"><i class="bi bi-plus-lg"></i> Nova entrada</button>
    <button class="v14-btn vermelho" onclick="V14.lancar('saida')"><i class="bi bi-dash-lg"></i> Nova saída</button>
    <button class="v14-btn claro" onclick="V14.fechar()"><i class="bi bi-lock"></i> Fechar caixa</button>
  </div>
</div>
<div class="v14-kpis">
  <div class="v14-kpi destaque"><span>Dinheiro na gaveta</span><b>${moeda(CX.gaveta)}</b><small>com o troco</small></div>
  <div class="v14-kpi"><span>Pix</span><b>${moeda(f.pix || 0)}</b></div>
  <div class="v14-kpi"><span>Crédito</span><b>${moeda(f.cartao_credito || 0)}</b></div>
  <div class="v14-kpi"><span>Débito</span><b>${moeda(f.cartao_debito || 0)}</b></div>
</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-list-ul"></i> Movimentações deste caixa</div>${movs}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Caixas anteriores</div>${hist}</div>
</div>`;
  })();
};

function janela(titulo, corpo){
  let o = document.getElementById('modal-v14');
  if (!o) { o = document.createElement('div'); o.className = 'overlay'; o.id = 'modal-v14'; document.body.appendChild(o); }
  o.innerHTML = `<div class="modal"><div class="modal-topo"><h3>${titulo}</h3><button class="btn-fechar" onclick="fecharModal('modal-v14')" aria-label="Fechar">×</button></div>${corpo}</div>`;
  _abrirModal('modal-v14');
}
async function chamar(fn, args, btn, ok){
  if (btn) btn.disabled = true;
  try {
    const { data, error } = await (await sb()).rpc(fn, args);
    if (error) throw error;
    if (data && data.erro) { DB.toast(data.erro, 'aviso', 5000); if (btn) btn.disabled = false; return null; }
    if (ok) DB.toast(ok, 'sucesso');
    return data || {};
  } catch(e){ DB.toast(window.erroEquipe ? erroEquipe(e) : (e.message || 'Erro'), 'erro', 5000); if (btn) btn.disabled = false; return null; }
}

const V14 = window.V14 = {
  async abrirCaixa(){
    const troco = numBR(document.getElementById('cxTroco').value);
    if (!Number.isFinite(troco) || troco < 0) return DB.toast('Confira o valor do troco.', 'aviso');
    if (await chamar('caixa_abrir', { p_troco: troco }, document.getElementById('cxAbrir'), 'Caixa aberto. Bom trabalho!')) navegar('caixa');
  },
  lancar(tipo){
    janela(tipo === 'entrada' ? '<i class="bi bi-plus-circle" style="color:var(--verde)"></i> Nova entrada' : '<i class="bi bi-dash-circle" style="color:var(--vermelho)"></i> Nova saída', `
      <div class="campo"><label for="lDesc">Descrição</label><input id="lDesc" maxlength="120" placeholder="${tipo === 'entrada' ? 'Ex.: venda avulsa de pomada' : 'Ex.: café e copos, vale de barbeiro'}"></div>
      <div class="campo-row">
        <div class="campo"><label for="lValor">Valor (R$)</label><input id="lValor" inputmode="decimal"></div>
        <div class="campo"><label for="lForma">Forma</label><select id="lForma">${Object.entries(FORMAS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      </div>
      <div class="campo"><label for="lCat">Categoria</label><select id="lCat">${(tipo === 'entrada' ? ['Venda avulsa', 'Curso', 'Outros'] : ['Despesa da casa', 'Vale', 'Retirada', 'Fornecedor', 'Outros']).map(c => `<option>${c}</option>`).join('')}</select></div>
      <button class="btn-modal primario" id="lOk" onclick="V14.salvarLanc('${tipo}')"><i class="bi bi-check2"></i> Lançar</button>`);
    setTimeout(() => { const i = document.getElementById('lDesc'); if (i) i.focus(); }, 50);
  },
  async salvarLanc(tipo){
    const r = await chamar('caixa_lancar', { p_tipo: tipo, p_valor: numBR(document.getElementById('lValor').value),
      p_descricao: document.getElementById('lDesc').value, p_forma: document.getElementById('lForma').value,
      p_categoria: document.getElementById('lCat').value }, document.getElementById('lOk'), 'Lançado.');
    if (r) { fecharModal('modal-v14'); navegar('caixa'); }
  },
  fechar(){
    janela('<i class="bi bi-lock"></i> Fechar caixa', `
      <p class="text-sm" style="margin-bottom:10px">Conte o dinheiro que está na gaveta, com o troco. O sistema compara com o que deveria ter.</p>
      <div class="campo"><label for="fCont">Dinheiro contado na gaveta (R$)</label><input id="fCont" inputmode="decimal"></div>
      <div class="campo"><label for="fObs">Observação (opcional)</label><input id="fObs" maxlength="200"></div>
      <button class="btn-modal primario" id="fOk" onclick="V14.confirmarFechar()"><i class="bi bi-lock"></i> Fechar caixa</button>`);
  },
  async confirmarFechar(){
    const v = document.getElementById('fCont').value.trim();
    if (!v) return DB.toast('Digite quanto tem na gaveta.', 'aviso');
    const r = await chamar('caixa_fechar', { p_contado: numBR(v), p_obs: document.getElementById('fObs').value }, document.getElementById('fOk'));
    if (!r) return;
    const dif = Number(r.diferenca || 0), p = palavraDoDia();
    janela('<i class="bi bi-check2-circle" style="color:var(--verde)"></i> Caixa fechado', `
      <p style="font-size:1.05rem;margin-bottom:8px">${dif === 0 ? 'Bateu certinho.' : dif < 0 ? `Faltou ${moeda(-dif)} na gaveta.` : `Sobrou ${moeda(dif)} na gaveta.`}</p>
      <p class="text-sm text-muted">Deveria ter ${moeda(r.esperado)} · contado ${moeda(r.contado)}</p>
      <div class="v14-gratidao"><i class="bi bi-heart"></i> Obrigado, Senhor, por mais um dia de trabalho.<br><small>“${esc(p.texto)}” · ${esc(p.ref)}</small></div>
      <button class="btn-modal primario" onclick="fecharModal('modal-v14');navegar('caixa')">Ok</button>`);
  },
  /* botão "Fechar atendimento" do topo: horários de hoje ainda abertos */
  async pdv(){
    if (!REAL || !window.AGENDA_REAL) return;
    const hoje = new Date();
    try { await AGENDA_REAL.carregar(hoje, hoje); } catch(e){ return DB.toast('Não foi possível carregar a agenda de hoje.', 'erro'); }
    const abertos = AGENDA_REAL.itens.filter(x => ['agendado', 'confirmado', 'em_atendimento'].includes(x.status));
    janela('<i class="bi bi-lightning"></i> Fechar atendimento', abertos.length
      ? `<p class="text-sm text-muted" style="margin-bottom:10px">Escolha o atendimento de hoje.</p>${abertos.map(x => {
          const h = `${String(Math.floor(x.ini / 60)).padStart(2, '0')}:${String(x.ini % 60).padStart(2, '0')}`;
          return `<button class="v14-escolha" onclick="fecharModal('modal-v14');AGENDA_REAL.concluir('${x.id}')"><b>${h}</b><span>${esc(x.cliente)}<small>${esc(x.servico)} · ${moeda(x.valor)}</small></span><i class="bi bi-chevron-right"></i></button>`; }).join('')}`
      : `<p class="text-sm">Não há atendimentos abertos hoje. Para quem chegou sem horário, crie um <a href="#" onclick="event.preventDefault();fecharModal('modal-v14');abrirModalNovoAgendamento()">novo agendamento</a> e depois feche.</p>`);
  },
};

if (REAL) {
  const pdvDemo = window.abrirModalPDV;
  window.abrirModalPDV = function(n){ return REAL ? V14.pdv() : pdvDemo(n); };
}
})();
