/* ═══════════════════════════════════════════════
   v15-proposito.js · Mordomia (fase 3)
   Meta com propósito (modo TV e imagem para o grupo) · Lucro real ·
   Preço justo · Reajuste · Frequência
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, num, numBR, pct, primeiro, rpc, acao, funcao, tela, janela, fechar, kpi, wa, vazio, abas, seletorMes, barras, ranking, mesAtual, nomeMes } = V15;
let M = null, PJ = null, RJ = null, FQ = null, timerTV = null;

/* ───────── Meta com propósito ───────── */
TELAS.meta = (p = {}) => {
  const mes = p.mes || mesAtual();
  return tela('Meta com propósito', () => rpc('meta_painel', { p_mes: mes }), d => {
    M = d;
    const meta = d.meta, pctR = meta ? num(d.realizado) / num(meta.valor) * 100 : 0, falta = meta ? Math.max(num(meta.valor) - num(d.realizado), 0) : 0;
    const palavra = palavraDoDia();
    if (!meta) return `<div class="section-header"><h2>Meta com propósito</h2></div>${seletorMes('meta', mes)}
      <div class="section-box v15-centro"><i class="bi bi-bullseye" style="font-size:2rem;color:var(--accent)"></i>
        <h3 style="margin:8px 0">Ainda não tem meta para ${nomeMes(mes)}</h3>
        <p class="text-sm text-muted" style="margin-bottom:12px">Defina o valor do mês, o prêmio da equipe e o propósito por trás do número.</p>
        ${d.admin ? `<button class="btn-modal primario" style="max-width:260px;margin:0 auto" onclick="META.editar()"><i class="bi bi-bullseye"></i> Definir meta</button>` : '<p class="text-sm">Peça ao administrador para definir.</p>'}
        ${d.historico.some(h => h.meta) ? `<div class="sep"></div>${ranking(d.historico.map(h => ({ rot: nomeMes(h.mes), val: h.realizado, sub: h.meta ? `meta ${moeda(h.meta)}` : 'sem meta' })))}` : ''}</div>`;
    const ref = d.serie.map((x, i) => ({ rot: String(+x.dia.slice(8)), val: x.acumulado }));
    return `
<div class="section-header"><h2>Meta com propósito</h2><div class="v15-topo-acoes">
  <button class="btn-topo" onclick="META.tv()"><i class="bi bi-tv"></i> Modo TV</button>
  <button class="btn-topo" onclick="META.imagem()"><i class="bi bi-image"></i> Imagem para o grupo</button>
  ${d.admin ? `<button class="btn-topo primario" onclick="META.editar()"><i class="bi bi-pencil"></i> Meta</button>` : ''}</div></div>
${seletorMes('meta', mes)}
<div class="v15-meta">
  <div class="v15-anel" style="--p:${Math.min(pctR, 100)}"><div><b>${Math.round(pctR)}%</b><span>da meta</span></div></div>
  <div class="v15-meta-txt">
    <span class="v14-tag"><i class="bi bi-bullseye"></i> ${nomeMes(mes)}</span>
    <h2>${moeda(d.realizado)} <small>de ${moeda(meta.valor)}</small></h2>
    <p>${falta > 0 ? `Faltam <b>${moeda(falta)}</b>${d.dias_restantes ? ` · <b>${moeda(d.por_dia_necessario)}</b> por dia nos ${d.dias_restantes} dia(s) aberto(s) que restam` : ''}` : '<b class="verde">Meta batida! Glória a Deus.</b>'}</p>
    ${meta.premio ? `<p><i class="bi bi-trophy" style="color:var(--accent)"></i> Prêmio da equipe: <b>${esc(meta.premio)}</b></p>` : ''}
    ${meta.proposito ? `<p class="v15-proposito"><i class="bi bi-heart"></i> ${esc(meta.proposito)}</p>` : ''}
  </div>
</div>
<div class="v14-kpis">
  ${kpi('Hoje', moeda(d.feito_hoje), d.por_dia_necessario ? `precisa ${moeda(d.por_dia_necessario)} por dia` : '', 'destaque')}
  ${kpi('Projeção do mês', d.projecao ? moeda(d.projecao) : '—', d.projecao ? (num(d.projecao) >= num(meta.valor) ? '<span class="verde">no ritmo de bater</span>' : `<span class="vermelho">${moeda(num(meta.valor) - num(d.projecao))} abaixo</span>`) : 'precisa de alguns dias')}
  ${kpi('Dias abertos', `${d.dias_passados}/${d.dias_abertos}`, `${d.dias_restantes} pela frente`)}
  ${kpi('Palavra', esc(palavra.ref), esc(palavra.texto.slice(0, 60)) + (palavra.texto.length > 60 ? '…' : ''))}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-graph-up-arrow"></i> Caminho até a meta (acumulado)</div>${barras(ref, { densas: true })}</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Cada um somando</div>${ranking(d.barbeiros.map(b => ({ rot: b.nome, val: b.valor, sub: b.atendimentos + ' atendimento(s)' })))}
    <p class="text-sm text-muted" style="margin-top:6px">Não é competição: é a equipe junta chegando lá. Mensalidades do Clube Gold e vendas avulsas entram no total, sem barbeiro.</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Últimos meses</div>${ranking(d.historico.map(h => ({ rot: nomeMes(h.mes), val: h.realizado, sub: h.meta ? `meta ${moeda(h.meta)} · ${Math.round(num(h.realizado) / num(h.meta) * 100)}%` : 'sem meta' })))}</div>
</div>`;
  });
};
const META = window.META = {
  editar(){
    const m = M.meta || {};
    janela('<i class="bi bi-bullseye"></i> Meta de ' + nomeMes(M.mes), `
      <div class="campo"><label for="mtValor">Valor da meta (R$)</label><input id="mtValor" inputmode="decimal" value="${m.valor ? String(m.valor).replace('.', ',') : ''}" placeholder="Ex.: 30.000"></div>
      <div class="campo"><label for="mtPremio">Prêmio da equipe (opcional)</label><input id="mtPremio" maxlength="120" value="${esc(m.premio || '')}" placeholder="Ex.: churrasco de confraternização"></div>
      <div class="campo"><label for="mtProp">Propósito (opcional)</label><input id="mtProp" maxlength="160" value="${esc(m.proposito || '')}" placeholder="Ex.: cuidar bem de cada cliente que Deus mandar"></div>
      <button class="btn-modal primario" id="mtOk" onclick="META.salvar()"><i class="bi bi-check2"></i> Salvar meta</button>`);
  },
  async salvar(){
    if (await acao('meta_salvar', { p_mes: M.mes, p_valor: numBR(document.getElementById('mtValor').value), p_premio: document.getElementById('mtPremio').value,
      p_proposito: document.getElementById('mtProp').value }, document.getElementById('mtOk'), 'Meta salva.')) { fechar(); navegar('meta', { mes: M.mes }); }
  },
  tv(){
    const desenhar = d => {
      const meta = d.meta, pr = meta ? Math.min(num(d.realizado) / num(meta.valor) * 100, 100) : 0, p = palavraDoDia();
      return `<button class="v15-tv-sair" onclick="META.sairTv()" aria-label="Sair do modo TV">×</button>
        <div class="v15-tv-topo"><img src="${esc(CONFIG.LOGO || '')}" alt="" onerror="this.remove()"><span>${new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long' })}</span></div>
        <div class="v15-tv-meio"><div class="v15-anel grande" style="--p:${pr}"><div><b>${Math.round(pr)}%</b><span>da meta</span></div></div>
          <div><h1>${moeda(d.realizado)}</h1><h3>de ${meta ? moeda(meta.valor) : '—'} em ${nomeMes(d.mes)}</h3>
          ${meta && num(meta.valor) > num(d.realizado) ? `<p>Faltam <b>${moeda(num(meta.valor) - num(d.realizado))}</b> · hoje: <b>${moeda(d.feito_hoje)}</b></p>` : '<p><b>Meta batida! Glória a Deus.</b></p>'}
          ${meta && meta.premio ? `<p><i class="bi bi-trophy"></i> ${esc(meta.premio)}</p>` : ''}</div></div>
        <blockquote>“${esc(p.texto)}” <cite>${esc(p.ref)}</cite></blockquote>`;
    };
    let el = document.getElementById('v15Tv');
    if (!el) { el = document.createElement('div'); el.id = 'v15Tv'; el.className = 'v15-tv'; document.body.appendChild(el); }
    el.innerHTML = desenhar(M); el.hidden = false;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    clearInterval(timerTV);
    timerTV = setInterval(async () => { try { M = await rpc('meta_painel', { p_mes: M.mes }); el.innerHTML = desenhar(M); } catch(_){} }, 60000);
  },
  sairTv(){ clearInterval(timerTV); const el = document.getElementById('v15Tv'); if (el) el.hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); },
  /* imagem 1080x1350 para o grupo da equipe */
  async imagem(){
    const d = M, meta = d.meta, pr = meta ? num(d.realizado) / num(meta.valor) : 0, p = palavraDoDia();
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const g = c.getContext('2d'), ouro = CONFIG.COR || '#c9a84c';
    try { await document.fonts.ready; } catch(_){}
    g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, 1080, 1350);
    const gr = g.createRadialGradient(540, 520, 50, 540, 520, 700); gr.addColorStop(0, 'rgba(201,168,76,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350);
    g.textAlign = 'center'; g.fillStyle = ouro; g.font = '600 38px Cinzel, Georgia, serif';
    g.fillText((CONFIG.BARBEARIA_NOME || 'Barbearia').toUpperCase(), 540, 120);
    g.fillStyle = '#bbb'; g.font = '32px system-ui, sans-serif'; g.fillText('Meta de ' + nomeMes(d.mes), 540, 175);
    g.lineWidth = 46; g.strokeStyle = '#262626'; g.beginPath(); g.arc(540, 520, 230, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = ouro; g.lineCap = 'round'; g.beginPath(); g.arc(540, 520, 230, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(pr, 1)); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 120px system-ui, sans-serif'; g.fillText(Math.round(pr * 100) + '%', 540, 560);
    g.fillStyle = '#aaa'; g.font = '32px system-ui, sans-serif'; g.fillText('da meta', 540, 610);
    g.fillStyle = '#fff'; g.font = '700 64px system-ui, sans-serif'; g.fillText(moeda(d.realizado), 540, 860);
    g.fillStyle = '#aaa'; g.font = '34px system-ui, sans-serif'; g.fillText(meta ? 'de ' + moeda(meta.valor) : '', 540, 912);
    if (meta && meta.premio) { g.fillStyle = ouro; g.font = '600 34px system-ui, sans-serif'; g.fillText('Prêmio: ' + meta.premio, 540, 985); }
    g.fillStyle = '#ddd'; g.font = 'italic 32px Georgia, serif';
    const linhas = [], pal = ('“' + p.texto + '”').split(' '); let l = '';
    pal.forEach(w => { if (g.measureText(l + ' ' + w).width > 900) { linhas.push(l.trim()); l = w; } else l += ' ' + w; }); linhas.push(l.trim());
    linhas.slice(0, 4).forEach((t, i) => g.fillText(t, 540, 1110 + i * 44));
    g.fillStyle = ouro; g.font = '600 28px system-ui, sans-serif'; g.fillText(p.ref, 540, 1110 + Math.min(linhas.length, 4) * 44 + 14);
    c.toBlob(async b => {
      const arq = new File([b], `meta-${d.mes}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arq] })) { try { await navigator.share({ files: [arq], title: 'Meta do mês' }); return; } catch(_){ } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = arq.name; a.click();
      DB.toast('Imagem baixada. Mande no grupo da equipe.', 'sucesso');
    }, 'image/png');
  },
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') META.sairTv(); });

/* ───────── Lucro real ───────── */
let LR = null;
TELAS.lucro = (p = {}) => {
  const mes = p.mes || mesAtual();
  return tela('Lucro real', () => rpc('lucro_real', { p_mes: mes }), d => {
    LR = d;
    const lucro = num(d.lucro), bruto = num(d.lucro_bruto);
    const L = (t, v, s, cls) => `<div class="v14-linha ${cls || ''}"><div><strong>${t}</strong>${s ? `<span>${s}</span>` : ''}</div><b class="${v < 0 ? 'vermelho' : 'verde'}">${v < 0 ? '−' : ''} ${moeda(Math.abs(v))}</b></div>`;
    return `
<div class="section-header"><h2>Lucro real</h2><div class="v15-topo-acoes">
  <button class="btn-topo" onclick="LUCRO.fechamento()"><i class="bi bi-printer"></i> Fechamento (PDF)</button>
  <button class="btn-topo" onclick="CONTAS.nova('saida')"><i class="bi bi-arrow-repeat"></i> Gasto fixo</button>
  <button class="btn-topo primario" onclick="FIN.lancar('saida')"><i class="bi bi-plus-lg"></i> Lançar gasto</button></div></div>
${seletorMes('lucro', mes)}
<div class="v14-kpis">
  ${kpi('Entrou (faturamento)', moeda(d.receita), 'tudo o que foi recebido', 'destaque')}
  ${kpi('Lucro bruto', `<span class="${bruto >= 0 ? 'verde' : 'vermelho'}">${moeda(bruto)}</span>`, 'depois da equipe e das taxas')}
  ${kpi('Lucro líquido', `<span class="${lucro >= 0 ? 'verde' : 'vermelho'}">${moeda(lucro)}</span>`, `margem de ${pct(d.margem)} · depois de tudo`)}
  ${kpi('Ponto de equilíbrio', d.ponto_equilibrio ? moeda(d.ponto_equilibrio) : '—', 'quanto precisa entrar para pagar tudo')}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-calculator"></i> Do faturamento ao lucro líquido</div>
  ${L('Entrou (faturamento)', num(d.receita))}
  ${L('Comissões da equipe', -num(d.comissoes), '<a href="#" onclick="event.preventDefault();navegar(\'comissoes\')">ver cada barbeiro</a>')}
  ${L('Taxas (Asaas, maquininha)', -num(d.taxas), num(d.taxas) ? '' : 'nenhuma lançada')}
  ${num(d.taxa_cartao_estimada) ? L(`Taxa do cartão estimada (${pct(d.taxa_cartao_pct)})`, -num(d.taxa_cartao_estimada), 'estimativa: lance as taxas reais para ficar exato') : ''}
  ${L('Lucro bruto', bruto, 'o que sobra para a casa', 'v15-total')}
  ${L('Despesas da casa', -num(d.despesas), 'aluguel, luz, produtos, impostos…')}
  ${L('Pró-labore', -num(d.prolabore), num(d.prolabore) ? 'o salário do dono' : 'lance na categoria Pró-labore')}
  ${L('Lucro líquido', lucro, 'o que realmente sobrou', 'v15-total')}
  ${num(d.retiradas) ? `<p class="text-sm text-muted" style="margin-top:8px">Retiradas do dono no mês (fora o pró-labore): ${moeda(d.retiradas)}. Elas saem do lucro, não são despesa.</p>` : ''}
  ${num(d.a_pagar_mes) ? `<p class="v14-alerta" style="margin-top:10px"><i class="bi bi-exclamation-circle"></i> Ainda há ${moeda(d.a_pagar_mes)} em contas a pagar neste mês que não entraram na conta.</p>` : ''}</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-down-circle" style="color:var(--verde)"></i> De onde entrou</div>${ranking(d.receitas.map(x => ({ rot: x.categoria, val: x.valor })))}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-arrow-up-circle" style="color:var(--vermelho)"></i> Despesas da casa</div>${ranking(d.despesas_lista.map(x => ({ rot: x.categoria, val: x.valor })))}</div>
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Últimos meses</div>
  ${d.historico.length ? d.historico.map(h => `<div class="v14-linha"><div><strong>${nomeMes(h.mes)}</strong><span>faturamento ${moeda(h.receita)}</span></div><b class="${num(h.lucro) >= 0 ? 'verde' : 'vermelho'}">${moeda(h.lucro)}</b></div>`).join('') : vazio('Sem histórico ainda.')}
  <p class="text-sm text-muted" style="margin-top:8px">Categorias que o sistema entende: <b>Pró-labore</b> (salário do dono), <b>Retirada</b> (lucro que o dono tira), <b>Vale</b> e <b>Comissão</b> (lançados em Equipe e comissões). Todo o resto é despesa da casa.</p></div>`;
  });
};
window.LUCRO = {
  async fechamento(){
    const d = LR, [y, m] = d.mes.split('-').map(Number), fim = `${d.mes}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
    let eq; try { eq = await rpc('equipe_painel', { p_ini: `${d.mes}-01`, p_fim: fim }); } catch(e){ eq = { barbeiros: [] }; }
    const tr = (t, v, cls = '') => `<tr class="${cls}"><td>${t}</td><td class="n">${v < 0 ? '− ' : ''}${moeda(Math.abs(v))}</td></tr>`;
    imprimirPagina(`Fechamento ${d.mes}`, `<h1>${esc(CONFIG.BARBEARIA_NOME || '')}</h1><h2>Fechamento de ${nomeMes(d.mes)}</h2>
      <div class="res"><div><span>Faturamento</span><b>${moeda(d.receita)}</b></div><div><span>Lucro bruto</span><b>${moeda(d.lucro_bruto)}</b></div>
        <div class="dest"><span>Lucro líquido</span><b>${moeda(d.lucro)}</b></div><div><span>Margem</span><b>${pct(d.margem)}</b></div></div>
      <h3>Resultado</h3><table><tbody>${tr('Faturamento', num(d.receita))}${tr('Comissões', -num(d.comissoes))}${tr('Taxas', -(num(d.taxas) + num(d.taxa_cartao_estimada)))}
        ${tr('<b>Lucro bruto</b>', num(d.lucro_bruto))}${tr('Despesas da casa', -num(d.despesas))}${tr('Pró-labore', -num(d.prolabore))}${tr('<b>Lucro líquido</b>', num(d.lucro))}</tbody></table>
      <h3>Entradas por categoria</h3><table><tbody>${d.receitas.map(x => tr(esc(x.categoria), num(x.valor))).join('')}</tbody></table>
      <h3>Despesas por categoria</h3><table><tbody>${d.despesas_lista.map(x => tr(esc(x.categoria), -num(x.valor))).join('') || '<tr><td>Nenhuma</td><td></td></tr>'}</tbody></table>
      <h3>Equipe</h3><table><thead><tr><th>Barbeiro</th><th class="n">Atend.</th><th class="n">Faturou</th><th class="n">Comissão</th><th class="n">Vales + pagos</th></tr></thead><tbody>
        ${eq.barbeiros.map(b => `<tr><td>${esc(b.nome)}</td><td class="n">${b.atendimentos}</td><td class="n">${moeda(b.faturado)}</td><td class="n">${moeda(b.comissao)}</td><td class="n">${moeda(num(b.vales) + num(b.pagos))}</td></tr>`).join('')}</tbody></table>`);
  },
};

/* ───────── Preço justo ───────── */
TELAS.precojusto = () => tela('Preço justo', () => rpc('preco_justo'), d => {
  PJ = d;
  const sem = d.custo_fixo == null;
  return `
<div class="section-header"><h2>Preço justo</h2><button class="btn-topo" onclick="PRECO.ajustes()"><i class="bi bi-sliders"></i> Ajustes</button></div>
<p class="text-sm text-muted" style="margin-bottom:12px">Quanto cada serviço custa de verdade (tempo da casa, material, comissão e taxa) e qual preço paga tudo e ainda deixa ${pct(d.lucro_desejado)} de lucro.</p>
${sem ? `<div class="v14-alerta"><i class="bi bi-exclamation-circle"></i> Falta o custo fixo do mês (aluguel, luz, água…). <a href="#" onclick="event.preventDefault();PRECO.ajustes()">Digite o valor</a> ou lance as despesas no Financeiro.</div>` : ''}
<div class="v14-kpis">
  ${kpi('Custo fixo do mês', d.custo_fixo != null ? moeda(d.custo_fixo) : '—', d.custo_fixo_digitado != null ? 'digitado por você' : 'média das despesas dos últimos 3 meses', 'destaque')}
  ${kpi('Custo de cada minuto', d.custo_minuto != null ? moeda(d.custo_minuto) : '—', `${Number(d.minutos_mes).toLocaleString('pt-BR')} min atendidos por mês`)}
  ${kpi('Comissão média', pct(d.comissao_media), `taxa média ${pct(d.taxa_media)}`)}
  ${kpi('Ocupação (90 dias)', d.ocupacao_90d != null ? pct(d.ocupacao_90d) : '—', d.ocupacao_estimada ? 'pouco histórico ainda: a conta usa 60%' : 'do tempo de agenda aberto')}
</div>
<div class="section-box"><div class="v15-tabela"><table><thead><tr><th>Serviço</th><th>Tempo</th><th>Material</th><th>Custo</th><th>Mínimo</th><th>Preço justo</th><th>Hoje</th><th></th></tr></thead><tbody>
${d.servicos.map(s => { const ok = s.justo == null ? '' : num(s.preco) >= num(s.justo) ? 'verde' : num(s.preco) >= num(s.minimo) ? 'amarelo' : 'vermelho';
  return `<tr><td><b>${esc(s.nome)}</b><small>${s.qtd_90d} em 90 dias</small></td><td>${s.duracao} min</td>
    <td><button class="v15-edit" onclick="PRECO.material('${s.id}')">${moeda(s.material)} <i class="bi bi-pencil"></i></button></td>
    <td>${s.custo != null ? moeda(s.custo) : '—'}</td><td>${s.minimo != null ? moeda(s.minimo) : '—'}</td><td><b>${s.justo != null ? moeda(s.justo) : '—'}</b></td>
    <td><span class="badge ${ok}">${moeda(s.preco)}</span></td>
    <td>${ok === 'vermelho' ? '<small class="vermelho">abaixo do custo</small>' : ok === 'amarelo' ? '<small>sem o lucro desejado</small>' : ok ? '<small class="verde">ok</small>' : ''}</td></tr>`; }).join('')}
</tbody></table></div>
<p class="text-sm text-muted" style="margin-top:8px"><b>Mínimo</b> só paga os custos. <b>Preço justo</b> paga tudo e deixa o lucro desejado. Para mudar os preços, use <a href="#" onclick="event.preventDefault();navegar('reajuste')">Reajuste</a>.</p></div>`;
});
window.PRECO = {
  ajustes(){
    janela('<i class="bi bi-sliders"></i> Ajustes do preço justo', `
      <div class="campo"><label for="pjFixo">Custo fixo por mês (R$)</label><input id="pjFixo" inputmode="decimal" value="${PJ.custo_fixo_digitado != null ? String(PJ.custo_fixo_digitado).replace('.', ',') : ''}" placeholder="${PJ.custo_fixo_auto ? 'automático: ' + moeda(PJ.custo_fixo_auto) : 'aluguel + luz + água + internet…'}"></div>
      <p class="text-sm text-muted" style="margin:-4px 0 10px">Deixe em branco para usar a média das despesas lançadas nos últimos 3 meses.</p>
      <div class="campo-row"><div class="campo"><label for="pjLucro">Lucro desejado (%)</label><input id="pjLucro" inputmode="decimal" value="${PJ.lucro_desejado}"></div>
        <div class="campo"><label for="pjTaxa">Taxa do cartão (%)</label><input id="pjTaxa" inputmode="decimal" value="${PJ.taxa_cartao_pct}"></div></div>
      <button class="btn-modal primario" id="pjOk" onclick="PRECO.salvar()"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvar(){
    const f = document.getElementById('pjFixo').value.trim();
    if (await acao('ajustes_salvar', { p_dados: { custo_fixo_mensal: f ? String(numBR(f)) : '', lucro_desejado_pct: numBR(document.getElementById('pjLucro').value),
      taxa_cartao_pct: numBR(document.getElementById('pjTaxa').value) } }, document.getElementById('pjOk'), 'Ajustes salvos.')) { fechar(); navegar('precojusto'); }
  },
  material(id){
    const s = PJ.servicos.find(x => x.id === id);
    janela('<i class="bi bi-droplet"></i> Material de ' + esc(s.nome), `<p class="text-sm text-muted" style="margin-bottom:10px">Quanto se gasta de produto em cada atendimento (lâmina, creme, toalha, química…).</p>
      <div class="campo"><label for="pjMat">Custo do material (R$)</label><input id="pjMat" inputmode="decimal" value="${String(s.material).replace('.', ',')}"></div>
      <button class="btn-modal primario" id="pmOk" onclick="PRECO.salvarMat('${id}')"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarMat(id){ if (await acao('servico_custo_salvar', { p_servico: id, p_custo: numBR(document.getElementById('pjMat').value) }, document.getElementById('pmOk'), 'Salvo.')) { fechar(); navegar('precojusto'); } },
};

/* ───────── Reajuste ───────── */
TELAS.reajuste = () => tela('Reajuste', () => rpc('reajuste_base'), d => {
  RJ = d;
  const linha = (x, tipo) => `<label class="v15-rj"><input type="checkbox" data-rj="${tipo}" value="${x.id}" checked onchange="REAJ.previa()">
    <span><b>${esc(x.nome)}</b><small>${tipo === 'servico' ? `${x.qtd_90d} vendidos em 90 dias` : `${x.assinantes} assinante(s)${x.pelo_asaas ? ` · ${x.pelo_asaas} no automático` : ''}`} · último reajuste: ${x.ultimo ? dataBR(x.ultimo) : 'nunca'}</small></span>
    <span class="v15-rj-v"><s>${moeda(x.preco)}</s> <b data-novo="${x.id}">${moeda(x.preco)}</b></span></label>`;
  return `
<div class="section-header"><h2>Reajuste</h2></div>
<p class="text-sm text-muted" style="margin-bottom:12px">Veja o efeito antes de mudar. A inflação dos últimos 12 meses é uma boa referência (consulte o IPCA). Avise os clientes com antecedência.</p>
<div class="section-box"><div class="campo-row">
  <div class="campo"><label for="rjPct">Reajuste (%)</label><input id="rjPct" inputmode="decimal" value="5" oninput="REAJ.previa()"></div>
  <div class="campo"><label for="rjArr">Arredondar para</label><select id="rjArr" onchange="REAJ.previa()"><option value="1">R$ 1</option><option value="5" selected>R$ 5</option><option value="0.1">R$ 0,10</option><option value="0.01">sem arredondar</option></select></div></div>
  <div class="v14-kpis" id="rjImpacto"></div></div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-scissors"></i> Serviços</div>${d.servicos.map(x => linha(x, 'servico')).join('') || vazio('Nenhum serviço.')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-gem"></i> Planos do Clube Gold</div>${d.planos.map(x => linha(x, 'plano')).join('') || vazio('Nenhum plano.')}
    <p class="text-sm text-muted" style="margin-top:8px">O novo valor vale para as próximas mensalidades. Nos planos cobrados pelo Asaas, o valor da cobrança automática é atualizado junto.</p></div>
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-chat-heart"></i> Aviso para os clientes</div>
  <textarea id="rjMsg" rows="4" class="v15-texto">Oi! Passando com carinho para avisar que, a partir do dia __/__, alguns valores da barbearia vão ter um pequeno ajuste. Seguimos com o mesmo cuidado de sempre com você. Deus abençoe!</textarea>
  <button class="btn-modal secundario" onclick="navigator.clipboard.writeText(document.getElementById('rjMsg').value).then(()=>DB.toast('Mensagem copiada','sucesso'))"><i class="bi bi-copy"></i> Copiar mensagem</button>
  <p class="text-sm text-muted" style="margin-top:6px">Use em Campanhas para mandar a quem você escolher.</p></div>
<button class="btn-modal primario" id="rjOk" onclick="REAJ.aplicar()"><i class="bi bi-check2-circle"></i> Aplicar reajuste</button>
${d.historico.length ? `<div class="section-box" style="margin-top:14px"><div class="box-tit"><i class="bi bi-clock-history"></i> Mudanças de preço</div>
  ${d.historico.map(h => `<div class="v14-linha"><div><strong>${esc(h.nome)}</strong><span>${dataBR(h.quando)} · ${h.tipo === 'plano' ? 'plano' : 'serviço'}</span></div><span>${moeda(h.de)} → <b>${moeda(h.para)}</b></span></div>`).join('')}</div>` : ''}`;
});
TELAS.reajusteDepois = () => REAJ.previa();
const REAJ = window.REAJ = {
  novo(preco){ const p = numBR(document.getElementById('rjPct').value), a = Number(document.getElementById('rjArr').value);
    return Math.ceil(Math.round(num(preco) * (1 + p / 100) / a * 1e6) / 1e6) * a; },
  previa(){
    if (!RJ || !document.getElementById('rjPct')) return;
    let servMes = 0, planMes = 0;
    document.querySelectorAll('[data-rj]').forEach(ch => {
      const tipo = ch.dataset.rj, x = (tipo === 'servico' ? RJ.servicos : RJ.planos).find(i => i.id === ch.value);
      const n = ch.checked ? REAJ.novo(x.preco) : num(x.preco), el = document.querySelector(`[data-novo="${x.id}"]`);
      el.textContent = moeda(n); el.classList.toggle('verde', n > num(x.preco));
      if (tipo === 'servico') servMes += (n - num(x.preco)) * num(x.qtd_90d) / 3; else planMes += (n - num(x.preco)) * num(x.assinantes);
    });
    document.getElementById('rjImpacto').innerHTML = kpi('Serviços', `+ ${moeda(servMes)}`, 'por mês, se vender igual', 'destaque') + kpi('Clube Gold', `+ ${moeda(planMes)}`, 'por mês, com os assinantes de hoje') + kpi('Total', `+ ${moeda(servMes + planMes)}`, 'por mês');
  },
  async aplicar(){
    const pctV = numBR(document.getElementById('rjPct').value);
    const serv = [...document.querySelectorAll('[data-rj="servico"]:checked')].map(c => c.value), plan = [...document.querySelectorAll('[data-rj="plano"]:checked')].map(c => c.value);
    if (!serv.length && !plan.length) return DB.toast('Marque pelo menos um item.', 'aviso');
    if (!confirmar.ok) { confirmar.ok = true; DB.toast(`Toque de novo em "Aplicar" para confirmar ${String(pctV).replace('.', ',')}% em ${serv.length + plan.length} item(ns).`, 'aviso', 6000); setTimeout(() => confirmar.ok = false, 6000); return; }
    confirmar.ok = false;
    const r = await acao('reajuste_aplicar', { p_pct: pctV, p_servicos: serv, p_planos: plan, p_arredondar: Number(document.getElementById('rjArr').value) }, document.getElementById('rjOk'));
    if (!r) return;
    let extra = '';
    for (const id of plan) { const x = RJ.planos.find(i => i.id === id); if (x && x.pelo_asaas) { const s = await funcao('asaas', { acao: 'atualizar_valor', plano_id: id }); if (s) extra += ` ${s.atualizadas} cobrança(s) automática(s) atualizada(s).`; } }
    DB.toast(`Reajuste aplicado: ${r.servicos} serviço(s) e ${r.planos} plano(s).${extra}`, 'sucesso', 6000);
    navegar('reajuste');
  },
};
const confirmar = { ok: false };

/* ───────── Frequência ───────── */
const SIT = { atrasado:['amarelo', 'Atrasado'], nao_voltou:['vermelho', 'Não voltou'], sumido:['vermelho', 'Sumido'], novo:['azul', 'Novo'], em_dia:['verde', 'Em dia'] };
TELAS.frequencia = (p = {}) => tela('Frequência', () => rpc('frequencia'), d => {
  FQ = d;
  const R = d.resumo, F = d.faixas;
  const f = p.filtro || (R.atrasados ? 'atrasado' : R.nao_voltaram ? 'nao_voltou' : R.sumidos ? 'sumido' : 'todos');
  const lista = d.lista.filter(x => f === 'todos' || x.situacao === f);
  const msg = x => x.situacao === 'novo' ? `Oi, ${primeiro(x.nome)}! Obrigado pela visita. Quando quiser voltar, é só chamar que a gente reserva seu horário. Deus abençoe!`
    : `Oi, ${primeiro(x.nome)}! Sentimos sua falta aqui na barbearia. Já faz ${x.desde} dias desde o seu último corte. Quer que eu reserve um horário para você essa semana?`;
  return `
<div class="section-header"><h2>Frequência</h2></div>
<p class="text-sm text-muted" style="margin-bottom:12px">De quanto em quanto tempo cada cliente volta, e quem está passando do tempo dele. Considera o último ano.</p>
<div class="v14-kpis">
  ${kpi('Volta em média a cada', R.media_dias ? R.media_dias + ' dias' : '—', `${R.clientes} clientes atendidos`, 'destaque')}
  ${kpi('Passando do tempo', R.atrasados, 'vale uma mensagem')}
  ${kpi('Sumidos', R.sumidos, `mais de ${d.dias_sumido} dias sem vir`)}
  ${kpi('Voltaram em 60 dias', R.retorno_60 != null ? pct(R.retorno_60) : '—', 'de quem veio pela primeira vez')}
</div>
<div class="v14-duas">
  <div class="section-box"><div class="box-tit"><i class="bi bi-bar-chart-steps"></i> De quanto em quanto tempo voltam</div>
    ${ranking([['até 15 dias', F.ate15], ['16 a 30 dias', F.ate30], ['31 a 45 dias', F.ate45], ['46 a 60 dias', F.ate60], ['mais de 60', F.mais60]].map(([t, v]) => ({ rot: t, val: v })), v => v + ' cliente(s)')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Por barbeiro (último atendimento)</div>
    ${ranking(d.barbeiros.map(b => ({ rot: b.nome, val: b.clientes, sub: `volta a cada ${b.media || '—'} dias · ${b.sumidos} sumido(s)` })), v => v + ' cliente(s)')}</div>
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-person-heart"></i> Clientes
  <span class="v15-filtros">${[['atrasado', 'Atrasados', R.atrasados], ['nao_voltou', 'Não voltaram', R.nao_voltaram], ['sumido', 'Sumidos', R.sumidos], ['novo', 'Novos', R.novos], ['em_dia', 'Em dia', R.em_dia], ['todos', 'Todos']]
    .map(([k, t, n]) => `<button class="${k === f ? 'ativo' : ''}" onclick="navegar('frequencia',{filtro:'${k}'})">${t}${n != null ? ` (${n})` : ''}</button>`).join('')}</span></div>
  ${lista.length ? lista.map(x => `<div class="v14-linha"><div><strong>${esc(x.nome)}${x.plano ? ' <i class="bi bi-gem" style="color:var(--accent)" title="Clube Gold"></i>' : ''}</strong>
    <span>${x.visitas} visita(s) · última ${dataBR(x.ultima)} (${x.desde} dias)${x.media ? ` · costuma voltar a cada ${x.media} dias` : ''}${x.barbeiro ? ' · ' + esc(primeiro(x.barbeiro)) : ''}</span></div>
    <div class="v15-dir"><span class="badge ${SIT[x.situacao][0]}">${SIT[x.situacao][1]}</span>${wa(x.whatsapp, msg(x))}</div></div>`).join('') : vazio('Ninguém nesta lista.')}</div>`;
});
})();
