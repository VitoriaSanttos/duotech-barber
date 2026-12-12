/* ═══════════════════════════════════════════════
   v36-ocupacao.js · Ocupação da cadeira
   Mesma conta do Cashbarber: horas ocupadas ÷ horas disponíveis, por profissional.
   Horas disponíveis = horário de funcionamento da barbearia (Regras da agenda).
   "Mês até ontem" só conta atendimentos registrados neste sistema; "Próximos 7 dias" mostra a agenda já marcada.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, rpc, tela, kpi, vazio, num } = V15;
const h = v => (Math.round(num(v) * 10) / 10).toString().replace('.', ',') + 'h';
const pct = v => (Math.round(num(v) * 10) / 10).toString().replace('.', ',') + '%';

function barra(b, meta){
  const p = Math.min(100, num(b.pct));
  const cor = num(b.pct) >= meta ? 'var(--verde,#3f9b5f)' : num(b.pct) >= meta * 0.6 ? 'var(--ouro,#c9a24a)' : 'var(--vermelho,#d0453d)';
  return `<div class="v15-rank"><div><strong>${esc(b.nome)}</strong><small>${h(b.trab)} ocupadas de ${h(b.disp)} · sobram ${h(Math.max(0, num(b.disp) - num(b.trab)))}</small></div>
    <div class="v15-rank-v"><div class="v14-barra"><i style="width:${p}%;background:${cor}"></i></div><b>${pct(b.pct)}</b></div></div>`;
}
const bloco = (tit, ico, d, meta, nota) => `<div class="section-box"><div class="box-tit"><i class="bi ${ico}"></i> ${tit}</div>
  <div class="v14-kpis">${kpi('Ocupação', pct(d.pct), `meta ${meta}%`, num(d.pct) >= meta ? '' : 'destaque')}${kpi('Horas disponíveis', h(d.disp))}${kpi('Horas ocupadas', h(d.trab))}</div>
  ${(d.barbeiros || []).map(b => barra(b, meta)).join('') || vazio('Sem profissionais ativos.')}
  ${nota ? `<p class="text-sm text-muted" style="margin-top:8px">${nota}</p>` : ''}</div>`;

TELAS.ocupacao = (p = {}) => tela('Ocupação da cadeira', () => rpc('ocupacao_painel', { p_mes: p.mes || null }), d => {
  const meta = num(d.meta) || 65;
  const mes = new Date(d.mes + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return `<div class="section-header"><h2>Ocupação da cadeira</h2></div>
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Ocupação é quanto do tempo de cada profissional está com cliente. A conta é <b>horas ocupadas ÷ horas disponíveis</b>, igual ao Cashbarber. A meta é de <b>${meta}%</b>. Quem está abaixo tem espaço para receber os clientes que o Thiago não consegue atender.</div></div>
  ${bloco('Próximos 7 dias · agenda já marcada', 'bi-calendar-week', d.proximos7, meta, 'Use isto para ver quem tem horário vago e oferecer a esses profissionais.')}
  ${bloco('Mês de ' + esc(mes) + ' até ontem', 'bi-bar-chart', d.passado, meta, 'Conta só os atendimentos registrados neste sistema. Os de antes da mudança do Cashbarber não entram.')}`;
});
Object.assign(TITULOS, { ocupacao: 'Ocupação da cadeira' });
})();
