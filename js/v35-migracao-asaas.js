/* ═══════════════════════════════════════════════
   v35-migracao-asaas.js · Passar os assinantes do CashPag para o Asaas
   Lista os assinantes por vencimento e mostra, para cada um, em que passo está:
   1) a migrar → 2) aguardando o cliente pagar/autorizar o cartão → 3) pago no Asaas
   → 4) CashPag cancelado (esse passo é manual, o botão só marca).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, primeiro, rpc, acao, funcao, tela, janela, fechar, kpi, wa, vazio, abas } = V15;
const chip = (t, c) => `<span class="v15-chip ${c || ''}">${t}</span>`;
const APP = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'agendar.html';
let M = null, ST = null;

const passo = x => x.cashpag && x.pago_asaas ? 4 : x.pago_asaas ? 3 : x.tem_asaas ? 2 : 1;
const PER = { 1: 'mensal', 2: 'bimestral', 3: 'trimestral', 6: 'semestral', 12: 'anual' };

TELAS.asaasmig = (p = {}) => tela('Passar para o Asaas', async () => {
  const [d, s] = await Promise.all([rpc('migracao_assinantes'), funcao('asaas', { acao: 'status' }).catch(() => null)]);
  ST = s; return d;
}, d => {
  M = d; const aba = p.aba || 'migrar', it = d.itens, por = n => it.filter(x => passo(x) === n);
  const sem = d.hoje, lista = aba === 'todos' ? it : aba === 'aguardando' ? por(2) : aba === 'pagos' ? por(3) : aba === 'feitos' ? por(4) : por(1);
  const venceEm = x => x.vence ? Math.round((new Date(x.vence + 'T12:00:00') - new Date(sem + 'T12:00:00')) / 864e5) : null;
  const semanas = [];
  lista.forEach(x => { const n = venceEm(x), k = n == null ? 'Sem vencimento' : n < 0 ? 'Venceu' : n <= 7 ? 'Próximos 7 dias' : n <= 14 ? 'De 8 a 14 dias' : n <= 30 ? 'De 15 a 30 dias' : 'Depois de 30 dias';
    let g = semanas.find(s => s.k === k); if (!g) semanas.push(g = { k, l: [] }); g.l.push(x); });
  const aviso = !ST ? '' : !ST.configurado
    ? `<div class="section-box v15-explica"><i class="bi bi-exclamation-triangle" style="color:var(--vermelho)"></i><div><b>O Asaas ainda não está ligado.</b> Falta colocar a chave e o código da barbearia no Supabase (Edge Functions → Secrets). Enquanto isso, nada abaixo cobra de verdade.</div></div>`
    : ST.ambiente !== 'producao' ? `<div class="section-box v15-explica"><i class="bi bi-flask" style="color:var(--ouro)"></i><div><b>Modo de teste (sandbox).</b> As cobranças criadas agora não são reais. Troque para produção quando o teste estiver certo.</div></div>` : '';
  return `<div class="section-header"><h2>Passar para o Asaas</h2><button class="btn-topo primario" onclick="MIG.nova()"><i class="bi bi-plus-lg"></i> Nova cobrança</button></div>${aviso}
  <div class="campo" style="margin:10px 0"><input id="mgBusca" type="search" autocomplete="off" placeholder="Pesquisar cliente pelo nome ou WhatsApp" oninput="MIG.busca(this.value)"></div>
  <div class="section-box v15-explica"><i class="bi bi-shield-exclamation" style="color:var(--ouro)"></i><div><b>Para ninguém pagar duas vezes:</b> a cobrança no Asaas começa no vencimento do cliente. Depois que ele pagar o primeiro mês no Asaas, cancele a recorrência dele no CashPag e toque em "Cancelei no CashPag".</div></div>
  <div class="v14-kpis">${kpi('Falta passar', por(1).length, 'ainda no CashPag')}${kpi('Aguardando', por(2).length, 'cliente ainda não pagou', por(2).length ? 'destaque' : '')}
    ${kpi('Pagos no Asaas', por(3).length + por(4).length, 'já cobrando por lá')}${kpi('Cancelar no CashPag', por(3).length, por(3).length ? 'passo manual' : 'tudo em dia', por(3).length ? 'destaque' : '')}</div>
  ${abas('asaasmig', aba, [['migrar', 'A passar', por(1).length || ''], ['aguardando', 'Aguardando', por(2).length || ''], ['pagos', 'Cancelar CashPag', por(3).length || ''], ['feitos', 'Concluídos'], ['todos', 'Todos']])}
  ${semanas.map(g => `<div class="section-box"><div class="box-tit"><i class="bi bi-calendar-event"></i> ${esc(g.k)} · ${g.l.length}</div>
    ${g.l.map(x => linha(x)).join('')}</div>`).join('') || vazio(aba === 'migrar' ? 'Todos os assinantes já foram passados.' : 'Ninguém nesta etapa.')}`;
});

function linha(x){
  const n = passo(x), vence = x.vence ? ' · vence ' + dataBR(x.vence) : '';
  const stat = n === 4 ? chip('Concluído', 'verde') : n === 3 ? chip('Pago no Asaas · cancelar CashPag', 'ouro') : n === 2 ? chip(x.asaas_status === 'atrasado' ? 'Atrasado no Asaas' : 'Aguardando pagamento', x.asaas_status === 'atrasado' ? 'vermelho' : 'ouro') : x.enviado ? chip('Mensagem enviada') : chip('No CashPag');
  let acoes = '';
  if (n === 1) acoes = `<button class="btn-topo primario" onclick="MIG.criar('${x.id}')"><i class="bi bi-lightning-charge"></i> Criar cobrança</button>
      <a class="btn-topo" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(msgApp(x), x.whatsapp)}" onclick="MIG.marca('${x.id}','enviado',true)" title="O cliente cadastra o cartão sozinho no app"><i class="bi bi-whatsapp"></i> Pelo app</a>`;
  else if (n === 2) acoes = `${x.asaas_link ? `<a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(msgLink(x), x.whatsapp)}"><i class="bi bi-whatsapp"></i> Reenviar link</a>` : ''}`;
  else if (n === 3) acoes = `<button class="btn-topo primario" onclick="MIG.marca('${x.id}','cashpag',true,true)"><i class="bi bi-check2"></i> Cancelei no CashPag</button>`;
  else acoes = `<button class="btn-topo" onclick="MIG.marca('${x.id}','cashpag',false,true)">Desfazer</button>`;
  return `<div class="v15-rank"><div><strong>${esc(x.cliente)} ${wa(x.whatsapp, '')}</strong>
    <small>${esc(x.plano)} · ${moeda(x.valor)} (${PER[x.periodo] || 'mensal'})${vence}</small><small>${stat}</small></div>
    <div class="v15-plano-acoes">${acoes}</div></div>`;
}

const msgApp = x => `Oi, ${primeiro(x.cliente)}! Para você não precisar lembrar do pagamento todo mês, seu plano ${x.plano} vai passar a ser cobrado automaticamente no cartão. Abra o app, vá em Minha conta e toque em "Usar cartão": ${APP()}?aba=conta`;
const msgLink = (x, venc) => `Oi, ${primeiro(x.cliente)}! Seu plano ${x.plano} (${moeda(x.valor)}) agora é cobrado automaticamente no cartão. Toque para cadastrar o cartão com segurança${venc || x.vence ? ' (a cobrança é no seu vencimento, ' + dataBR(venc || x.vence) + ')' : ''}: ${x.asaas_link || x.link}`;

const sem_acento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
window.MIG = {
  // filtra a lista da tela pelo que foi digitado (nome ou WhatsApp)
  busca(q){
    const t = sem_acento(q).trim(), n = t.replace(/\D/g, '');
    document.querySelectorAll('.v15-rank').forEach(r => {
      const txt = sem_acento(r.textContent), ok = !t || txt.includes(t) || (n.length >= 3 && txt.replace(/\D/g, '').includes(n));
      r.style.display = ok ? '' : 'none';
    });
    document.querySelectorAll('.section-box').forEach(b => {
      const linhas = b.querySelectorAll('.v15-rank'); if (!linhas.length) return;
      b.style.display = [...linhas].some(r => r.style.display !== 'none') ? '' : 'none';
    });
  },
  // nova cobrança: acha qualquer assinante (em qualquer etapa) ou vende plano a cliente novo
  nova(){
    janela('<i class="bi bi-plus-lg"></i> Nova cobrança', `
      <div class="campo"><label for="mgNovaBusca">Cliente que já tem plano</label><input id="mgNovaBusca" type="search" autocomplete="off" placeholder="Digite o nome ou o WhatsApp" oninput="MIG.novaLista(this.value)"></div>
      <div id="mgNovaLista" style="max-height:44vh;overflow:auto"></div>
      <button class="btn-modal secundario" style="margin-top:10px" onclick="V15.fechar();CLUBE.vender()"><i class="bi bi-person-plus"></i> Cliente novo ou plano novo: vender plano</button>`);
    MIG.novaLista('');
  },
  novaLista(q){
    const t = sem_acento(q).trim(), n = t.replace(/\D/g, '');
    const l = (M ? M.itens : []).filter(x => !t || sem_acento(x.cliente).includes(t) || (n.length >= 3 && String(x.whatsapp || '').replace(/\D/g, '').includes(n))).slice(0, 30);
    document.getElementById('mgNovaLista').innerHTML = l.map(x => `<div class="v15-rank"><div><strong>${esc(x.cliente)}</strong>
      <small>${esc(x.plano)} · ${moeda(x.valor)}${x.vence ? ' · vence ' + dataBR(x.vence) : ''}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="MIG.criar('${x.id}')"><i class="bi bi-lightning-charge"></i> Criar cobrança</button></div></div>`).join('')
      || '<p class="text-sm text-muted">Ninguém encontrado. Se o cliente é novo, toque em "vender plano".</p>';
  },
  async marca(id, campo, valor, recarrega){
    try { await rpc('migracao_marcar', { p_id: id, p_campo: campo, p_valor: valor }); } catch (_) {}
    if (recarrega) { DB.toast(valor ? 'Marcado.' : 'Desfeito.', 'sucesso'); navegar('asaasmig', { aba: valor ? 'pagos' : 'feitos' }); }
  },
  criar(id){
    const x = M.itens.find(i => i.id === id);
    janela('<i class="bi bi-lightning-charge"></i> Criar cobrança no Asaas', `
      <p class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.plano)} · ${moeda(x.valor)}${x.vence ? ' · primeira cobrança em ' + dataBR(x.vence) : ''}</p>
      ${x.tem_cliente_asaas ? '<p class="text-sm text-muted" style="margin-bottom:8px">Este cliente já tem cadastro no Asaas. Não precisa do CPF.</p>'
        : '<div class="campo"><label for="mgCpf">CPF do cliente</label><input id="mgCpf" inputmode="numeric" maxlength="14" placeholder="Só números"><small class="text-muted">O Asaas exige o CPF para emitir a cobrança. Ele não fica guardado aqui. Se o cliente for menor de idade, use o CPF do responsável.</small></div>'}
      <div class="campo"><label for="mgForma">Como o cliente paga</label><select id="mgForma"><option value="CREDIT_CARD">Cartão de crédito (cobra sozinho todo mês)</option><option value="UNDEFINED">O cliente escolhe (Pix, cartão ou boleto)</option><option value="PIX">Pix</option></select></div>
      <button class="btn-modal primario" id="mgOk" onclick="MIG.confirmar('${id}')"><i class="bi bi-check2"></i> Criar e gerar link</button>`);
  },
  async confirmar(id){
    const x = M.itens.find(i => i.id === id), cpf = (document.getElementById('mgCpf') || {}).value || '';
    if (!x.tem_cliente_asaas && cpf.replace(/\D/g, '').length !== 11) { DB.toast('Digite o CPF com 11 números.', 'aviso'); return; }
    const r = await funcao('asaas', { acao: 'assinar', assinatura_id: id, cpf, forma: document.getElementById('mgForma').value }, document.getElementById('mgOk'));
    if (!r) return;
    const link = r.link || null;
    janela('<i class="bi bi-check2-circle"></i> Cobrança criada', `
      <p class="text-sm" style="margin-bottom:10px">${r.ja_existia ? 'Este cliente já tinha cobrança no Asaas.' : 'Pronto. A primeira cobrança é em ' + dataBR(r.primeira || x.vence) + '.'}</p>
      ${link ? `<a class="btn-modal primario" style="text-decoration:none;text-align:center;display:block" target="_blank" rel="noopener" href="${DB.linkWa(msgLink({ ...x, link }, r.primeira), x.whatsapp)}"><i class="bi bi-whatsapp"></i> Mandar o link no WhatsApp</a>
        <button class="btn-modal secundario" style="margin-top:8px" onclick="navigator.clipboard.writeText('${esc(link)}').then(()=>DB.toast('Link copiado','sucesso'))"><i class="bi bi-link-45deg"></i> Copiar link</button>`
        : '<p class="text-sm">O link ainda não veio. Ele aparece em "Aguardando" em instantes.</p>'}
      <button class="btn-modal secundario" style="margin-top:8px" onclick="V15.fechar();navegar('asaasmig',{aba:'aguardando'})">Ver quem está aguardando</button>`);
  },
};
Object.assign(TITULOS, { asaasmig: 'Passar para o Asaas' });
})();
