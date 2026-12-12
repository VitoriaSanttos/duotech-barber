/* ═══════════════════════════════════════════════
   v67-livres.js · Horários livres de cada barbeiro (Agenda)
   Botão "Horários livres" na agenda. Segue a visão escolhida:
   - Dia: os intervalos livres de cada barbeiro (toque para marcar ali)
   - Semana / Lista / Mês: um quadro dia × barbeiro com as horas livres
   Usa o expediente de cada barbeiro, os horários da barbearia, os agendamentos e os bloqueios.
   Só mostra de hoje em diante (horário que já passou não conta).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const horas = m => { if (!m) return '0h'; const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}h${r ? String(r).padStart(2, '0') : ''}` : `${r}min`; };
const diaBR = k => { const d = new Date(k + 'T12:00:00'); return `${SEM[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
const barbs = () => { try { return obterBarbeiros().filter(b => b.ativo !== false); } catch (_) { return []; } };

let ligado = false;
try { ligado = localStorage.getItem('tp_ag_livres') === '1'; } catch (_) {}

async function buscar(de, ate, barb){
  const c = await Equipe.sb();
  const { data, error } = await c.rpc('agenda_livres', { p_ini: de, p_fim: ate, p_barbeiro: barb || null });
  if (error) throw error;
  return data || [];
}

function painelDia(L, st){
  const bs = st.barbeiro ? barbs().filter(b => b.id === st.barbeiro) : barbs();
  const dia = st.de;
  return `<div class="section-box" id="agLivres"><div class="box-tit"><i class="bi bi-clock-history"></i> Horários livres · ${diaBR(dia)}</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">Toque num horário para marcar o cliente ali.</p>
    ${bs.map(b => { const it = L.filter(x => x.barbeiro === b.id && x.dia === dia); const tot = it.reduce((s, x) => s + Number(x.min), 0);
      return `<div style="margin-bottom:10px"><b>${esc(b.nome)}</b> <span class="text-sm text-muted">· ${tot ? horas(tot) + ' livres' : 'sem horário livre'}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${it.map(x => `<button class="btn-topo" onclick="abrirModalNovoAgendamento({prof:'${esc(b.id)}',dia:'${x.dia}',hora:'${x.de}'})">${x.de} às ${x.ate}</button>`).join('') || '<span class="text-sm text-muted">Agenda cheia ou fora do expediente.</span>'}</div></div>`; }).join('')}
  </div>`;
}

function painelPeriodo(L, st){
  const bs = st.barbeiro ? barbs().filter(b => b.id === st.barbeiro) : barbs();
  const dias = [...new Set(L.map(x => x.dia))].sort();
  const tit = st.vista === 'mes' ? 'no mês' : 'na semana';
  const totB = b => L.filter(x => x.barbeiro === b.id).reduce((s, x) => s + Number(x.min), 0);
  return `<div class="section-box" id="agLivres"><div class="box-tit"><i class="bi bi-clock-history"></i> Horários livres ${tit}</div>
    <div class="v14-kpis" style="margin-bottom:8px">${bs.map(b => `<div class="v14-kpi"><span>${esc(b.nome)}</span><b>${horas(totB(b))}</b><small>livres ${tit} (de hoje em diante)</small></div>`).join('')}</div>
    ${dias.length ? `<div style="overflow:auto"><table class="v15-tab" style="width:100%"><thead><tr><th>Dia</th>${bs.map(b => `<th>${esc(b.nome.split(' ')[0])}</th>`).join('')}</tr></thead><tbody>
    ${dias.map(k => `<tr><td><a href="#" onclick="agendaIrDia('${k}');return false"><b>${diaBR(k)}</b></a></td>${bs.map(b => { const it = L.filter(x => x.dia === k && x.barbeiro === b.id);
      const tot = it.reduce((s, x) => s + Number(x.min), 0);
      return `<td>${tot ? `<b>${horas(tot)}</b><div class="text-sm text-muted">${it.slice(0, 3).map(x => `${x.de}–${x.ate}`).join(', ')}${it.length > 3 ? '…' : ''}</div>` : '<span class="text-muted">cheio</span>'}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div><p class="text-sm text-muted" style="margin-top:6px">Toque no dia para ver os horários e marcar.</p>`
    : '<p class="text-sm text-muted">Nenhum horário livre neste período (ou o período já passou).</p>'}
  </div>`;
}

window.LIVRES = {
  get ligado(){ return ligado; },
  alternar(){ ligado = !ligado; try { localStorage.setItem('tp_ag_livres', ligado ? '1' : '0'); } catch (_) {} navegar('agenda'); },
  async injetar(h){
    const st = window.AGENDA_ESTADO && AGENDA_ESTADO();
    if (!st) return h;
    let painel;
    try {
      const L = await buscar(st.de, st.ate, st.barbeiro);
      painel = st.vista === 'dia' ? painelDia(L, st) : painelPeriodo(L, st);
    } catch (e) {
      painel = `<div class="section-box" id="agLivres"><i class="bi bi-exclamation-triangle"></i> Não consegui calcular os horários livres agora. <small>${esc(e.message || e)}</small></div>`;
    }
    const i = h.indexOf('<div class="ag-corpo">');
    return i >= 0 ? h.slice(0, i) + painel + h.slice(i) : painel + h;
  },
};
})();
