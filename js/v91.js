/* ═══════════════════════════════════════════════
   v91.js
   1) PLANO_CAD · cadastrar plano pela ficha do cliente (escolhe o plano, quando vence a 1ª mensalidade e como paga)
   2) Recebíveis · calendário do mês no modelo do CashBarber
      - Aba "Recebíveis": o que entrou (Pix, dinheiro, cartão, Asaas) e o que vai entrar (mensalidades manual, Asaas, CashPag)
      - Aba "Assinaturas (Asaas)": só as mensalidades no cartão automático
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, rpc, acao, janela, fechar, tela, kpi, vazio, mesAtual, seletorMes, abas, dataBR } = V15;

/* ───────── 1) cadastrar plano pela ficha ───────── */
let PLANOS = null;
window.PLANO_CAD = {
  async abrir(clienteId){
    try {
      if (!PLANOS) {
        const { data, error } = await (await Equipe.sb()).from('planos_cliente').select('id,nome,preco,ativo').neq('nome', 'Permuta · troca de serviço').order('ativo', { ascending: false }).order('preco');
        if (error) throw error; PLANOS = data || [];
      }
    } catch (e) { return DB.toast(V15.erro(e), 'erro'); }
    const cli = (window.CRM_CACHE || []).find(c => c.id === clienteId);
    const hoje = new Date(), d1 = new Date(hoje.getFullYear(), hoje.getMonth() + 1, Math.min(hoje.getDate(), 28));
    const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const op = l => l.map(p => `<option value="${p.id}" data-preco="${p.preco}">${esc(p.nome)} · ${moeda(p.preco)}</option>`).join('');
    const vit = PLANOS.filter(p => p.ativo), outros = PLANOS.filter(p => !p.ativo);
    janela('<i class="bi bi-gem"></i> Cadastrar plano', `
      ${cli ? `<p class="text-sm" style="margin-bottom:10px"><b>${esc(cli.nome)}</b></p>` : ''}
      <div class="campo"><label for="pcPlano">Plano</label><select id="pcPlano" onchange="PLANO_CAD.preco()">
        <optgroup label="Aparecem no app">${op(vit)}</optgroup>${outros.length ? `<optgroup label="Outros planos cadastrados">${op(outros)}</optgroup>` : ''}</select></div>
      <div class="campo-row">
        <div class="campo"><label for="pcValor">Valor por mês (R$)</label><input id="pcValor" inputmode="decimal"><small class="text-muted">Troque só se ele paga um valor especial.</small></div>
        <div class="campo"><label for="pcPrim">1ª mensalidade vence em</label><input id="pcPrim" type="date" value="${iso(d1)}"></div></div>
      <div class="campo"><label for="pcCob">Como ele vai pagar</label><select id="pcCob">
        <option value="pix_manual">Pix da barbearia / balcão (manual)</option><option value="asaas">Cartão automático pelo app (Asaas)</option></select></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">O plano já fica ativo. Ninguém é cobrado agora: a 1ª mensalidade aparece na Cobrança no dia escolhido.</p>
      <button class="btn-modal primario" id="pcOk" onclick="PLANO_CAD.salvar('${clienteId}')"><i class="bi bi-check2"></i> Cadastrar plano</button>`);
    PLANO_CAD.preco();
  },
  preco(){
    const s = document.getElementById('pcPlano'), o = s && s.selectedOptions[0];
    if (o) document.getElementById('pcValor').value = String(Number(o.dataset.preco).toFixed(2)).replace('.', ',');
  },
  async salvar(clienteId){
    const s = document.getElementById('pcPlano'), o = s.selectedOptions[0];
    const valor = num(String(document.getElementById('pcValor').value || '').replace(/\./g, '').replace(',', '.'));
    const r = await acao('clube_cadastrar', { p_cliente: clienteId, p_plano: s.value, p_primeira: document.getElementById('pcPrim').value || null,
      p_cobranca: document.getElementById('pcCob').value, p_valor: valor && o && Math.abs(valor - Number(o.dataset.preco)) > 0.009 ? valor : null }, document.getElementById('pcOk'));
    if (r) { DB.toast('Plano cadastrado. Ele já aparece no Clube Gold.', 'sucesso'); fechar(); try { fecharModal('modal-ficha'); } catch (_) {} navegar('clientes'); }
  }
};

/* ───────── 2) calendário de recebíveis ───────── */
const FORMA = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', asaas: 'Asaas', manual: 'Manual / Pix', cashpag: 'CashPag', outro: 'Outros' };
const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
let RC = null;
const k = v => moeda(v).replace(/,00$/, '');

TELAS.recebiveis = (p = {}) => {
  const mes = p.mes || mesAtual(), aba = p.aba || 'todos', so = aba === 'asaas';
  return tela('Recebíveis', () => rpc('recebiveis_mes', { p_mes: mes, p_so_asaas: so }), d => {
    if (d && d.erro) return `<div class="section-box">${esc(d.erro)}</div>`;
    RC = d;
    const [a, m] = mes.split('-').map(Number), dias = new Date(a, m, 0).getDate(), pri = new Date(a, m - 1, 1).getDay();
    const porDia = {};
    const dia = x => (porDia[x] = porDia[x] || { rec: {}, prev: {}, trec: 0, tprev: 0 });
    d.recebido.forEach(r => { const o = dia(r.dia); o.rec[r.forma] = (o.rec[r.forma] || 0) + num(r.valor); o.trec += num(r.valor); });
    d.previsto.forEach(r => { const o = dia(r.dia); o.prev[r.forma] = (o.prev[r.forma] || 0) + num(r.valor); o.tprev += num(r.valor); });
    const soma = (l, f) => l.filter(f || (() => true)).reduce((t, x) => t + num(x.valor), 0);
    const totRec = soma(d.recebido), atras = soma(d.previsto, x => x.atrasado), aVir = soma(d.previsto, x => !x.atrasado);
    const formasRec = [...new Set(d.recebido.map(r => r.forma))], formasPrev = [...new Set(d.previsto.map(r => r.forma))];
    const vista = p.vista || (window.innerWidth < 700 ? 'lista' : 'cal');
    const pill = (cls, v, t) => v ? `<span class="rc-pill ${cls}" title="${t}">${k(v)}</span>` : '';
    const celulas = [];
    for (let i = 0; i < pri; i++) celulas.push('<div class="rc-dia fora" aria-hidden="true"></div>');
    for (let n = 1; n <= dias; n++) {
      const iso = `${mes}-${String(n).padStart(2, '0')}`, o = porDia[iso];
      const venc = o ? d.previsto.filter(x => x.dia === iso && x.atrasado).reduce((t, x) => t + num(x.valor), 0) : 0;
      celulas.push(`<button class="rc-dia${iso === d.hoje ? ' hoje' : ''}${o ? ' tem' : ''}" onclick="RECEB.dia('${iso}')" aria-label="Dia ${n}">
        <span class="n">${n}</span>${o ? pill('rec', o.trec, 'Recebido') + pill(iso < d.hoje ? 'venc' : 'prev', o.tprev, iso < d.hoje ? 'Vencido sem pagar' : 'A vencer') : ''}</button>`);
    }
    // resumo por forma
    const linhasForma = [...new Set([...formasRec, ...formasPrev])].map(f => ({ f,
      rec: soma(d.recebido, x => x.forma === f), prev: soma(d.previsto, x => x.forma === f && !x.atrasado), venc: soma(d.previsto, x => x.forma === f && x.atrasado) }));
    // lista por dia
    const diasCom = Object.keys(porDia).sort();
    const lista = diasCom.map(iso => { const o = porDia[iso], pv = d.previsto.filter(x => x.dia === iso);
      return `<div class="rc-ldia${iso === d.hoje ? ' hoje' : ''}"><button class="rc-ltopo" onclick="RECEB.dia('${iso}')"><b>${dataBR(iso)}</b> <span class="text-muted">${SEM[new Date(iso + 'T12:00').getDay()]}</span>
        <span class="rc-ltot">${pill('rec', o.trec, 'Recebido')}${pill(iso < d.hoje ? 'venc' : 'prev', o.tprev, '')}</span></button>
        ${pv.length ? `<div class="rc-lnomes">${pv.map(x => `<span class="rc-dot rc-c-${x.forma}">${esc(String(x.cliente).split(' ').slice(0, 2).join(' '))} · ${k(x.valor)}</span>`).join('')}</div>` : ''}</div>`; }).join('');
    return `
<div class="section-header"><h2><i class="bi bi-calendar3" style="color:var(--accent)"></i> ${so ? 'Calendário de assinaturas' : 'Calendário de recebíveis'}</h2></div>
${abas('recebiveis', aba, [['todos', 'Recebíveis (tudo)'], ['asaas', 'Assinaturas no Asaas']])}
<div class="rc-barra">${seletorMes('recebiveis', mes, `{aba:'${aba}',vista:'${vista}'}`)}
  <div class="v15-filtros">${[['cal', 'bi-calendar3', 'Calendário'], ['lista', 'bi-list-ul', 'Lista']].map(([v, ic, t]) => `<button class="${vista === v ? 'ativo' : ''}" onclick="navegar('recebiveis',{mes:'${mes}',aba:'${aba}',vista:'${v}'})"><i class="bi ${ic}"></i> ${t}</button>`).join('')}</div></div>
<div class="v14-kpis">${kpi(so ? 'Recebido no Asaas' : 'Já recebido', `<span class="verde">${moeda(totRec)}</span>`, d.recebido.length + ' lançamento(s)', 'destaque')}
  ${kpi(so ? 'Asaas vai cobrar' : 'Mensalidades a vencer', moeda(aVir), d.previsto.filter(x => !x.atrasado).length + ' assinante(s)')}
  ${kpi('Vencidas sem pagar', `<span class="${atras ? 'vermelho' : ''}">${moeda(atras)}</span>`, d.previsto.filter(x => x.atrasado).length + ' assinante(s)')}
  ${kpi('Previsão do mês', moeda(totRec + aVir + atras), 'recebido + a vencer + vencido')}</div>
<div class="rc-grade">
  <div class="section-box" style="margin:0">${vista === 'cal'
    ? `<div class="rc-leg"><span class="rc-pill rec">recebido</span><span class="rc-pill prev">a vencer</span><span class="rc-pill venc">vencido sem pagar</span><span class="text-muted">· toque no dia para ver os nomes</span></div>
       <div class="rc-cal">${SEM.map(x => `<div class="rc-cab">${x}</div>`).join('')}${celulas.join('')}</div>`
    : (lista || vazio('Nada neste mês.'))}</div>
  <div class="section-box" style="margin:0"><div class="box-tit"><i class="bi bi-wallet2"></i> Por forma de pagamento</div>
    ${linhasForma.length ? `<table class="rc-tab"><thead><tr><th>Forma</th><th>Recebido</th><th>A vencer</th><th>Vencido</th></tr></thead><tbody>
      ${linhasForma.map(x => `<tr><td><span class="rc-dot rc-c-${x.f}">${FORMA[x.f] || x.f}</span></td><td>${x.rec ? k(x.rec) : '—'}</td><td>${x.prev ? k(x.prev) : '—'}</td><td class="${x.venc ? 'vermelho' : ''}">${x.venc ? k(x.venc) : '—'}</td></tr>`).join('')}
      </tbody></table>` : vazio('Nada neste mês.')}
    <p class="text-sm text-muted" style="margin-top:8px">${so ? 'Só o cartão automático (Asaas): o que já caiu e as mensalidades que o Asaas vai cobrar.'
      : 'Recebido: tudo que entrou no Financeiro, sem taxas. A vencer e vencido: mensalidades do Clube Gold (manual/Pix, Asaas e CashPag).'}</p></div>
</div>`;
  });
};
window.RECEB = {
  dia(iso){
    if (!RC) return;
    const rec = RC.recebido.filter(r => r.dia === iso), prev = RC.previsto.filter(r => r.dia === iso);
    janela(`<i class="bi bi-calendar-day"></i> ${dataBR(iso)}`, `
      ${rec.length ? `<div class="box-tit"><i class="bi bi-check2-circle"></i> Recebido · ${moeda(rec.reduce((t, x) => t + num(x.valor), 0))}</div>
        ${rec.map(r => `<div class="v14-linha"><div><strong>${esc(r.descricao || r.categoria || 'Entrada')}</strong><span class="rc-dot rc-c-${r.forma}">${FORMA[r.forma] || r.forma}</span></div><b>${moeda(r.valor)}</b></div>`).join('')}` : ''}
      ${prev.length ? `<div class="box-tit" style="margin-top:10px"><i class="bi bi-hourglass-split"></i> ${iso < RC.hoje ? 'Vencidas sem pagar' : 'Mensalidades a vencer'} · ${moeda(prev.reduce((t, x) => t + num(x.valor), 0))}</div>
        ${prev.map(r => `<div class="v14-linha"><div><strong>${esc(r.cliente)}</strong><span>${esc(r.plano)} · <span class="rc-dot rc-c-${r.forma}">${FORMA[r.forma] || r.forma}</span>${r.atrasado ? ' · <b class="vermelho">vencida</b>' : ''}</span></div><b>${moeda(r.valor)}</b></div>`).join('')}` : ''}
      ${!rec.length && !prev.length ? vazio('Nada neste dia.') : ''}`);
  }
};
Object.assign(TITULOS, { recebiveis: 'Recebíveis' });
})();
