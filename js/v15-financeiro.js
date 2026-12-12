/* ═══════════════════════════════════════════════
   v15-financeiro.js · Financeiro de verdade + Contas a pagar e receber
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, num, numBR, rpc, acao, tela, janela, fechar, kpi, vazio, abas, seletorMes, barras, ranking, FORMAS, mesAtual, hojeISO } = V15;
const CAT_ENT = ['Venda avulsa', 'Curso', 'Aluguel de cadeira', 'Outros'];
const CAT_SAI = ['Aluguel', 'Água e luz', 'Internet e telefone', 'Produtos e material', 'Fornecedor', 'Marketing', 'Manutenção', 'Impostos', 'Funcionários', 'Pró-labore', 'Retirada', 'Outros'];
let F = null, CT = null;

/* ───────── Financeiro ───────── */
TELAS.financeiro = (p = {}) => {
  const mes = p.mes || mesAtual();
  return tela('Financeiro', () => rpc('financeiro_mes', { p_mes: mes }), d => {
    F = d;
    const saldo = num(d.entradas) - num(d.saidas), dif = num(d.entradas_mes_passado) > 0 ? (num(d.entradas) - num(d.entradas_mes_passado)) / num(d.entradas_mes_passado) * 100 : null;
    const hoje = hojeISO();
    const ent = d.categorias.filter(c => c.tipo === 'entrada'), sai = d.categorias.filter(c => c.tipo === 'saida');
    const filtro = p.filtro || 'todos';
    const lanc = d.lancamentos.filter(l => filtro === 'todos' || l.tipo === filtro);
    return `
<div class="section-header"><h2>Financeiro</h2><div class="v15-topo-acoes">
  <button class="btn-topo" onclick="FIN.importar()"><i class="bi bi-upload"></i> Importar do CashBarber</button>
  <button class="btn-topo" onclick="FIN.lancar('saida')"><i class="bi bi-dash-lg"></i> Saída</button>
  <button class="btn-topo primario" onclick="FIN.lancar('entrada')"><i class="bi bi-plus-lg"></i> Entrada</button></div></div>
${seletorMes('financeiro', mes)}
<div class="v14-kpis">
  ${kpi('Entrou', moeda(d.entradas), dif === null ? 'sem mês anterior para comparar' : `${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif).toFixed(1).replace('.', ',')}% sobre o mês passado`, 'destaque')}
  ${kpi('Saiu', moeda(d.saidas), `comissões do mês: ${moeda(d.comissoes)}`)}
  ${kpi('Saldo do mês', `<span class="${saldo >= 0 ? 'verde' : 'vermelho'}">${moeda(saldo)}</span>`, 'entradas − saídas pagas')}
  ${kpi('Contas em aberto', moeda(d.a_pagar), [`a receber: ${moeda(d.a_receber)}`, '<a href="#" onclick="event.preventDefault();navegar(\'contas\')">ver contas</a>'])}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-bar-chart"></i> Entradas por dia</div>
  ${barras(d.por_dia.map(x => ({ rot: String(+x.dia.slice(8)), val: x.entrou, destaque: x.dia === hoje })), { densas: true })}</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-down-circle" style="color:var(--verde)"></i> De onde entrou</div>${ranking(ent.map(c => ({ rot: c.categoria, val: c.valor, sub: c.qtd + ' lançamento(s)' })))}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-up-circle" style="color:var(--vermelho)"></i> Para onde saiu</div>${ranking(sai.map(c => ({ rot: c.categoria, val: c.valor, sub: c.qtd + ' lançamento(s)' })))}</div>
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-credit-card"></i> Por forma de pagamento</div>${ranking(d.formas.map(f => ({ rot: FORMAS[f.forma] || f.forma, val: f.valor })))}</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-list-ul"></i> Lançamentos
  <span class="v15-filtros">${[['todos', 'Todos'], ['entrada', 'Entradas'], ['saida', 'Saídas']].map(([k, t]) => `<button class="${k === filtro ? 'ativo' : ''}" onclick="navegar('financeiro',{mes:'${mes}',filtro:'${k}'})">${t}</button>`).join('')}</span></div>
  ${lanc.length ? lanc.map(l => `<div class="v14-linha"><div><strong>${esc(l.descricao || l.categoria)}</strong><span>${dataBR(l.data)} · ${esc(l.categoria)}${l.forma ? ' · ' + (FORMAS[l.forma] || esc(l.forma)) : ''}</span></div>
    <div class="v15-dir"><b class="${l.tipo === 'entrada' ? 'verde' : 'vermelho'}">${l.tipo === 'entrada' ? '+' : '−'} ${moeda(l.valor)}</b>
    ${l.pode_apagar ? `<button class="v15-x" onclick="FIN.apagar('${l.id}')" aria-label="Apagar lançamento"><i class="bi bi-trash"></i></button>` : ''}</div></div>`).join('') : vazio('Nenhum lançamento neste mês.')}
  <p class="text-sm text-muted" style="margin-top:8px">Atendimentos, produtos, caixa e Clube Gold entram sozinhos. Só os lançamentos feitos aqui podem ser apagados.</p></div>`;
  });
};

const FIN = window.FIN = {
  lancar(tipo){
    janela(tipo === 'entrada' ? '<i class="bi bi-plus-circle" style="color:var(--verde)"></i> Nova entrada' : '<i class="bi bi-dash-circle" style="color:var(--vermelho)"></i> Nova saída', `
      <p class="text-sm text-muted" style="margin-bottom:10px">Para algo que não passou pelo caixa (ex.: aluguel pago por Pix do banco). Conta com vencimento futuro: use <a href="#" onclick="event.preventDefault();fecharModal('modal-v15');navegar('contas')">Contas a pagar e receber</a>.</p>
      <div class="campo"><label for="fnDesc">Descrição</label><input id="fnDesc" maxlength="120"></div>
      <div class="campo-row"><div class="campo"><label for="fnValor">Valor (R$)</label><input id="fnValor" inputmode="decimal"></div>
        <div class="campo"><label for="fnData">Data</label><input id="fnData" type="date" value="${hojeISO()}"></div></div>
      <div class="campo-row"><div class="campo"><label for="fnCat">Categoria</label><select id="fnCat">${(tipo === 'entrada' ? CAT_ENT : CAT_SAI).map(c => `<option>${c}</option>`).join('')}</select></div>
        <div class="campo"><label for="fnForma">Forma</label><select id="fnForma">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito', 'boleto'].map(f => `<option value="${f}">${FORMAS[f]}</option>`).join('')}</select></div></div>
      <button class="btn-modal primario" id="fnOk" onclick="FIN.salvar('${tipo}')"><i class="bi bi-check2"></i> Lançar</button>`);
  },
  async salvar(tipo){
    const r = await acao('financeiro_lancar', { p_tipo: tipo, p_descricao: document.getElementById('fnDesc').value, p_categoria: document.getElementById('fnCat').value,
      p_valor: numBR(document.getElementById('fnValor').value), p_forma: document.getElementById('fnForma').value, p_data: document.getElementById('fnData').value || null },
      document.getElementById('fnOk'), 'Lançado.');
    if (r) { fechar(); navegar('financeiro', { mes: (document.getElementById('fnData') || {}).value?.slice(0, 7) || F.mes }); }
  },
  async apagar(id){
    const l = F.lancamentos.find(x => x.id === id);
    janela('<i class="bi bi-trash"></i> Apagar lançamento', `<p style="margin-bottom:12px">${esc(l.descricao)} · <b>${moeda(l.valor)}</b> em ${dataBR(l.data)}</p>
      <button class="btn-modal perigo" id="faOk" onclick="FIN.confirmarApagar('${id}')">Apagar</button>`);
  },
  async confirmarApagar(id){ if (await acao('financeiro_excluir', { p_id: id }, document.getElementById('faOk'), 'Apagado.')) { fechar(); navegar('financeiro', { mes: F.mes }); } },
};

/* ───────── Contas a pagar e receber ───────── */
TELAS.contas = (p = {}) => {
  const mes = p.mes || mesAtual(), aba = p.aba || 'pagar';
  return tela('Contas a pagar e receber', () => rpc('contas_listar', { p_mes: mes }), d => {
    CT = d;
    const R = d.resumo, pagar = d.abertas.filter(c => c.tipo === 'saida'), receber = d.abertas.filter(c => c.tipo === 'entrada');
    const linha = c => {
      const st = c.dias < 0 ? ['vermelho', `venceu há ${-c.dias} dia(s)`] : c.dias === 0 ? ['amarelo', 'vence hoje'] : c.dias <= 7 ? ['amarelo', `vence em ${c.dias} dia(s)`] : ['cinza', 'vence ' + dataBR(c.vencimento)];
      return `<div class="v14-linha"><div><strong>${esc(c.descricao)}${c.repete ? ' <i class="bi bi-arrow-repeat text-muted" title="Repete todo mês"></i>' : ''}</strong>
        <span>${dataBR(c.vencimento)} · ${esc(c.categoria)} · <span class="badge ${st[0]}">${st[1]}</span></span></div>
        <div class="v15-dir"><b>${moeda(c.valor)}</b><button class="v14-btn verde" onclick="CONTAS.baixar('${c.id}')"><i class="bi bi-check2"></i> ${c.tipo === 'saida' ? 'Paguei' : 'Recebi'}</button>
        <button class="v15-x" onclick="CONTAS.editar('${c.id}')" aria-label="Editar"><i class="bi bi-pencil"></i></button></div></div>`;
    };
    let corpo;
    if (aba === 'pagar') corpo = pagar.length ? pagar.map(linha).join('') : vazio('Nenhuma conta a pagar até o fim deste mês.');
    else if (aba === 'receber') corpo = (receber.length ? receber.map(linha).join('') : vazio('Nada a receber cadastrado.'))
      + `<p class="text-sm text-muted" style="margin-top:8px">Mensalidades do Clube Gold previstas até o fim do mês: <b>${moeda(d.clube_previsto)}</b> (ficam no Clube Gold).</p>`;
    else corpo = d.pagas.length ? d.pagas.map(c => `<div class="v14-linha"><div><strong>${esc(c.descricao)}</strong><span>${c.tipo === 'saida' ? 'paga' : 'recebida'} em ${dataBR(c.data)} · ${FORMAS[c.forma] || esc(c.forma || '')}</span></div>
      <b class="${c.tipo === 'entrada' ? 'verde' : 'vermelho'}">${moeda(c.valor)}</b></div>`).join('') : vazio('Nenhuma conta baixada neste mês.');
    return `
<div class="section-header"><h2>Contas a pagar e receber</h2><div class="v15-topo-acoes">
  <button class="btn-topo" onclick="CONTAS.nova('entrada')"><i class="bi bi-plus-lg"></i> A receber</button>
  <button class="btn-topo primario" onclick="CONTAS.nova('saida')"><i class="bi bi-plus-lg"></i> A pagar</button></div></div>
${seletorMes('contas', mes, `{aba:'${aba}'}`)}
<div class="v14-kpis">
  ${kpi('Vencidas', `<span class="${num(R.pagar_vencidas) ? 'vermelho' : ''}">${moeda(R.pagar_vencidas)}</span>`, 'a pagar, já passou do dia', num(R.pagar_vencidas) ? 'alerta' : '')}
  ${kpi('Vence hoje', moeda(R.pagar_hoje))}
  ${kpi('Próximos 7 dias', moeda(R.pagar_7d))}
  ${kpi('A receber', moeda(R.receber_mes), num(R.receber_vencidas) ? `${moeda(R.receber_vencidas)} atrasado` : 'até o fim do mês')}
</div>
${abas('contas', aba, [['pagar', 'A pagar', pagar.length], ['receber', 'A receber', receber.length], ['pagas', 'Baixadas no mês', d.pagas.length]])}
<div class="section-box">${corpo}</div>`;
  });
};

const CONTAS = window.CONTAS = {
  form(c, tipo){
    const t = c ? c.tipo : tipo;
    janela(`<i class="bi bi-receipt"></i> ${c ? 'Editar conta' : t === 'saida' ? 'Conta a pagar' : 'Conta a receber'}`, `
      <div class="campo"><label for="ctDesc">O que é</label><input id="ctDesc" maxlength="120" value="${esc(c ? c.descricao : '')}" placeholder="${t === 'saida' ? 'Ex.: Aluguel do salão' : 'Ex.: Turma do curso de prótese'}"></div>
      <div class="campo-row"><div class="campo"><label for="ctValor">Valor (R$)</label><input id="ctValor" inputmode="decimal" value="${c ? String(c.valor).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="ctVenc">Vencimento</label><input id="ctVenc" type="date" value="${c ? c.vencimento : hojeISO()}"></div></div>
      <div class="campo-row"><div class="campo"><label for="ctCat">Categoria</label><select id="ctCat">${(t === 'saida' ? CAT_SAI : CAT_ENT).map(x => `<option ${c && c.categoria === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        ${c ? '' : `<div class="campo"><label for="ctRep">Repetir</label><select id="ctRep"><option value="1">Só esta vez</option>${[2, 3, 6, 12, 24].map(n => `<option value="${n}">${n} meses</option>`).join('')}</select></div>`}</div>
      <button class="btn-modal primario" id="ctOk" onclick="CONTAS.salvar(${c ? `'${c.id}'` : 'null'},'${t}')"><i class="bi bi-check2"></i> Salvar</button>
      ${c ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="CONTAS.apagar('${c.id}')"><i class="bi bi-trash"></i> Apagar conta</button>` : ''}`);
  },
  nova(tipo){ CONTAS.form(null, tipo); },
  editar(id){ CONTAS.form(CT.abertas.find(x => x.id === id)); },
  async salvar(id, tipo){
    const r = await acao('conta_salvar', { p_id: id, p_tipo: tipo, p_descricao: document.getElementById('ctDesc').value, p_categoria: document.getElementById('ctCat').value,
      p_valor: numBR(document.getElementById('ctValor').value), p_vencimento: document.getElementById('ctVenc').value || null,
      p_repetir: id ? 1 : parseInt(document.getElementById('ctRep').value, 10) }, document.getElementById('ctOk'));
    if (r) { DB.toast(r.criadas > 1 ? `${r.criadas} contas criadas, uma por mês.` : 'Conta salva.', 'sucesso'); fechar(); navegar('contas', { aba: tipo === 'saida' ? 'pagar' : 'receber' }); }
  },
  baixar(id){
    const c = CT.abertas.find(x => x.id === id);
    janela(`<i class="bi bi-check2-circle" style="color:var(--verde)"></i> ${c.tipo === 'saida' ? 'Paguei' : 'Recebi'}`, `
      <p style="margin-bottom:10px">${esc(c.descricao)} · <b>${moeda(c.valor)}</b></p>
      <div class="campo-row"><div class="campo"><label for="cbForma">Forma</label><select id="cbForma">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito', 'boleto'].map(f => `<option value="${f}">${FORMAS[f]}</option>`).join('')}</select></div>
        <div class="campo"><label for="cbData">Data</label><input id="cbData" type="date" value="${hojeISO()}"></div></div>
      <label class="v15-check"><input type="checkbox" id="cbCaixa"> ${c.tipo === 'saida' ? 'Saiu do caixa (gaveta ou maquininha da barbearia)' : 'Entrou no caixa de hoje'}</label>
      <button class="btn-modal primario" id="cbOk" onclick="CONTAS.confirmarBaixa('${id}')"><i class="bi bi-check2"></i> Confirmar</button>`);
  },
  async confirmarBaixa(id){
    const r = await acao('conta_baixar', { p_id: id, p_forma: document.getElementById('cbForma').value, p_data: document.getElementById('cbData').value || null,
      p_do_caixa: document.getElementById('cbCaixa').checked }, document.getElementById('cbOk'), 'Conta baixada.');
    if (r) { fechar(); navegar('contas', { mes: CT.mes }); }
  },
  apagar(id){
    const c = CT.abertas.find(x => x.id === id);
    janela('<i class="bi bi-trash"></i> Apagar conta', `<p style="margin-bottom:12px">${esc(c.descricao)} · ${moeda(c.valor)} · ${dataBR(c.vencimento)}</p>
      <button class="btn-modal perigo" onclick="CONTAS.confirmarApagar('${id}', false, this)">Apagar só esta</button>
      ${c.repete ? `<button class="btn-modal secundario" style="margin-top:8px" onclick="CONTAS.confirmarApagar('${id}', true, this)">Apagar esta e as próximas</button>` : ''}`);
  },
  async confirmarApagar(id, futuras, btn){
    const r = await acao('conta_excluir', { p_id: id, p_futuras: futuras }, btn);
    if (r) { DB.toast(`${r.apagadas} conta(s) apagada(s).`, 'sucesso'); fechar(); navegar('contas', { mes: CT.mes }); }
  },
};
})();
