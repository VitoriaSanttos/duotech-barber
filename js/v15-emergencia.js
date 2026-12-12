/* ═══════════════════════════════════════════════
   v15-emergencia.js · Corte emergência
   Cliente pede pelo app um horário fora do expediente (antes de abrir,
   almoço, depois de fechar, dia fechado). O barbeiro aceita ou recusa.
   O valor a mais é o Thiago que define aqui, quando quiser.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, numBR, dataLonga, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio } = V15;
const FAIXAS = [['antes', 'Antes de abrir', 'bi-sunrise'], ['almoco', 'Horário de almoço', 'bi-cup-hot'],
                ['depois', 'Depois de fechar', 'bi-moon-stars'], ['fechado', 'Dia fechado', 'bi-calendar-x']];
const ST = { pendente: ['Aguardando', 'ouro'], aceito: ['Aceito', 'verde'], recusado: ['Recusado', 'vermelho'], cancelado: ['Cliente cancelou', ''], expirado: ['Passou do horário', ''] };
let D = null;
const CURTO = { antes: 'Antes', almoco: 'Almoço', depois: 'Depois', fechado: 'Dia fechado' };
const diaCurto = d => { const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); return x.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') + ' · ' + x.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };

const valorTxt = (a, k) => { const v = (a.valores || {})[k]; if (v == null || v === '') return 'não oferece';
  return a.modo === 'pct' ? `+${String(v).replace('.', ',')}%` : `+${moeda(v)}`; };
const msgCliente = (p, r) => r
  ? `Oi, ${primeiro(p.cliente)}! Seu corte emergência foi confirmado ✅\n${p.servico} · ${dataLonga(r.data)} às ${r.hora}, com ${r.barbeiro}.\nValor: ${moeda(p.total)} (serviço ${moeda(p.preco)} + ${moeda(p.taxa)} do horário especial).${r.msg ? '\n' + r.msg : ''}\nAté lá!`
  : `Oi, ${primeiro(p.cliente)}! Sobre seu pedido de corte emergência (${dataLonga(p.data)} às ${p.hora}): `;

TELAS.emergencia = () => tela('Corte emergência', () => rpc('emergencia_painel'), d => {
  D = d; const a = d.ajustes || {};
  const pend = d.pedidos.filter(p => p.status === 'pendente'), hist = d.pedidos.filter(p => p.status !== 'pendente');
  return `
<div class="section-header"><h2>Corte emergência</h2>
  ${d.admin ? `<button class="btn-topo ${a.ativo ? '' : 'primario'}" onclick="EMERG.ajustes()"><i class="bi bi-sliders"></i> ${a.ativo ? 'Valores e regras' : 'Configurar e ligar'}</button>` : ''}</div>
${!a.ativo ? `<div class="section-box v15-explica"><i class="bi bi-lightning-charge" style="color:var(--accent);font-size:1.4rem"></i>
  <div><b>Está desligado no app.</b> Quando ligar, o cliente vê no app a opção "Precisa fora do horário?": escolhe o dia e a hora
  (antes de abrir, no almoço, depois de fechar ou dia fechado), vê o valor a mais e manda o pedido. Ele só vira horário quando o barbeiro aceitar.
  ${d.admin ? '<br><small>Os valores você decide e muda quando quiser em "Configurar e ligar".</small>' : ''}</div></div>` : ''}
<div class="v14-kpis">
  ${kpi('Aguardando resposta', pend.length, pend.length ? 'responda pelo botão Aceitar' : 'nenhum agora', pend.length ? 'destaque' : '')}
  ${kpi('Aceitos no mês', d.resumo.aceitos, `${d.resumo.pedidos} pedido(s) no mês`)}
  ${kpi('Ganho a mais no mês', moeda(d.resumo.extra), 'só o valor do horário especial')}
  ${kpi('Sinal para reservar', num(a.sinal_pct) ? num(a.sinal_pct) + '%' : 'Sem sinal', num(a.sinal_pct) ? `pago no app em até ${a.sinal_min} min depois de aceitar` : 'o cliente não paga antes')}
  ${kpi('Situação no app', a.ativo ? 'Ligado' : 'Desligado', a.ativo ? FAIXAS.filter(([k]) => (a.valores || {})[k] != null).map(([k]) => CURTO[k] + ' ' + valorTxt(a, k)).join(' · ') : 'o cliente não vê a opção')}
</div>
<div class="section-box"><div class="box-tit"><i class="bi bi-lightning-charge"></i> Pedidos aguardando</div>
  ${pend.map(p => `<div class="v15-emerg">
    <div class="v15-emerg-quando"><b>${esc(p.hora)}</b><span>${esc(diaCurto(p.data))}</span></div>
    <div class="v15-emerg-tx">
      <span class="v15-assin-tags"><span class="v15-chip ouro"><i class="bi ${(FAIXAS.find(f => f[0] === p.faixa) || [])[2] || 'bi-clock'}"></i> ${esc(p.faixa_nome)}</span>
        <span class="v15-chip">${p.barbeiro ? 'Pediu ' + esc(primeiro(p.barbeiro)) : 'Sem preferência'}</span></span>
      <strong>${esc(p.cliente)} ${wa(p.whatsapp, msgCliente(p))}</strong>
      <p>${esc(p.servico)} · ${p.duracao} min · ${moeda(p.preco)} + <b>${moeda(p.taxa)}</b> = <b>${moeda(p.total)}</b></p>
      ${p.obs ? `<p class="text-muted">“${esc(p.obs)}”</p>` : ''}
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="EMERG.aceitar('${p.id}')"><i class="bi bi-check2-circle"></i> Aceitar</button>
        <button class="btn-topo" onclick="EMERG.recusar('${p.id}')"><i class="bi bi-x-circle"></i> Não dá</button></div>
    </div></div>`).join('') || vazio(a.ativo ? 'Nenhum pedido aguardando. Quando chegar, aparece aqui e no sininho.' : 'Ligue o corte emergência para receber pedidos pelo app.')}</div>
${hist.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Últimos 30 dias</div>
  ${hist.map(p => `<div class="v15-rank"><div><strong>${esc(p.cliente)}</strong><small>${esc(dataLonga(p.data))} ${esc(p.hora)} · ${esc(p.faixa_nome)} · ${esc(p.servico)}${p.atendido_por ? ' · ' + esc(primeiro(p.atendido_por)) : ''}${p.resposta ? ` · “${esc(p.resposta)}”` : ''}</small>
    ${p.status === 'aceito' && num(p.sinal_valor) ? `<small>${p.sinal_pago ? `<span class="verde">Sinal ${moeda(p.sinal_valor)} pago ✅</span>` : p.sinal_informado ? `Sinal ${moeda(p.sinal_valor)}: cliente disse que pagou no Pix · <a href="#" onclick="event.preventDefault();EMERG.sinalOk('${p.agendamento_id}',this)">Recebi o Pix</a>` : `Aguardando sinal de ${moeda(p.sinal_valor)}${p.sinal_ate ? ' até ' + new Date(p.sinal_ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}`}</small>` : ''}</div>
    <div class="v15-rank-v"><span class="badge ${ST[p.status][1]}">${ST[p.status][0]}</span><b>${p.status === 'aceito' ? moeda(p.total) : ''}</b></div></div>`).join('')}</div>` : ''}`;
});

const EMERG = window.EMERG = {
  async sinalOk(ag, el){ if (await acao('pagamento_confirmar', { p_tipo: 'sinal', p_id: ag }, null, 'Sinal confirmado: o horário está garantido.')) navegar('emergencia'); },
  aceitar(id){
    const p = D.pedidos.find(x => x.id === id), barbs = D.barbeiros;
    const euBarbeiro = !D.admin && D.eu;
    janela('<i class="bi bi-check2-circle"></i> Aceitar corte emergência', `
      <p class="text-sm" style="margin-bottom:12px"><b>${esc(p.cliente)}</b> · ${esc(p.servico)} · ${esc(p.faixa_nome)}<br>
        Valor: ${moeda(p.preco)} + ${moeda(p.taxa)} = <b>${moeda(p.total)}</b></p>
      ${euBarbeiro ? '' : `<div class="campo"><label for="emBarb">Quem vai atender</label><select id="emBarb">
        ${p.barbeiro_id ? '' : '<option value="">Escolha…</option>'}${barbs.map(b => `<option value="${b.id}" ${b.id === p.barbeiro_id ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></div>`}
      <div class="campo-row"><div class="campo"><label for="emDia">Dia</label><input id="emDia" type="date" value="${esc(p.data)}"></div>
        <div class="campo"><label for="emHora">Hora</label><input id="emHora" type="time" step="300" value="${esc(p.hora)}"></div></div>
      <p class="text-sm text-muted" style="margin:-4px 0 10px">Pode ajustar a hora se precisar. O valor combinado no pedido continua o mesmo.</p>
      <div class="campo"><label for="emMsg">Recado para o cliente (opcional)</label><input id="emMsg" maxlength="200" placeholder="Ex.: chego 10 min antes para abrir"></div>
      <button class="btn-modal primario" id="emOk" onclick="EMERG.confirmar('${id}')"><i class="bi bi-check2"></i> Aceitar e marcar na agenda</button>`);
  },
  async confirmar(id){
    const p = D.pedidos.find(x => x.id === id), b = document.getElementById('emBarb'), msg = document.getElementById('emMsg').value.trim();
    const r = await acao('emergencia_responder', { p_id: id, p_aceitar: true, p_barbeiro: b ? (b.value || null) : null,
      p_data: document.getElementById('emDia').value || null, p_hora: document.getElementById('emHora').value || null, p_resposta: msg || null },
      document.getElementById('emOk'));
    if (!r) return;
    r.msg = msg;
    janela('<i class="bi bi-check2-circle"></i> Marcado na agenda', `
      <p style="margin-bottom:12px"><b>${esc(p.cliente)}</b> · ${esc(dataLonga(r.data))} às ${esc(r.hora)} com ${esc(r.barbeiro)} · ${moeda(r.total)}</p>
      <p class="text-sm text-muted" style="margin-bottom:12px">O cliente já vê "Aceito" no app. Mande a confirmação no WhatsApp também:</p>
      ${p.whatsapp ? `<a class="btn-modal primario" style="display:flex;justify-content:center;gap:8px;text-decoration:none" href="${DB.linkWa(msgCliente(p, r), p.whatsapp)}" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Avisar no WhatsApp</a>` : ''}
      <button class="btn-modal secundario" style="margin-top:8px" onclick="fecharModal('modal-v15');navegar('emergencia')">Fechar</button>`);
    if (window.agendaInvalidar) agendaInvalidar();
  },
  recusar(id){
    const p = D.pedidos.find(x => x.id === id);
    const motivos = ['Não tenho horário livre nesse dia', 'Não consigo nesse horário, posso em outro', 'Fora da nossa região de horário especial'];
    janela('<i class="bi bi-x-circle"></i> Não dá para atender', `
      <p class="text-sm" style="margin-bottom:10px">${esc(p.cliente)} · ${esc(dataLonga(p.data))} às ${esc(p.hora)}</p>
      <div class="campo"><label for="emMot">Motivo que o cliente vai ver</label><input id="emMot" list="emMots" maxlength="200" value="${esc(motivos[0])}">
        <datalist id="emMots">${motivos.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
      <button class="btn-modal primario" id="emNo" onclick="EMERG.negar('${id}')">Responder</button>
      ${p.whatsapp ? `<p class="text-sm text-muted" style="margin-top:10px">Quer oferecer outro horário? ${wa(p.whatsapp, msgCliente(p))} chame no WhatsApp.</p>` : ''}`);
  },
  async negar(id){
    const r = await acao('emergencia_responder', { p_id: id, p_aceitar: false, p_resposta: document.getElementById('emMot').value }, document.getElementById('emNo'), 'Resposta enviada ao cliente no app.');
    if (r) { fechar(); navegar('emergencia'); }
  },

  /* ───────── valores (o Thiago decide e muda quando quiser) ───────── */
  ajustes(){
    const a = D.ajustes || {}, v = a.valores || {}, modo = a.modo || 'fixo';
    const hor = D.horarios || {}, nomes = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const exp = Object.keys(hor).sort().map(k => `${nomes[k]} ${(hor[k] || []).map(i => i.join('–')).join(', ')}`).join(' · ');
    janela('<i class="bi bi-sliders"></i> Corte emergência · valores', `
      <label class="v15-check"><input type="checkbox" id="emAtivo" ${a.ativo ? 'checked' : ''}> <b>Mostrar no app do cliente</b></label>
      <div class="campo"><label>Como cobrar a mais</label><div class="v15-radios">
        <label><input type="radio" name="emModo" value="fixo" ${modo === 'fixo' ? 'checked' : ''} onchange="EMERG.prever()"><span><b>Valor fixo a mais (R$)</b><small>ex.: corte + R$ 20</small></span></label>
        <label><input type="radio" name="emModo" value="pct" ${modo === 'pct' ? 'checked' : ''} onchange="EMERG.prever()"><span><b>Porcentagem a mais (%)</b><small>ex.: corte + 50%</small></span></label></div></div>
      <p class="text-sm text-muted" style="margin:-4px 0 8px">Deixe em branco a faixa que não quer oferecer.</p>
      ${FAIXAS.map(([k, n, ic]) => `<div class="v15-emerg-faixa"><span><i class="bi ${ic}"></i> ${n}</span>
        <input id="emV_${k}" inputmode="decimal" maxlength="7" value="${v[k] != null ? String(v[k]).replace('.', ',') : ''}" placeholder="—" oninput="EMERG.prever()"><em id="emP_${k}"></em></div>`).join('')}
      <div class="campo" style="margin-top:10px"><label for="emRegras">Regras que o cliente vê (opcional)</label>
        <input id="emRegras" maxlength="200" value="${esc(a.regras || '')}" placeholder="Ex.: sujeito à disponibilidade do barbeiro"></div>
      <div class="campo-row" style="margin-top:6px"><div class="campo"><label for="emSinal">Sinal para reservar (% do total)</label><input id="emSinal" inputmode="numeric" maxlength="3" value="${a.sinal_pct ?? 50}"><small class="text-muted">0 = sem sinal</small></div>
        <div class="campo"><label for="emPrazo">Prazo para pagar (minutos)</label><input id="emPrazo" inputmode="numeric" maxlength="4" value="${a.sinal_min ?? 60}"><small class="text-muted">se não pagar, o horário é liberado</small></div></div>
      <p class="text-sm text-muted">Expediente usado para saber a faixa: ${esc(exp || 'cadastre em Configurações')}.</p>
      <button class="btn-modal primario" id="emSalvar" onclick="EMERG.salvar()"><i class="bi bi-check2"></i> Salvar</button>`);
    EMERG.prever();
  },
  prever(){
    const modo = (document.querySelector('input[name="emModo"]:checked') || {}).value, base = num(D.servico_exemplo) || 50;
    FAIXAS.forEach(([k]) => { const el = document.getElementById('emP_' + k), raw = document.getElementById('emV_' + k).value.trim();
      if (!raw) { el.textContent = 'não oferece'; return; }
      const n = numBR(raw), extra = modo === 'pct' ? Math.round(base * n) / 100 : n;
      el.textContent = isNaN(n) ? 'confira' : `corte ${moeda(base)} → ${moeda(base + extra)}`; });
  },
  async salvar(){
    const valores = {}; FAIXAS.forEach(([k]) => { const raw = document.getElementById('emV_' + k).value.trim(); if (raw) valores[k] = String(numBR(raw)); });
    const r = await acao('emergencia_ajustes_salvar', { p: { ativo: document.getElementById('emAtivo').checked,
      modo: (document.querySelector('input[name="emModo"]:checked') || {}).value, valores, regras: document.getElementById('emRegras').value } },
      document.getElementById('emSalvar'), 'Corte emergência salvo.');
    if (r) { await acao('emergencia_sinal_salvar', { p_pct: Number(document.getElementById('emSinal').value || 0), p_min: Number(document.getElementById('emPrazo').value || 60) });
      fechar(); navegar('emergencia'); }
  },
};
TITULOS.emergencia = 'Corte emergência';
})();
