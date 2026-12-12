/* ═══════════════════════════════════════════════
   v15-visao.js · Visão do dia · Relatórios · Comissões · Clube de pontos
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, dataLonga, num, pct, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio, barras, ranking, FORMAS, hojeISO, mesAtual, seletorMes, nomeMes } = V15;
const ST = { agendado:['', 'Agendado'], confirmado:['azul', 'Confirmado'], em_atendimento:['ouro', 'Na cadeira'], concluido:['verde', 'Concluído'],
             cancelado:['cinza', 'Cancelado'], faltou:['vermelho', 'Faltou'] };
let timerVisao = null, R = null;

/* ───────── Visão do dia ───────── */
TELAS.visao = (p = {}) => {
  const dia = p.dia || hojeISO();
  return tela('Visão do dia', () => rpc('visao_dia', { p_dia: dia }), d => {
    const T = d.totais, soma = (dt, n) => { const x = new Date(dt + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    const ehHoje = dia === hojeISO();
    const col = b => {
      const ocup = num(d.minutos_abertos) ? Math.round(num(b.ocupado_min) / num(d.minutos_abertos) * 100) : 0;
      const prox = ehHoje ? b.itens.find(i => ['agendado', 'confirmado'].includes(i.status) && i.ini >= d.agora) : null;
      return `<div class="v15-col"><div class="v15-col-topo">
          <div class="barb-foto">${b.foto_url ? `<img src="${esc(b.foto_url)}" alt="">` : esc(primeiro(b.nome).slice(0, 2).toUpperCase())}</div>
          <div><strong>${esc(primeiro(b.nome))}</strong><span>${b.itens.filter(i => !['cancelado', 'faltou'].includes(i.status)).length} horário(s) · ${ocup}% ocupado</span>
          ${b.faturado != null ? `<span class="verde">${moeda(b.faturado)} hoje</span>` : ''}</div></div>
        ${prox ? `<div class="v15-prox"><i class="bi bi-alarm"></i> Próximo: <b>${prox.ini}</b> ${esc(primeiro(prox.cliente))}</div>` : ''}
        ${b.itens.length ? b.itens.map(i => { const s = ST[i.status] || ['', i.status];
          return `<div class="v15-item ${s[0]}"><b>${i.ini}</b><div><strong>${esc(i.cliente)}${i.plano ? ' <i class="bi bi-gem" title="Clube Gold" style="color:var(--accent)"></i>' : ''}</strong>
            <span>${esc(i.servico || '')}${d.admin ? ' · ' + moeda(i.valor) : ''}</span></div><span class="badge ${s[0]}">${s[1]}</span></div>`; }).join('')
          : '<p class="text-sm text-muted" style="padding:8px 0">Agenda livre.</p>'}</div>`;
    };
    return `
<div class="section-header"><h2>Visão do dia</h2><div class="v15-topo-acoes">
  <button class="btn-topo" onclick="VISAO.telaCheia()"><i class="bi bi-arrows-fullscreen"></i> Tela cheia</button></div></div>
<div class="v15-mes">
  <button aria-label="Dia anterior" onclick="navegar('visao',{dia:'${soma(dia, -1)}'})"><i class="bi bi-chevron-left"></i></button>
  <strong>${ehHoje ? 'Hoje, ' : ''}${dataLonga(dia)}</strong>
  <button aria-label="Próximo dia" onclick="navegar('visao',{dia:'${soma(dia, 1)}'})"><i class="bi bi-chevron-right"></i></button></div>
<div class="v14-kpis">
  ${kpi('Na cadeira agora', T.em_atendimento, `${T.agendados} esperando o horário`, 'destaque')}
  ${kpi('Concluídos', T.concluidos, `${T.faltas} falta(s) · ${T.cancelados} cancelado(s)`)}
  ${d.admin ? kpi('Faturado no dia', moeda(d.faturado_dia), `previsto ${moeda(T.previsto)}`) : kpi('Fila de espera', d.fila, 'pessoas')}
  ${kpi('Caixa', d.caixa_aberto ? '<span class="verde">Aberto</span>' : '<span class="vermelho">Fechado</span>', d.caixa_aberto ? '' : '<a href="#" onclick="event.preventDefault();navegar(\'caixa\')">abrir caixa</a>')}
</div>
${d.aniversariantes.length ? `<div class="v14-alerta"><i class="bi bi-gift"></i> Aniversário hoje: ${d.aniversariantes.map(a => `${esc(a.nome)} ${wa(a.whatsapp, `Feliz aniversário, ${primeiro(a.nome)}! Que Deus abençoe seu novo ano. Um abraço de toda a equipe!`)}`).join(' · ')}</div>` : ''}
<div class="v15-colunas">${d.barbeiros.length ? d.barbeiros.map(col).join('') : vazio('Cadastre a equipe em Configurações.')}</div>
<p class="text-sm text-muted">Atualiza sozinha a cada minuto${ehHoje ? ` · última às ${d.agora}` : ''}.</p>`;
  });
};
TELAS.visaoDepois = () => {
  clearInterval(timerVisao);
  timerVisao = setInterval(() => { if (window._telaAtual === 'visao' && !document.querySelector('.overlay.aberto, .overlay.show')) navegar('visao'); else if (window._telaAtual !== 'visao') clearInterval(timerVisao); }, 60000);
};
window.VISAO = { telaCheia(){ const el = document.getElementById('conteudo-principal'); (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).catch(() => DB.toast('Este aparelho não deixa abrir em tela cheia.', 'aviso')); } };

/* ───────── Relatórios ───────── */
const PERIODOS = { mes:'Este mês', passado:'Mês passado', d30:'Últimos 30 dias', d90:'Últimos 90 dias', ano:'Este ano' };
function periodo(k){
  const h = hojeISO(), y = +h.slice(0, 4), m = +h.slice(5, 7), z = n => String(n).padStart(2, '0');
  const menos = n => { const d = new Date(h + 'T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  if (k === 'passado') { const a = m === 1 ? y - 1 : y, b = m === 1 ? 12 : m - 1; return [`${a}-${z(b)}-01`, `${a}-${z(b)}-${z(new Date(a, b, 0).getDate())}`]; }
  if (k === 'd30') return [menos(29), h];
  if (k === 'd90') return [menos(89), h];
  if (k === 'ano') return [`${y}-01-01`, h];
  return [`${y}-${z(m)}-01`, h];
}
const variacao = (a, b) => num(b) > 0 ? `${num(a) >= num(b) ? '▲' : '▼'} ${Math.abs((num(a) - num(b)) / num(b) * 100).toFixed(1).replace('.', ',')}% sobre o período anterior` : 'sem período anterior para comparar';

TELAS.relatorios = (p = {}) => {
  const k = p.periodo || 'mes', [ini, fim] = p.ini ? [p.ini, p.fim] : periodo(k);
  return tela('Relatórios', () => rpc('relatorio', { p_ini: ini, p_fim: fim }), d => {
    if (d.erro) return `<div class="section-box">${esc(d.erro)}</div>`;
    R = d;
    const S = d.resumo, A = d.agenda, ticket = A.atendimentos ? (num(S.servicos) + num(S.produtos)) / A.atendimentos : 0;
    const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const mapa = {}; let maxM = 1; d.mapa.forEach(x => { mapa[x.dow + '-' + x.hora] = x.qtd; maxM = Math.max(maxM, x.qtd); });
    const horas = d.mapa.length ? [...new Set(d.mapa.map(x => x.hora))].sort((a, b) => a - b) : [];
    const hMin = horas.length ? horas[0] : 8, hMax = horas.length ? horas[horas.length - 1] : 20;
    return `
<div class="section-header"><h2>Relatórios</h2><button class="btn-topo" onclick="RELAT.csv()"><i class="bi bi-download"></i> Baixar planilha</button></div>
<div class="v15-filtros grande">${Object.entries(PERIODOS).map(([c, t]) => `<button class="${c === k && !p.ini ? 'ativo' : ''}" onclick="navegar('relatorios',{periodo:'${c}'})">${t}</button>`).join('')}
  <button class="${p.ini ? 'ativo' : ''}" onclick="RELAT.escolher()">Escolher datas</button></div>
<p class="text-sm text-muted" style="margin:-4px 0 12px">${dataBR(ini)} a ${dataBR(fim)}</p>
<div class="v14-kpis">
  ${kpi('Faturamento', moeda(S.entradas), variacao(S.entradas, d.anterior.entradas), 'destaque')}
  ${kpi('Atendimentos', A.atendimentos, [variacao(A.atendimentos, d.agenda_anterior), `${A.pelo_plano} pelo Clube Gold`])}
  ${kpi('Ticket médio', moeda(ticket), `${A.clientes} clientes atendidos · ${d.clientes_novos} novos`)}
  ${kpi('Faltas e cancelamentos', `${A.faltas + A.cancelados}`, `${A.total ? pct((A.faltas + A.cancelados) / A.total * 100) : '—'} dos horários · ${A.pelo_app} marcados pelo app`)}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-graph-up"></i> Faturamento ${d.mensal ? 'por mês' : 'por dia'}</div>
  ${barras(d.serie.map(x => ({ rot: d.mensal ? nomeMes(x.rotulo).slice(0, 3) : String(+x.rotulo.slice(8)), val: x.valor })), { densas: !d.mensal })}
  <div class="v15-trio"><span>Serviços <b>${moeda(S.servicos)}</b></span><span>Produtos <b>${moeda(S.produtos)}</b></span><span>Clube Gold <b>${moeda(S.planos)}</b></span></div></div>
<div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Por barbeiro</div>
  <div class="v15-tabela"><table><thead><tr><th>Barbeiro</th><th>Atend.</th><th>Clientes</th><th>Faturou</th><th>Ticket</th><th>Comissão</th></tr></thead><tbody>
  ${d.barbeiros.map(b => `<tr><td>${esc(b.nome)}</td><td>${b.atendimentos}</td><td>${b.clientes}</td><td>${moeda(b.faturado)}</td>
    <td>${moeda(b.atendimentos ? num(b.faturado) / b.atendimentos : 0)}</td><td>${moeda(b.comissao)}</td></tr>`).join('')}</tbody></table></div></div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-scissors"></i> Serviços mais feitos</div>${ranking(d.servicos.slice(0, 10).map(s => ({ rot: s.nome, val: s.qtd, sub: moeda(s.valor || 0) })), v => v + 'x')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-credit-card"></i> Formas de pagamento</div>${ranking(d.formas.map(f => ({ rot: FORMAS[f.forma] || f.forma, val: f.valor })))}</div>
</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-bag"></i> Produtos vendidos</div>${ranking(d.produtos.slice(0, 8).map(x => ({ rot: x.nome, val: x.valor, sub: x.vendas + ' venda(s)' })))}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-up-circle"></i> Saídas</div>${ranking(d.saidas_categoria.map(x => ({ rot: x.categoria, val: x.valor })))}</div>
</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-gem"></i> Clube Gold no período</div>
    <div class="v15-trio"><span>Novos <b>${d.clube.novos}</b></span><span>Saíram <b>${d.clube.cancelados}</b></span><span>Ativos hoje <b>${d.clube.ativos_hoje}</b></span></div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-grid-3x3"></i> Dias e horários mais cheios</div>
    ${horas.length ? `<div class="v15-mapa" style="grid-template-columns:34px repeat(${hMax - hMin + 1},1fr)"><i></i>${Array.from({ length: hMax - hMin + 1 }, (_, i) => `<b>${hMin + i}h</b>`).join('')}
      ${DOW.map((n, dw) => `<b>${n}</b>${Array.from({ length: hMax - hMin + 1 }, (_, i) => { const q = mapa[dw + '-' + (hMin + i)] || 0;
        return `<span style="opacity:${q ? .25 + q / maxM * .75 : .06}" title="${n} ${hMin + i}h: ${q} atendimento(s)"></span>`; }).join('')}`).join('')}</div>` : vazio('Sem atendimentos concluídos no período.')}</div>
</div>`;
  });
};
window.RELAT = {
  escolher(){
    janela('<i class="bi bi-calendar-range"></i> Escolher período', `<div class="campo-row"><div class="campo"><label for="rIni">De</label><input id="rIni" type="date" value="${R ? R.ini : hojeISO()}"></div>
      <div class="campo"><label for="rFim">Até</label><input id="rFim" type="date" value="${R ? R.fim : hojeISO()}"></div></div>
      <button class="btn-modal primario" onclick="fecharModal('modal-v15');navegar('relatorios',{ini:document.getElementById('rIni').value,fim:document.getElementById('rFim').value})">Ver relatório</button>`);
  },
  csv(){
    if (!R) return;
    const L = [['Relatório', `${R.ini} a ${R.fim}`], [], ['Resumo'], ['Faturamento', R.resumo.entradas], ['Saídas', R.resumo.saidas], ['Serviços', R.resumo.servicos],
      ['Produtos', R.resumo.produtos], ['Clube Gold', R.resumo.planos], ['Comissões', R.resumo.comissoes], ['Atendimentos', R.agenda.atendimentos], ['Clientes', R.agenda.clientes], [],
      ['Barbeiro', 'Atendimentos', 'Clientes', 'Faturou', 'Comissão'], ...R.barbeiros.map(b => [b.nome, b.atendimentos, b.clientes, b.faturado, b.comissao]), [],
      ['Serviço', 'Quantidade', 'Valor'], ...R.servicos.map(s => [s.nome, s.qtd, s.valor]), [],
      ['Forma', 'Valor'], ...R.formas.map(f => [FORMAS[f.forma] || f.forma, f.valor]), [],
      ['Dia/Mês', 'Faturamento'], ...R.serie.map(s => [s.rotulo, s.valor])];
    V15.baixarCSV(`relatorio-${R.ini}-a-${R.fim}.csv`, L.map(l => l.map(c => typeof c === 'number' || /^\d+(\.\d+)?$/.test(String(c ?? '')) ? String(c).replace('.', ',') : c)));
  },
};

/* ───────── Clube de pontos (v111: regra editável, prêmios, cliente e prêmio no balcão) ───────── */
let PD = null;
const unid = (n, modo) => modo === 'meses' ? `${n} ${n == 1 ? 'mês seguido' : 'meses seguidos'}` : `${n} pts`;
const regraTxt = g => !g.ativo ? '<span class="vermelho">Desligado</span>'
  : g.modo === 'visitas' ? `Cada visita = ${g.por_visita || 1} ponto${(g.por_visita || 1) == 1 ? '' : 's'}`
  : g.modo === 'meses' ? '1 ponto por mês seguido'
  : `${moeda(1 / (num(g.por_real) || 1))} = 1 ponto`;
TELAS.fidelidade = () => tela('Clube de pontos', () => rpc('pontos_painel'), d => {
  PD = d;
  const g = d.regra || {}, modo = g.modo || 'reais', todos = d.premios_todos || d.premios;
  return `
<div class="section-header"><h2>${esc(g.nome || 'Clube de pontos')}</h2></div>
<div class="v14-kpis">
  ${kpi('Regra', regraTxt(g), 'plano e cortesia não geram pontos', 'destaque')}
  ${kpi('Pontos ganhos no mês', d.mes.ganhos, `${d.mes.clientes} cliente(s)`)}
  ${kpi('Prêmios entregues no mês', d.mes.resgates)}
  ${kpi('Esperando entrega', d.pendentes.length, 'códigos para dar baixa')}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Como o cliente ganha pontos</div>
  <p class="text-sm" style="margin-bottom:8px">${g.ativo ? (modo === 'visitas' ? `Cada atendimento avulso pago vale ${g.por_visita || 1} ponto(s).` : modo === 'meses' ? 'O cliente ganha 1 ponto no primeiro atendimento avulso pago de cada mês. Se ficar um mês inteiro sem vir, os pontos voltam para zero.' : `Cada ${moeda(1 / (num(g.por_real) || 1))} gasto em atendimento avulso pago vale 1 ponto.`) : 'O clube está desligado. Ninguém ganha pontos.'}</p>
  <button class="btn-topo primario" onclick="PONTOS.regra()"><i class="bi bi-pencil"></i> Mudar a regra</button></div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-person-check"></i> Ver os pontos de um cliente</div>
    <div class="campo"><input id="ptBusca" placeholder="Nome ou WhatsApp do cliente" oninput="PONTOS.buscar(this.value)" aria-label="Buscar cliente"></div>
    <div id="ptLista"></div><div id="ptCliente"></div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-gift"></i> Dar baixa em prêmio</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">O cliente mostra o código que aparece no app dele.</p>
    <div class="campo"><input id="codResgate" placeholder="Ex.: LX2TZP" maxlength="8" style="text-transform:uppercase;letter-spacing:.15em;font-weight:800" aria-label="Código do prêmio"></div>
    <button class="btn-modal primario" id="prOk" onclick="PONTOS.baixa()">Confirmar prêmio entregue</button>
    ${d.pendentes.length ? `<div class="sep"></div>${d.pendentes.map(r => `<div class="v14-linha"><div><strong>${esc(r.cliente || 'Cliente')}</strong><span>${esc(r.premio)} · código ${esc(r.codigo)}</span></div>
      <button class="v14-btn" onclick="document.getElementById('codResgate').value='${esc(r.codigo)}';PONTOS.baixa()">Entregar</button></div>`).join('')}` : ''}</div>
</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-stars"></i> Prêmios <a href="#" class="v14-link" onclick="event.preventDefault();PONTOS.premio()">+ novo prêmio</a></div>
    ${todos.length ? todos.map(r => `<div class="v14-linha" style="${r.ativo === false ? 'opacity:.55' : ''}"><div><strong>${esc(r.nome)}</strong><span>${esc(r.descricao || '')}${r.ativo === false ? ' · desligado' : ''}</span></div>
      <b>${unid(r.pontos, modo)}</b><button class="v14-btn" onclick="PONTOS.premio('${r.id}')">Editar</button></div>`).join('') : vazio('Nenhum prêmio cadastrado.')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-trophy"></i> Quem tem mais pontos</div>
    ${d.ranking.length ? d.ranking.map((r, i) => `<div class="v14-linha"><div><strong>${i + 1}. ${esc(r.nome)}</strong></div><b style="color:var(--accent)">${unid(r.saldo, modo)}</b>${r.id ? `<button class="v14-btn" onclick="PONTOS.cliente('${r.id}')">Ver</button>` : ''}</div>`).join('') : vazio('Ninguém tem pontos ainda.')}</div>
</div>`;
});
let ptTimer = null;
window.PONTOS = {
  async baixa(){
    const c = (document.getElementById('codResgate').value || '').trim().toUpperCase();
    if (c.length < 6) return DB.toast('Digite o código de 6 letras.', 'aviso');
    const r = await acao('usar_resgate', { p_codigo: c }, document.getElementById('prOk'));
    if (r) { DB.toast(`Prêmio entregue: ${r.nome}`, 'sucesso'); navegar('fidelidade'); }
  },
  regra(){
    const g = PD.regra || {};
    if (g.modo === undefined) return DB.toast('Para mudar a regra, falta aplicar a atualização 111 do banco.', 'aviso');
    const op = (v, t, x) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0;cursor:pointer"><input type="radio" name="ptModo" value="${v}" ${g.modo === v ? 'checked' : ''} onchange="PONTOS.modo()"><span><b>${t}</b><br><small class="text-muted">${x}</small></span></label>`;
    janela('<i class="bi bi-sliders"></i> Regra do clube', `
      <div class="campo"><label for="ptNome">Nome do clube</label><input id="ptNome" maxlength="40" value="${esc(g.nome || '')}"></div>
      <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="ptAtivo" ${g.ativo ? 'checked' : ''}> Clube ligado</label>
      <div class="sep"></div><p class="text-sm" style="margin-bottom:4px"><b>Como o cliente ganha pontos</b> (só atendimento avulso pago; plano e cortesia não contam)</p>
      ${op('reais', 'Por valor gasto', 'Ex.: cada R$ 1 = 1 ponto.')}
      ${op('visitas', 'Por visita', 'Ex.: cada atendimento = 1 ponto. Com 10 visitas, corte grátis.')}
      ${op('meses', 'Por meses seguidos', 'Ganha 1 ponto no primeiro atendimento de cada mês. Se pular um mês inteiro, volta para zero.')}
      <div class="campo" id="ptReaisBox"><label for="ptReal">Pontos por R$ 1</label><input id="ptReal" type="number" min="0.1" max="100" step="0.1" value="${num(g.por_real) || 1}"></div>
      <div class="campo" id="ptVisitaBox"><label for="ptVisita">Pontos por visita</label><input id="ptVisita" type="number" min="1" max="1000" step="1" value="${g.por_visita || 1}"></div>
      <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="ptZerar"><span>Começar todo mundo do zero<br><small class="text-muted">Use ao trocar de regra, para os pontos antigos não se misturarem com os novos. Não dá para desfazer.</small></span></label>
      <button class="btn-modal primario" id="ptSalvar" onclick="PONTOS.salvarRegra()"><i class="bi bi-check2"></i> Salvar regra</button>
      <p class="text-sm text-muted" style="margin-top:8px">Depois de mudar a regra, confira os pontos de cada prêmio em Prêmios.</p>`);
    PONTOS.modo();
  },
  modo(){
    const m = (document.querySelector('input[name=ptModo]:checked') || {}).value;
    document.getElementById('ptReaisBox').style.display = m === 'reais' ? '' : 'none';
    document.getElementById('ptVisitaBox').style.display = m === 'visitas' ? '' : 'none';
  },
  async salvarRegra(){
    const m = (document.querySelector('input[name=ptModo]:checked') || {}).value;
    if (!m) return DB.toast('Escolha como o cliente ganha pontos.', 'aviso');
    const z = document.getElementById('ptZerar').checked;
    if (z && !confirm('Zerar os pontos de todos os clientes? Não dá para desfazer.')) return;
    const r = await acao('pontos_regra_salvar', { p_ativo: document.getElementById('ptAtivo').checked, p_nome: document.getElementById('ptNome').value,
      p_modo: m, p_por_real: Number(document.getElementById('ptReal').value) || null, p_por_visita: parseInt(document.getElementById('ptVisita').value) || null, p_zerar: z },
      document.getElementById('ptSalvar'));
    if (r) { DB.toast(z ? `Regra salva. ${r.zerados} cliente(s) começaram do zero.` : 'Regra salva.', 'sucesso'); fechar(); navegar('fidelidade'); }
  },
  premio(id){
    const r = id ? (PD.premios_todos || PD.premios).find(x => x.id === id) : { nome: '', descricao: '', pontos: '', ativo: true };
    if (!r) return;
    const modo = (PD.regra || {}).modo || 'reais';
    janela(`<i class="bi bi-stars"></i> ${id ? 'Editar prêmio' : 'Novo prêmio'}`, `
      <div class="campo"><label for="pmNome">Prêmio</label><input id="pmNome" maxlength="60" placeholder="Ex.: Corte grátis" value="${esc(r.nome)}"></div>
      <div class="campo"><label for="pmDesc">Descrição <span class="text-muted">(opcional)</span></label><input id="pmDesc" maxlength="120" value="${esc(r.descricao || '')}"></div>
      <div class="campo"><label for="pmPts">${modo === 'meses' ? 'Meses seguidos para ganhar' : modo === 'visitas' ? 'Pontos (visitas) para ganhar' : 'Pontos para ganhar'}</label><input id="pmPts" type="number" min="1" step="1" value="${r.pontos}"></div>
      <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="pmAtivo" ${r.ativo !== false ? 'checked' : ''}> Aparece para o cliente</label>
      <button class="btn-modal primario" id="pmOk" onclick="PONTOS.salvarPremio(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarPremio(id){
    const nome = document.getElementById('pmNome').value.trim(), pts = parseInt(document.getElementById('pmPts').value);
    if (!nome) return DB.toast('Dê um nome ao prêmio.', 'aviso');
    if (!(pts > 0)) return DB.toast('Digite quantos pontos o prêmio custa.', 'aviso');
    const btn = document.getElementById('pmOk'); btn.disabled = true;
    try {
      const sb = await Equipe.sb(), eid = await Equipe.eid();
      const linha = { nome, descricao: document.getElementById('pmDesc').value.trim() || null, pontos: pts, ativo: document.getElementById('pmAtivo').checked };
      const { error } = id ? await sb.from('recompensas').update(linha).eq('id', id).eq('empresa_id', eid)
        : await sb.from('recompensas').insert({ ...linha, empresa_id: eid });
      if (error) throw error;
      DB.toast('Prêmio salvo.', 'sucesso'); fechar(); navegar('fidelidade');
    } catch (e) { DB.toast(V15.erro ? V15.erro(e) : (e.message || 'Erro ao salvar.'), 'erro'); btn.disabled = false; }
  },
  buscar(v){
    clearTimeout(ptTimer);
    ptTimer = setTimeout(async () => {
      const el = document.getElementById('ptLista'); if (!el) return;
      const q = v.trim(); if (q.length < 2) { el.innerHTML = ''; return; }
      const sb = await Equipe.sb(), eid = await Equipe.eid();
      const dig = q.replace(/\D/g, '');
      let qr = sb.from('clientes').select('id,nome,whatsapp').eq('empresa_id', eid).is('excluido_em', null).order('nome').limit(8);
      qr = dig.length >= 3 ? qr.ilike('whatsapp', `%${dig}%`) : qr.ilike('nome', `%${q.replace(/[%,()]/g, ' ')}%`);
      const { data } = await qr;
      el.innerHTML = (data || []).length ? data.map(c => `<div class="v14-linha"><div><strong>${esc(c.nome)}</strong></div><button class="v14-btn" onclick="PONTOS.cliente('${c.id}')">Ver pontos</button></div>`).join('') : '<p class="text-sm text-muted">Nenhum cliente encontrado.</p>';
    }, 300);
  },
  async cliente(id){
    const el = document.getElementById('ptCliente'); if (!el) return;
    el.innerHTML = '<p class="text-sm text-muted">Carregando…</p>';
    const lst = document.getElementById('ptLista'); if (lst) lst.innerHTML = '';
    try {
      const sb = await Equipe.sb(), eid = await Equipe.eid();
      const [c, m] = await Promise.all([sb.from('clientes').select('id,nome').eq('id', id).eq('empresa_id', eid).single(),
        sb.from('pontos_mov').select('pontos,descricao,criado_em').eq('empresa_id', eid).eq('cliente_id', id).order('criado_em', { ascending: false }).limit(1000)]);
      if (c.error) throw c.error;
      const movs = m.data || [], saldo = movs.reduce((t, x) => t + (x.pontos || 0), 0), modo = (PD.regra || {}).modo || 'reais';
      const prem = PD.premios || [];
      el.innerHTML = `<div class="sep"></div><div class="v14-linha"><div><strong>${esc(c.data.nome)}</strong></div><b style="color:var(--accent)">${unid(saldo, modo)}</b></div>
        ${prem.map(p => { const f = Math.max(0, p.pontos - saldo), w = Math.min(100, Math.round(saldo * 100 / p.pontos));
          return `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:.85rem"><span>${esc(p.nome)} · ${unid(p.pontos, modo)}</span>
            ${f ? `<span class="text-muted">faltam ${f}</span>` : `<button class="v14-btn" onclick="PONTOS.darPremio('${id}','${p.id}',this)">Dar prêmio</button>`}</div>
            <div style="height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:100%;width:${w}%;background:var(--accent)"></div></div></div>`; }).join('') || '<p class="text-sm text-muted">Nenhum prêmio ligado.</p>'}
        ${movs.length ? `<p class="text-sm text-muted" style="margin:8px 0 4px">Últimos movimentos</p>${movs.slice(0, 6).map(x => `<div class="v14-linha"><div><span>${dataBR(x.criado_em)} · ${esc(x.descricao || '')}</span></div><b>${x.pontos > 0 ? '+' : ''}${x.pontos}</b></div>`).join('')}` : '<p class="text-sm text-muted">Ainda sem pontos.</p>'}`;
    } catch (e) { el.innerHTML = `<p class="text-sm">Não foi possível abrir os pontos deste cliente.</p>`; }
  },
  async darPremio(cliente, premio, btn){
    const p = (PD.premios || []).find(x => x.id === premio);
    if (!confirm(`Entregar ${p ? p.nome : 'o prêmio'} agora? Os pontos saem do saldo do cliente.`)) return;
    const r = await acao('pontos_resgatar_balcao', { p_cliente: cliente, p_recompensa: premio }, btn);
    if (r) { DB.toast(`Prêmio entregue: ${r.nome}. Saldo agora: ${r.saldo}.`, 'sucesso'); PONTOS.cliente(cliente); }
  },
};
})();
