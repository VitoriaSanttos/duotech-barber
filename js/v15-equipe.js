/* ═══════════════════════════════════════════════
   v15-equipe.js · Equipe e comissões
   Tudo o que cada barbeiro fez no período, em um lugar só:
   atendimentos, faturamento, comissão, vales, pagamentos e o que falta pagar.
   Extrato de cada um para imprimir (PDF) ou mandar no WhatsApp.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, num, numBR, primeiro, rpc, acao, tela, janela, fechar, kpi, vazio, FORMAS, hojeISO } = V15;
let EQ = null, EXT = null;

/* períodos usados para pagar a equipe */
function periodo(k){
  const h = new Date(hojeISO() + 'T12:00:00'), z = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const y = h.getFullYear(), m = h.getMonth();
  const seg = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  if (k === 'passado') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
  if (k === 'semana') { const s = seg(h); return [iso(s), iso(h)]; }
  if (k === 'semana_passada') { const s = seg(h); s.setDate(s.getDate() - 7); const f = new Date(s); f.setDate(f.getDate() + 6); return [iso(s), iso(f)]; }
  if (k === 'q1') return [iso(new Date(y, m, 1)), iso(new Date(y, m, 15))];
  if (k === 'q2') return [iso(new Date(y, m, 16)), iso(new Date(y, m + 1, 0))];
  return [iso(new Date(y, m, 1)), iso(h)];
}
const PER = { mes:'Este mês', passado:'Mês passado', semana:'Esta semana', semana_passada:'Semana passada', q1:'1ª quinzena', q2:'2ª quinzena' };
const saldo = b => num(b.comissao) - num(b.vales) - num(b.pagos);

TELAS.comissoes = (p = {}) => {
  const k = p.periodo || 'mes', [ini, fim] = p.ini ? [p.ini, p.fim] : periodo(k);
  const carregar = async () => {
    const d = await rpc('equipe_painel', { p_ini: ini, p_fim: fim });
    // v26: produção histórica importada do Cashbarber (só leitura; se a tabela não existir, ignora)
    try {
      const c = await Equipe.sb(), eid = await Equipe.eid();
      const { data } = await c.from('producao_historica').select('mes,ate,barbeiro_id,avulso,assinatura,produtos')
        .eq('empresa_id', eid).order('mes', { ascending: false });
      if (d && !d.erro) d.__hist = data || [];
    } catch(_){}
    return d;
  };
  return tela('Equipe e comissões', carregar, d => {
    if (d.erro) return `<div class="section-box">${esc(d.erro)}</div>`;
    EQ = d;
    const B = d.barbeiros, T = k => B.reduce((s, b) => s + num(b[k]), 0);
    const aPagar = B.reduce((s, b) => s + Math.max(saldo(b), 0), 0);
    return `
<div class="section-header"><h2>Equipe e comissões</h2><button class="btn-topo" onclick="TIME.resumoWa()"><i class="bi bi-whatsapp"></i> Resumo da equipe</button></div>
<div class="v15-filtros grande">${Object.entries(PER).map(([c, t]) => `<button class="${c === k && !p.ini ? 'ativo' : ''}" onclick="navegar('comissoes',{periodo:'${c}'})">${t}</button>`).join('')}
  <button class="${p.ini ? 'ativo' : ''}" onclick="TIME.escolher()">Escolher datas</button></div>
<p class="text-sm text-muted" style="margin:-4px 0 12px">${dataBR(d.ini)} a ${dataBR(d.fim)}</p>
<div class="v14-kpis">
  ${kpi('Equipe faturou', moeda(T('faturado')), `${T('atendimentos')} atendimentos · ${T('pelo_plano')} pelo Clube Gold`, 'destaque')}
  ${kpi('Comissões', moeda(T('comissao')), 'calculadas em cada atendimento')}
  ${kpi('Vales e pagamentos', moeda(T('vales') + T('pagos')), `${moeda(T('vales'))} em vales`)}
  ${kpi('Falta pagar', `<span class="${aPagar > 0 ? 'ouro' : 'verde'}">${moeda(aPagar)}</span>`, 'comissão − vales − pagos')}
</div>
<div class="v15-equipe">${B.map(b => { const s = saldo(b);
  return `<div class="v15-barb">
    <div class="v15-col-topo"><div class="barb-foto">${b.foto_url ? `<img src="${esc(b.foto_url)}" alt="">` : esc(primeiro(b.nome).slice(0, 2).toUpperCase())}</div>
      <div><strong>${esc(b.nome)}</strong><span>comissão de ${num(b.pct)}%${b.ativo ? '' : ' · inativo'}</span></div></div>
    <div class="v15-barb-num">
      <div><b>${b.atendimentos}</b><span>atendimentos</span></div><div><b>${b.clientes}</b><span>clientes</span></div>
      <div><b>${moeda(b.atendimentos ? num(b.faturado) / b.atendimentos : 0)}</b><span>ticket</span></div></div>
    <div class="v14-linha"><div><strong>Faturou</strong><span>serviços ${moeda(b.servicos)} · produtos ${moeda(b.produtos)}</span></div><b>${moeda(b.faturado)}</b></div>
    <div class="v14-linha"><div><strong>Comissão</strong><span>${b.pelo_plano} atendimento(s) pelo plano · ${b.faltas} falta(s)</span></div><b class="verde">${moeda(b.comissao)}</b></div>
    <div class="v14-linha"><div><strong>Vales</strong></div><b class="vermelho">− ${moeda(b.vales)}</b></div>
    <div class="v14-linha"><div><strong>Já pago</strong></div><b class="vermelho">− ${moeda(b.pagos)}</b></div>
    <div class="v14-linha v15-total"><div><strong>${s >= 0 ? 'Falta pagar' : 'Pago a mais'}</strong></div><b class="${s > 0 ? 'ouro' : s < 0 ? 'vermelho' : 'verde'}">${moeda(Math.abs(s))}</b></div>
    ${b.top.length ? `<p class="text-sm text-muted" style="margin:6px 0 0">Mais fez: ${b.top.map(t => `${esc(t.nome)} (${t.qtd})`).join(' · ')}</p>` : ''}
    <div class="v15-plano-acoes">
      <button class="btn-topo primario" onclick="TIME.extrato('${b.id}')"><i class="bi bi-file-text"></i> Extrato</button>
      <button class="btn-topo" onclick="TIME.lancar('${b.id}','pagamento')"><i class="bi bi-cash"></i> Pagar</button>
      <button class="btn-topo" onclick="TIME.lancar('${b.id}','vale')"><i class="bi bi-wallet2"></i> Vale</button></div>
  </div>`; }).join('') || vazio('Cadastre a equipe em Configurações.')}</div>
${histProducao(d)}
<p class="text-sm text-muted">A comissão é calculada no fechamento de cada atendimento, pelo percentual de cada um (Configurações). Atendimento pelo Clube Gold não gera comissão no dia: a divisão do Clube entra na Partilha (próxima fase).</p>`;
  });
};

/* produção por mês e por barbeiro, importada do Cashbarber (não é comissão) */
function histProducao(d){
  const H = d.__hist || []; if (!H.length) return '';
  const nome = id => { const b = d.barbeiros.find(x => x.id === id); return b ? primeiro(b.nome) : '—'; };
  const meses = [...new Set(H.map(h => h.mes))];
  const nomeMes = m => { const [a, n] = m.split('-'); return ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+n - 1] + '/' + a.slice(2); };
  const tot = h => num(h.avulso) + num(h.assinatura) + num(h.produtos);
  return `<div class="section-box" style="margin-top:16px">
    <h3 style="margin:0 0 4px"><i class="bi bi-clock-history"></i> Histórico de produção (Cashbarber)</h3>
    <p class="text-sm text-muted" style="margin:0 0 10px">Quanto cada barbeiro produziu por mês antes do sistema novo. É produção, não comissão paga.</p>
    <div style="overflow-x:auto"><table class="tabela"><thead><tr><th>Mês</th><th>Barbeiro</th><th>Avulso</th><th>Assinatura</th><th>Produtos</th><th>Total</th></tr></thead><tbody>
    ${meses.map(m => H.filter(h => h.mes === m).sort((a, b) => tot(b) - tot(a)).map((h, i) =>
      `<tr><td>${i === 0 ? nomeMes(m) + (h.ate ? ` <small class="text-muted">até ${dataBR(h.ate)}</small>` : '') : ''}</td><td>${esc(nome(h.barbeiro_id))}</td>
       <td>${moeda(h.avulso)}</td><td>${moeda(h.assinatura)}</td><td>${moeda(h.produtos)}</td><td><b>${moeda(tot(h))}</b></td></tr>`).join('')).join('')}
    </tbody></table></div></div>`;
}

const TIME = window.TIME = {
  escolher(){
    janela('<i class="bi bi-calendar-range"></i> Escolher período', `<div class="campo-row"><div class="campo"><label for="eIni">De</label><input id="eIni" type="date" value="${EQ ? EQ.ini : hojeISO()}"></div>
      <div class="campo"><label for="eFim">Até</label><input id="eFim" type="date" value="${EQ ? EQ.fim : hojeISO()}"></div></div>
      <button class="btn-modal primario" onclick="fecharModal('modal-v15');navegar('comissoes',{ini:document.getElementById('eIni').value,fim:document.getElementById('eFim').value})">Ver</button>`);
  },
  lancar(id, tipo){
    const b = EQ.barbeiros.find(x => x.id === id), s = Math.max(saldo(b), 0);
    janela(tipo === 'vale' ? `<i class="bi bi-wallet2"></i> Vale para ${esc(primeiro(b.nome))}` : `<i class="bi bi-cash"></i> Pagar ${esc(primeiro(b.nome))}`, `
      ${tipo === 'pagamento' ? `<p style="margin-bottom:10px">Falta pagar no período: <b>${moeda(s)}</b></p>` : '<p class="text-sm text-muted" style="margin-bottom:10px">Adiantamento: é descontado da comissão.</p>'}
      <div class="campo-row"><div class="campo"><label for="elValor">Valor (R$)</label><input id="elValor" inputmode="decimal" value="${tipo === 'pagamento' && s > 0 ? String(s.toFixed(2)).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="elForma">Forma</label><select id="elForma">${['pix', 'dinheiro'].map(f => `<option value="${f}">${FORMAS[f]}</option>`).join('')}</select></div></div>
      <div class="campo"><label for="elDesc">Observação (opcional)</label><input id="elDesc" maxlength="80" placeholder="${tipo === 'vale' ? 'Ex.: vale da semana' : `Ex.: comissão de ${dataBR(EQ.ini)} a ${dataBR(EQ.fim)}`}"></div>
      <label class="v15-check"><input type="checkbox" id="elCaixa"> Saiu do caixa (gaveta)</label>
      <button class="btn-modal primario" id="elOk" onclick="TIME.salvar('${id}','${tipo}')"><i class="bi bi-check2"></i> Confirmar</button>`);
  },
  async salvar(id, tipo){
    const desc = document.getElementById('elDesc').value || (tipo === 'pagamento' ? `Comissão de ${dataBR(EQ.ini)} a ${dataBR(EQ.fim)}` : '');
    const r = await acao('equipe_lancar', { p_barbeiro: id, p_tipo: tipo, p_valor: numBR(document.getElementById('elValor').value),
      p_forma: document.getElementById('elForma').value, p_descricao: desc, p_do_caixa: document.getElementById('elCaixa').checked,
      p_data: EQ.fim < hojeISO() ? EQ.fim : null }, document.getElementById('elOk'), tipo === 'vale' ? 'Vale lançado.' : 'Pagamento lançado.');
    if (r) { fechar(); navegar('comissoes', { ini: EQ.ini, fim: EQ.fim }); }
  },
  async extrato(id){
    let d; try { d = await rpc('equipe_extrato', { p_barbeiro: id, p_ini: EQ.ini, p_fim: EQ.fim }); } catch(e){ return DB.toast(V15.erro(e), 'erro'); }
    EXT = d;
    const b = EQ.barbeiros.find(x => x.id === id), s = saldo(b);
    janela(`<i class="bi bi-file-text"></i> Extrato · ${esc(b.nome)}`, `
      <p class="text-sm text-muted" style="margin-bottom:10px">${dataBR(d.ini)} a ${dataBR(d.fim)} · comissão de ${num(d.barbeiro.pct)}%</p>
      <div class="v15-trio" style="margin-bottom:12px"><span>Faturou <b>${moeda(b.faturado)}</b></span><span>Comissão <b>${moeda(b.comissao)}</b></span>
        <span>Vales e pagos <b>${moeda(num(b.vales) + num(b.pagos))}</b></span><span>${s >= 0 ? 'Falta pagar' : 'Pago a mais'} <b>${moeda(Math.abs(s))}</b></span></div>
      <div class="v15-plano-acoes" style="margin-bottom:12px">
        <button class="btn-topo primario" onclick="TIME.imprimir('${id}')"><i class="bi bi-printer"></i> Imprimir / PDF</button>
        <a class="btn-topo" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(TIME.textoWa(b, d))}"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a></div>
      <div class="box-tit"><i class="bi bi-scissors"></i> Atendimentos e produtos (${d.entradas.length})</div>
      ${d.entradas.length ? d.entradas.map(x => `<div class="v14-linha"><div><strong>${esc(x.descricao || x.categoria)}</strong><span>${dataBR(x.data)} · ${FORMAS[x.forma] || esc(x.forma || '')}</span></div>
        <div class="v15-dir"><span class="text-sm">${moeda(x.valor)}</span><b class="verde">${moeda(x.comissao)}</b></div></div>`).join('') : vazio('Nada no período.')}
      ${d.pelo_plano.length ? `<div class="box-tit" style="margin-top:12px"><i class="bi bi-gem"></i> Pelo Clube Gold (${d.pelo_plano.length})</div>
        ${d.pelo_plano.map(x => `<div class="v14-linha"><div><strong>${esc(x.cliente)}</strong><span>${dataBR(x.data)} · ${esc(x.servico || '')}</span></div></div>`).join('')}` : ''}
      <div class="box-tit" style="margin-top:12px"><i class="bi bi-wallet2"></i> Vales e pagamentos</div>
      ${d.saidas.length ? d.saidas.map(x => `<div class="v14-linha"><div><strong>${esc(x.categoria)}</strong><span>${dataBR(x.data)} · ${esc(x.descricao || '')}</span></div>
        <div class="v15-dir"><b class="vermelho">− ${moeda(x.valor)}</b><button class="v15-x" onclick="TIME.apagar('${x.id}')" aria-label="Apagar"><i class="bi bi-trash"></i></button></div></div>`).join('') : vazio('Nenhum vale ou pagamento no período.')}`, true);
  },
  async apagar(id){
    if (!TIME._conf || TIME._conf !== id) { TIME._conf = id; return DB.toast('Toque de novo na lixeira para apagar.', 'aviso'); }
    TIME._conf = null;
    if (await acao('financeiro_excluir', { p_id: id }, null, 'Apagado.')) { fechar(); navegar('comissoes', { ini: EQ.ini, fim: EQ.fim }); }
  },
  textoWa(b, d){
    const s = saldo(b);
    return `*Extrato · ${b.nome}*\n${d.barbearia}\nPeríodo: ${dataBR(d.ini)} a ${dataBR(d.fim)}\n\n`
      + `Atendimentos: ${b.atendimentos} (${b.pelo_plano} pelo Clube Gold)\nFaturou: ${moeda(b.faturado)}\n  • serviços: ${moeda(b.servicos)}\n  • produtos: ${moeda(b.produtos)}\n`
      + `Comissão (${num(b.pct)}%): ${moeda(b.comissao)}\nVales: − ${moeda(b.vales)}\nJá pago: − ${moeda(b.pagos)}\n*${s >= 0 ? 'A receber' : 'Pago a mais'}: ${moeda(Math.abs(s))}*\n\nDeus abençoe seu trabalho! 🙏`;
  },
  resumoWa(){
    const L = EQ.barbeiros.map(b => `• ${b.nome}: ${b.atendimentos} atend. · faturou ${moeda(b.faturado)} · comissão ${moeda(b.comissao)} · falta ${moeda(Math.max(saldo(b), 0))}`);
    window.open(`https://wa.me/?text=${encodeURIComponent(`*Equipe · ${dataBR(EQ.ini)} a ${dataBR(EQ.fim)}*\n\n${L.join('\n')}`)}`, '_blank', 'noopener');
  },
  /* página limpa para imprimir ou salvar em PDF */
  imprimir(id){
    const b = EQ.barbeiros.find(x => x.id === id), d = EXT, s = saldo(b);
    const linhas = d.entradas.map(x => `<tr><td>${dataBR(x.data)}</td><td>${esc(x.descricao || x.categoria)}</td><td>${FORMAS[x.forma] || esc(x.forma || '')}</td><td class="n">${moeda(x.valor)}</td><td class="n">${moeda(x.comissao)}</td></tr>`).join('');
    const saidas = d.saidas.map(x => `<tr><td>${dataBR(x.data)}</td><td>${esc(x.categoria)} · ${esc(x.descricao || '')}</td><td></td><td></td><td class="n">− ${moeda(x.valor)}</td></tr>`).join('');
    imprimirPagina(`Extrato ${b.nome}`, `<h1>${esc(d.barbearia)}</h1><h2>Extrato de ${esc(b.nome)}</h2><p>${dataBR(d.ini)} a ${dataBR(d.fim)} · comissão de ${num(b.pct)}%</p>
      <div class="res"><div><span>Atendimentos</span><b>${b.atendimentos}</b></div><div><span>Faturou</span><b>${moeda(b.faturado)}</b></div><div><span>Comissão</span><b>${moeda(b.comissao)}</b></div>
      <div><span>Vales + pagos</span><b>${moeda(num(b.vales) + num(b.pagos))}</b></div><div class="dest"><span>${s >= 0 ? 'A receber' : 'Pago a mais'}</span><b>${moeda(Math.abs(s))}</b></div></div>
      <table><thead><tr><th>Data</th><th>Descrição</th><th>Forma</th><th class="n">Valor</th><th class="n">Comissão</th></tr></thead><tbody>${linhas}${saidas}</tbody></table>
      ${d.pelo_plano.length ? `<p>Atendimentos pelo Clube Gold no período: ${d.pelo_plano.length}</p>` : ''}
      <p class="ass">Recebi o valor acima. ______________________________ ${esc(b.nome)}</p>`);
  },
};

/* abre uma janela com a página pronta e chama a impressão (dá para salvar como PDF) */
window.imprimirPagina = function(titulo, corpo){
  const w = window.open('', '_blank');
  if (!w) return DB.toast('Libere as janelas (pop-up) para imprimir.', 'aviso');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:28px;font-size:13px}
    h1{font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:#8a6d1d;margin:0}h2{font-size:20px;margin:4px 0}
    p{margin:4px 0 10px;color:#444}.res{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:14px 0}
    .res div{border:1px solid #ddd;border-radius:8px;padding:8px 10px}.res span{display:block;font-size:11px;color:#666}.res b{font-size:15px}
    .res .dest{border-color:#c9a84c;background:#fbf6e7}table{width:100%;border-collapse:collapse;margin-top:10px}
    th,td{border-bottom:1px solid #e5e5e5;padding:6px 4px;text-align:left}th{font-size:11px;text-transform:uppercase;color:#666}
    .n{text-align:right;white-space:nowrap}.ass{margin-top:40px}h3{margin:18px 0 6px;font-size:14px}
    @media print{body{margin:12mm}}</style></head><body>${corpo}<script>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
};
})();
