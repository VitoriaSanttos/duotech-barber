/* ═══════════════════════════════════════════════
   v90-dono.js · Painel do dono (no modelo do PUMP do CashBarber)
   - Faturamento consolidado dos últimos 12 meses: Empresa / Assinaturas / Avulso
   - Clientes atendidos e serviços realizados (dia anterior, semana, mês)
   - Agendamentos sem preferência de barbeiro (feitos pelo app)
   - Profissional que mais atende, clientes novos, avaliações e ticket médio
   Só o administrador vê (mesma trava do Financeiro).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, rpc, tela, kpi, vazio, seletorMes, mesAtual, nomeMes } = V15;
let D = null, FILTRO = 'empresa';
const mesCurto = m => { const n = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']; return n[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4); };
const k = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + ' mil' : String(Math.round(v));

function grafico(){
  const s = D.serie || [], vals = s.map(x => num(x[FILTRO])), max = Math.max(...vals, 1);
  const W = 1000, H = 260, pl = 54, pr = 18, pt = 16, pb = 34, w = W - pl - pr, h = H - pt - pb;
  const X = i => pl + (s.length > 1 ? i / (s.length - 1) * w : w / 2), Y = v => pt + h - v / max * h;
  const passo = Math.pow(10, Math.floor(Math.log10(max))) / (max / Math.pow(10, Math.floor(Math.log10(max))) < 3 ? 2 : 1);
  const linhas = []; for (let v = 0; v <= max; v += passo) linhas.push(v);
  const pts = vals.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:260px;display:block" role="img" aria-label="Faturamento por mês">
    ${linhas.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${k(v)}</text>`).join('')}
    <polygon points="${X(0)},${pt + h} ${pts} ${X(s.length - 1)},${pt + h}" fill="var(--accent,#C9A84C)" fill-opacity=".14"/>
    <polyline points="${pts}" fill="none" stroke="var(--accent,#C9A84C)" stroke-width="3" stroke-linejoin="round"/>
    ${vals.map((v, i) => `<g><circle cx="${X(i)}" cy="${Y(v)}" r="6" fill="var(--accent,#C9A84C)"/><title>${mesCurto(s[i].mes)}: ${moeda(v)}</title></g>
      <text x="${X(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".7">${mesCurto(s[i].mes)}</text>`).join('')}
  </svg>`;
}
const cartao = (ic, tit, corpo, link) => `<div class="section-box dn-card"><div class="box-tit"><i class="bi ${ic}"></i> ${tit}${link ? `<a class="v14-link" href="#" onclick="event.preventDefault();navegar('${link}')">Ver detalhes <i class="bi bi-chevron-right"></i></a>` : ''}</div>${corpo}</div>`;
const trio = itens => `<div class="dn-trio">${itens.map(([r, v]) => `<div><small>${r}</small><b>${v}</b></div>`).join('')}</div>`;

TELAS.dono = (p = {}) => {
  const mes = p.mes || mesAtual();
  if (p.filtro) FILTRO = p.filtro;
  return tela('Painel do dono', () => rpc('painel_dono', { p_mes: mes }), d => {
    if (d && d.erro) return `<div class="section-box">${esc(d.erro)}</div>`;
    D = d;
    const B = d.barbeiros || [], top = B.find(b => num(b.atendimentos) > 0), A = d.avaliacoes || {};
    const totalSerie = (d.serie || []).reduce((t, x) => t + num(x[FILTRO]), 0);
    return `
<style>
.dn-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}
.dn-card{margin:0}.dn-card .box-tit{display:flex;align-items:center;gap:6px}.dn-card .box-tit .v14-link{margin-left:auto;font-size:.8rem}
.dn-trio{display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));gap:8px;margin-top:6px}
.dn-trio div{background:var(--accent-m,rgba(201,168,76,.12));border-radius:10px;padding:8px 10px}
.dn-trio small{display:block;font-size:.72rem;opacity:.75}.dn-trio b{font-size:1.35rem;line-height:1.2}
.dn-filtro{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 8px}
.dn-filtro button{border:1px solid var(--accent,#C9A84C);background:none;color:inherit;border-radius:999px;padding:6px 14px;cursor:pointer;font-weight:600;min-height:36px}
.dn-filtro button.ativo{background:var(--accent,#C9A84C);color:#111}
.dn-barb{display:flex;align-items:center;gap:10px;margin-top:6px}.dn-barb .barb-foto{width:44px;height:44px}
.dn-linha{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid rgba(127,127,127,.15)}.dn-linha:first-child{border-top:0}
</style>
<div class="section-header"><h2><i class="bi bi-speedometer" style="color:var(--accent)"></i> Painel do dono</h2></div>
${seletorMes('dono', mes)}
<div class="section-box"><div class="box-tit"><i class="bi bi-graph-up"></i> Faturamento consolidado <small>12 meses até ${esc(nomeMes(mes))} · total ${moeda(totalSerie)}</small></div>
  <div class="dn-filtro"><span class="text-sm">Filtre por:</span>${[['empresa', 'Empresa'], ['assinaturas', 'Assinaturas'], ['avulso', 'Avulso']].map(([c, t]) =>
    `<button class="${FILTRO === c ? 'ativo' : ''}" onclick="navegar('dono',{mes:'${mes}',filtro:'${c}'})">${t}</button>`).join('')}</div>
  ${grafico()}
  <p class="text-sm text-muted">Tudo o que entrou no Financeiro (atendimentos, caixa, Clube Gold e o histórico trazido do CashBarber), sem as taxas.</p></div>
<div class="dn-grade">
  ${cartao('bi-people', 'Clientes atendidos', trio([['Dia anterior', d.atendidos.ontem], ['Semana', d.atendidos.semana], ['Mês', d.atendidos.mes]]), 'agenda')}
  ${cartao('bi-scissors', 'Serviços realizados', trio([['Dia anterior', d.servicos.ontem], ['Semana', d.servicos.semana], ['Mês', d.servicos.mes]]), 'visao')}
  ${cartao('bi-shuffle', 'Agendamentos sem preferência', trio([['Semana', d.sem_pref.semana], ['Mês', d.sem_pref.mes]]) + '<p class="text-sm text-muted" style="margin-top:6px">Feitos pelo app sem escolher barbeiro (contando a partir de 08/12/2026).</p>', 'agenda')}
  ${cartao('bi-trophy', 'Profissional que mais atende', top ? `<div class="dn-barb"><div class="barb-foto">${esc(String(top.nome).slice(0, 2).toUpperCase())}</div>
      <div><strong>${esc(top.nome)}</strong><br><span class="text-sm">${top.atendimentos} atendimento(s) · ${top.clientes} cliente(s) no mês</span></div></div>` : vazio('Sem atendimentos no mês.'), 'ocupacao')}
  ${cartao('bi-person-plus', 'Clientes novos', trio([['Semana', d.novos.semana], ['Mês', d.novos.mes], ['Ano', d.novos.ano]]) + '<p class="text-sm text-muted" style="margin-top:6px">Primeira vez na agenda do sistema novo.</p>', 'clientes')}
  ${cartao('bi-star', 'Avaliações da empresa', num(A.qtd) ? `<div class="dn-linha"><span>Nota média (12 meses)</span><b>${String(A.media).replace('.', ',')}</b></div>
      <div class="dn-linha"><span>Avaliações de 1 estrela no último mês</span><b>${A.uma_estrela}</b></div>
      <div class="dn-linha"><span>Melhor profissional avaliado</span><b>${esc(A.melhor || '—')}</b></div>` : vazio('Ainda não há avaliações no sistema novo.'), 'avaliacoes')}
  ${cartao('bi-receipt', 'Ticket médio do mês', `<div class="dn-linha"><span>Ticket médio geral</span><b>${d.ticket_geral != null ? moeda(d.ticket_geral) : '—'}</b></div>
      <p class="text-sm text-muted" style="margin:2px 0 6px">Faturamento do mês (${moeda(d.faturamento_mes)}) ÷ clientes atendidos.</p>
      ${B.filter(b => b.ticket != null).map(b => `<div class="dn-linha"><span>${esc(b.nome)}</span><b>${moeda(b.ticket)}</b></div>`).join('') || ''}
      <p class="text-sm text-muted" style="margin-top:6px">Por profissional: valor dos atendimentos dele ÷ clientes dele.</p>`, 'relatorios')}
</div>
${cartao('bi-person-badge', 'Profissionais no mês', B.length ? B.map(b => `<div class="dn-linha"><span><strong>${esc(b.nome)}</strong><br><small class="text-muted">${b.atendimentos} atendimento(s) · ${b.clientes} cliente(s)</small></span><b>${moeda(b.valor)}</b></div>`).join('') : vazio('Sem profissionais ativos.'), 'comissoes')}`;
  });
};
Object.assign(TITULOS, { dono: 'Painel do dono' });
})();
