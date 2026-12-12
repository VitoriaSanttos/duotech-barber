/* ═══════════════════════════════════════════════
   v65-pote.js · Pote dos assinantes (igual à lógica do CashBarber)
   - Uma parte do que os assinantes pagam no período vira o pote (padrão 50%).
   - O pote é dividido pelas fichas que cada barbeiro fez em clientes de plano
     (cada serviço vale X fichas: corte 60, barba 30...).
   - Comissão diferenciada: soma pontos ao % do pote para aquele barbeiro (ex.: 50% + 50%).
   - Adicional de liderança: aumenta o valor dele em X% (ex.: +40%).
     A diferença sai da parte da barbearia.
   Só o administrador (quem tem acesso ao Financeiro) vê e configura.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, num, rpc, acao, tela, janela, kpi, hojeISO } = V15;
const z = n => String(n).padStart(2, '0');
const isoD = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const fichasBR = n => Number(n || 0).toLocaleString('pt-BR');
let ULT = null, CFG = null;

function periodo(p){
  if (p.ini && p.fim) return [p.ini, p.fim];
  const h = new Date(hojeISO() + 'T12:00:00');
  const off = Number(p.mes == null ? -1 : p.mes);          // padrão: mês passado (mês fechado)
  const a = new Date(h.getFullYear(), h.getMonth() + off, 1), b = new Date(h.getFullYear(), h.getMonth() + off + 1, 0);
  return [isoD(a), isoD(b)];
}

TELAS.pote = (p = {}) => {
  const [ini, fim] = periodo(p), off = p.ini ? null : Number(p.mes == null ? -1 : p.mes);
  const a = new Date(ini + 'T12:00:00');
  return tela('Pote dos assinantes', () => rpc('pote_calcular', { p_ini: ini, p_fim: fim }), d => {
    if (d.erro) return `<div class="section-box">${esc(d.erro)}</div>`;
    ULT = d;
    const B = d.barbeiros || [], S = d.servicos || [];
    const emAndamento = fim >= hojeISO();
    return `
<div class="section-header"><div><h2>Pote dos assinantes</h2>
  <p class="text-sm text-muted">${num(d.pct)}% do que os assinantes pagaram vira o pote, dividido pelas fichas de cada barbeiro.</p></div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn-topo" onclick="POTE.config()"><i class="bi bi-sliders"></i> Configurar</button>
  <button class="btn-topo" onclick="POTE.whats()"><i class="bi bi-whatsapp"></i> Resumo</button></div></div>
<div class="v15-filtros grande">
  ${[-2, -1, 0].map(o => { const m = new Date(new Date().getFullYear(), new Date().getMonth() + o, 1);
    return `<button class="${off === o ? 'ativo' : ''}" onclick="navegar('pote',{mes:${o}})">${MES[m.getMonth()][0].toUpperCase() + MES[m.getMonth()].slice(1)}${o === 0 ? ' (andamento)' : ''}</button>`; }).join('')}
  <button class="${p.ini ? 'ativo' : ''}" onclick="POTE.datas()">Escolher datas</button></div>
<p class="text-sm text-muted" style="margin:-4px 0 12px">${dataBR(d.ini)} a ${dataBR(d.fim)}${emAndamento ? ' · <b>mês em andamento</b>: o valor final só fecha no último dia' : ''}</p>
<div class="v14-kpis">
  ${kpi('Assinantes pagaram', moeda(d.receita), 'entradas de plano pagas no período', 'destaque')}
  ${kpi('Pote', moeda(d.pote), `${num(d.pct)}% das assinaturas`)}
  ${kpi('A cada 100 fichas', moeda(d.valor100), `${fichasBR(d.fichas)} fichas no período`)}
  ${kpi('Pago aos barbeiros', moeda(d.pago), `fica na barbearia: <span class="${num(d.empresa) < 0 ? 'vermelho' : 'verde'}">${moeda(d.empresa)}</span>`)}
</div>
${(d.sem_ficha || []).length ? `<div class="section-box v15-demo" style="margin-bottom:12px"><i class="bi bi-exclamation-triangle"></i> Serviços de assinante sem ficha definida (não contam no pote): <b>${d.sem_ficha.map(esc).join(', ')}</b>. <a href="#" onclick="POTE.config();return false">Definir fichas</a></div>` : ''}
${!B.length || !num(d.fichas) ? `<div class="section-box v15-demo">Nenhum atendimento de assinante finalizado neste período. O pote aparece quando os atendimentos de clientes de plano são finalizados na agenda.</div>` : ''}
<div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Resultado por barbeiro</div>
<div style="overflow:auto"><table class="v15-tab" style="width:100%"><thead><tr><th>Barbeiro</th><th>Serviços</th><th>Fichas</th><th>Participação</th><th>Pelo pote</th><th>Adicionais</th><th>A pagar</th></tr></thead><tbody>
${B.map(b => { const part = num(d.fichas) ? num(b.fichas) / num(d.fichas) * 100 : 0;
  const ad = [num(b.dif) ? `comissão ${num(d.pct)}% + ${num(b.dif)}%` : '', num(b.lider) ? `liderança +${num(b.lider)}%` : ''].filter(Boolean).join(' · ');
  return `<tr><td><b>${esc(b.nome)}</b></td><td>${b.servicos}</td><td>${fichasBR(b.fichas)}</td><td>${part.toFixed(1).replace('.', ',')}%</td>
  <td>${moeda(b.base)}</td><td class="text-sm">${ad || '—'}</td><td><b>${moeda(b.pagar)}</b></td></tr>`; }).join('')}
</tbody></table></div></div>
<div class="section-box"><div class="box-tit"><i class="bi bi-calculator"></i> Como a conta foi feita</div>
<p class="text-sm">${moeda(d.receita)} × ${num(d.pct)}% = <b>${moeda(d.pote)}</b> de pote ÷ ${fichasBR(d.fichas)} fichas = <b>${moeda(d.valor100)}</b> a cada 100 fichas.<br>
Quem tem comissão diferenciada ou liderança recebe mais; essa diferença sai da parte da barbearia.</p>
<div style="overflow:auto"><table class="v15-tab" style="width:100%;margin-top:8px"><thead><tr><th>Serviço</th><th>Vale</th><th>Feitos</th><th>Fichas</th></tr></thead><tbody>
${S.map(s => `<tr><td>${esc(s.servico)}</td><td>${s.vale}</td><td>${s.feitos}</td><td>${fichasBR(s.fichas)}</td></tr>`).join('')}
</tbody></table></div></div>`;
  });
};

window.POTE = {
  datas(){
    const [i, f] = ULT ? [ULT.ini, ULT.fim] : periodo({});
    janela('Escolher período', `<div class="campo-row"><div class="campo"><label for="ptI">De</label><input id="ptI" type="date" value="${i}"></div>
      <div class="campo"><label for="ptF">Até</label><input id="ptF" type="date" value="${f}"></div></div>
      <button class="btn-modal primario" onclick="fecharModal('modal-v15');navegar('pote',{ini:document.getElementById('ptI').value,fim:document.getElementById('ptF').value})">Ver</button>`);
  },
  async config(){
    try { CFG = await rpc('pote_config'); } catch (e) { DB.toast(String(e.message || e), 'erro'); return; }
    janela('<i class="bi bi-sliders"></i> Configurar o pote', `
      <div class="campo"><label for="ptPct">Percentual do pote (%)</label><input id="ptPct" type="number" min="0" max="100" step="0.5" value="${num(CFG.pct)}">
        <small class="text-muted">Quanto do que os assinantes pagam vira pote para os barbeiros.</small></div>
      <h4 style="margin:12px 0 6px">Barbeiros</h4>
      <p class="text-sm text-muted">Diferenciada: soma ao % do pote só para ele (ex.: 50 + 50). Liderança: aumenta o valor dele em %. A diferença sai da parte da barbearia.</p>
      ${CFG.profissionais.map(b => `<div class="campo-row" data-prof="${esc(b.id)}"><div class="campo"><label>${esc(b.nome)} · diferenciada (+%)</label><input type="number" min="0" step="1" data-k="dif" value="${num(b.dif)}"></div>
        <div class="campo"><label>liderança (+%)</label><input type="number" min="0" step="1" data-k="lider" value="${num(b.lider)}"></div></div>`).join('')}
      <h4 style="margin:12px 0 6px">Fichas de cada serviço</h4>
      <div style="max-height:34vh;overflow:auto">${CFG.servicos.map(s => `<div class="campo-row" data-serv="${esc(s.id)}" style="align-items:center"><div style="flex:1">${esc(s.nome)}</div>
        <div class="campo" style="max-width:110px;margin:0"><input type="number" min="0" step="5" value="${Number(s.fichas) || 0}" aria-label="Fichas de ${esc(s.nome)}"></div></div>`).join('')}</div>
      <button class="btn-modal primario" style="margin-top:10px" onclick="POTE.salvar(this)"><i class="bi bi-check2"></i> Salvar</button>`, true);
  },
  async salvar(btn){
    const prof = [...document.querySelectorAll('[data-prof]')].map(el => ({ id: el.dataset.prof,
      dif: Number(el.querySelector('[data-k="dif"]').value) || 0, lider: Number(el.querySelector('[data-k="lider"]').value) || 0 }));
    const serv = [...document.querySelectorAll('[data-serv]')].map(el => ({ id: el.dataset.serv, fichas: Number(el.querySelector('input').value) || 0 }));
    const r = await acao('pote_salvar', { p_pct: Number(document.getElementById('ptPct').value), p_prof: prof, p_serv: serv }, btn, 'Pote configurado.');
    if (r) { fecharModal('modal-v15'); navegar('pote', ULT ? { ini: ULT.ini, fim: ULT.fim } : {}); }
  },
  whats(){
    if (!ULT) return;
    const d = ULT;
    const t = `*Pote dos assinantes* (${dataBR(d.ini)} a ${dataBR(d.fim)})\nAssinantes pagaram: ${moeda(d.receita)}\nPote (${num(d.pct)}%): ${moeda(d.pote)}\nFichas: ${fichasBR(d.fichas)} · a cada 100: ${moeda(d.valor100)}\n\n` +
      (d.barbeiros || []).map(b => `${b.nome}: ${fichasBR(b.fichas)} fichas → ${moeda(b.pagar)}`).join('\n');
    window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
  },
};
try { TITULOS.pote = 'Pote dos assinantes'; } catch (_) {}
})();
