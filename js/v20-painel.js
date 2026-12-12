/* ═══════════════════════════════════════════════
   v20-painel.js · Indique um amigo (regras e lista) · critério dos níveis ·
   Migrar clientes e assinantes de outro sistema · Pagamentos (Pix e cartão) ·
   "Indicado por" no horário da agenda
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, numBR, dataBR, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio, abas } = V15;
const chip = (t, c) => `<span class="v15-chip ${c || ''}">${t}</span>`;
const v = id => (document.getElementById(id) || {}).value;
const marcado = id => !!(document.getElementById(id) || {}).checked;
const APP = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'agendar.html';
const funcao = (nome, corpo) => (async () => {
  const sb = await Equipe.sb(), { data } = await sb.auth.getSession();
  const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/' + nome, { method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON, Authorization: 'Bearer ' + ((data && data.session && data.session.access_token) || '') }, body: JSON.stringify(corpo) });
  return r.status === 404 ? { erro: 'nao_publicada' } : r.json();
})().catch(() => ({ erro: 'sem_conexao' }));
const nomeCasa = () => { try { return (lerPersonalidade().nome) || document.title.replace(/^Painel · /, '') || 'a barbearia'; } catch(_){ return 'a barbearia'; } };

/* ───────── NÍVEIS: critério (visitas ou valor gasto) e INDIQUE UM AMIGO ───────── */
const niveis0 = TELAS.niveis;
TELAS.niveis = (p = {}) => {
  if (p.aba === 'indica') return TELAS.indicacao(p);
  return Promise.all([niveis0(p), rpc('indicacao_painel').catch(() => null)]).then(([h, d]) => !d ? h : h + `
    <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Como o cliente sobe de nível</div>
      <div class="v15-radios">
        <label><input type="radio" name="nvCrit" value="visitas" ${d.niveis_criterio !== 'gasto' ? 'checked' : ''}><span><b>Por número de cortes</b><small>o "mínimo" de cada nível é a quantidade de atendimentos no período</small></span></label>
        <label><input type="radio" name="nvCrit" value="gasto" ${d.niveis_criterio === 'gasto' ? 'checked' : ''}><span><b>Por valor gasto (R$)</b><small>o "mínimo" de cada nível vira reais gastos no período</small></span></label></div>
      <button class="btn-topo primario" style="margin-top:10px" onclick="V20.criterio(this)"><i class="bi bi-check2"></i> Salvar critério</button></div>`);
};
const GAT = { visita: ['No primeiro corte do amigo', 'o amigo precisa vir e cortar'], assinatura: ['Quando o amigo assinar um plano', 'foco em assinatura: recomendado'], qualquer: ['No que vier primeiro', 'corte ou assinatura'] };
const PREMIO = { pontos: ['Só pontos no clube', ''], desconto: ['Só desconto na mensalidade', 'quem indica precisa ter plano'], ambos: ['Desconto + pontos', 'o mais forte para crescer assinantes'] };
TELAS.indicacao = (p = {}) => tela('Indique um amigo', () => rpc('indicacao_painel'), d => {
  const assin = d.lista.filter(x => x.assinante).length;
  return `<div class="section-header"><h2>Níveis e indicação</h2></div>
  ${abas('niveis', 'indica', [['niveis', 'Níveis do clube'], ['indica', 'Indique um amigo', d.lista.length || '']])}
  <div class="v14-kpis">${kpi('Indicações', d.lista.length, 'amigos que entraram pelo código', 'destaque')}${kpi('Viraram assinantes', assin, 'pelo código de alguém')}
    ${kpi('Quem indica ganha', [d.premio !== 'desconto' && d.pontos ? d.pontos + ' pts' : '', d.premio !== 'pontos' ? num(d.desc_pct) + '% no plano' : ''].filter(Boolean).join(' + ') || '—', GAT[d.gatilho][0].toLowerCase())}
    ${kpi('O amigo ganha', d.bonus ? d.bonus + ' pts' : '—', 'de boas-vindas')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-gift"></i> Regras (a barbearia decide)</div>
    <label class="v15-check"><input type="checkbox" id="inAt" ${d.ativo ? 'checked' : ''}> Mostrar "Indique um amigo" no app</label>
    <div class="campo"><label>Quando quem indica ganha</label><div class="v15-radios">${Object.entries(GAT).map(([k, [t, s]]) => `<label><input type="radio" name="inGat" value="${k}" ${d.gatilho === k ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div></div>
    <div class="campo"><label>O que ganha</label><div class="v15-radios">${Object.entries(PREMIO).map(([k, [t, s]]) => `<label><input type="radio" name="inPr" value="${k}" ${d.premio === k ? 'checked' : ''}><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div></div>
    <div class="campo-row"><div class="campo"><label for="inDesc">Desconto por amigo assinante (%)</label><input id="inDesc" inputmode="decimal" value="${String(num(d.desc_pct)).replace('.', ',')}"></div>
      <div class="campo"><label for="inMax">Desconto máximo somando amigos (%)</label><input id="inMax" inputmode="decimal" value="${String(num(d.desc_max)).replace('.', ',')}"></div></div>
    <div class="campo-row"><div class="campo"><label for="inPts">Pontos para quem indica</label><input id="inPts" inputmode="numeric" value="${d.pontos}"></div>
      <div class="campo"><label for="inBon">Pontos de boas-vindas do amigo</label><input id="inBon" inputmode="numeric" value="${d.bonus}"></div></div>
    <p class="text-sm text-muted">Exemplo com ${num(d.desc_pct)}%: indicou 2 amigos que assinaram = ${Math.min(num(d.desc_max), num(d.desc_pct) * 2)}% de desconto na mensalidade, enquanto eles continuarem assinantes. Se um cancelar, o desconto diminui sozinho.</p>
    <button class="btn-modal primario" style="max-width:260px" id="inOk" onclick="V20.salvarIndica()"><i class="bi bi-check2"></i> Salvar regras</button>
    ${d.pendentes_asaas ? `<p class="v14-alerta" style="margin-top:10px"><i class="bi bi-arrow-repeat"></i> ${d.pendentes_asaas} assinatura(s) no cartão mudaram de valor pelo desconto. <a href="#" onclick="event.preventDefault();V20.asaasValores(this)">Atualizar no Asaas agora</a> (também atualiza sozinho no próximo aviso do Asaas).</p>` : ''}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Quem indicou quem</div>
    ${d.lista.map(x => `<div class="v15-rank"><div><strong>${esc(x.quem)} <i class="bi bi-arrow-right"></i> ${esc(x.amigo)}</strong>
      <small>${dataBR(String(x.criado_em).slice(0, 10))} · ${x.assinante ? chip('Assinante', 'verde') : x.status === 'premiada' ? chip('Já veio') : chip('Ainda não veio', 'ouro')}${num(x.desconto) ? ` · ${esc(primeiro(x.quem))} tem ${num(x.desconto)}% de desconto` : ''}</small></div>
      ${wa(x.quem_wa, `Oi, ${primeiro(x.quem)}! Obrigado por indicar ${primeiro(x.amigo)}. Deus abençoe! 🙏`)}</div>`).join('') || vazio('Ninguém indicou ainda. Peça para os assinantes mandarem o código para os amigos.')}</div>`;
});

/* ───────── MIGRAR CLIENTES (de outro sistema) ───────── */
let MG = null, LINHAS = [];
const MODELO = 'nome;whatsapp;email;nascimento;plano;valor;vence\nJoão da Silva;(16) 99999-0000;joao@email.com;15/03/1990;Plano Corte Ilimitado Gold;140,00;20/12/2026\nMaria Souza;16988887777;;;;;\n';
const dataIso = t => { t = String(t || '').trim(); let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; m = t.match(/^\d{4}-\d{2}-\d{2}$/); return m ? t : ''; };
function lerTabela(txt){
  const ls = String(txt || '').replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!ls.length) return [];
  const sep = ls[0].includes('\t') ? '\t' : ls[0].split(';').length >= ls[0].split(',').length ? ';' : ',';
  const cols = ls[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(sep).map(c => c.trim());
  const tem = cols.some(c => /nome|whats|telefone|celular/.test(c));
  const idx = k => cols.findIndex(c => ({ nome: /^nome|cliente/, whatsapp: /whats|telefone|celular|fone/, email: /e-?mail/, nascimento: /nasc|aniver/, plano: /plano|assinatura/, valor: /valor|preco|mensal/, vence: /venc|proxim|validade/ })[k].test(c));
  const pos = tem ? { nome: idx('nome'), whatsapp: idx('whatsapp'), email: idx('email'), nascimento: idx('nascimento'), plano: idx('plano'), valor: idx('valor'), vence: idx('vence') }
    : { nome: 0, whatsapp: 1, email: 2, nascimento: 3, plano: 4, valor: 5, vence: 6 };
  return ls.slice(tem ? 1 : 0).map(l => { const c = l.split(sep).map(x => x.trim().replace(/^"|"$/g, '')), g = k => pos[k] >= 0 ? (c[pos[k]] || '') : '';
    return { nome: g('nome'), whatsapp: g('whatsapp'), email: g('email'), nascimento: dataIso(g('nascimento')), plano: g('plano'),
      valor: g('valor') ? String(numBR(g('valor'))) : '', vence: dataIso(g('vence')) }; }).filter(r => r.nome || r.whatsapp);
}
const msgConvite = c => `Oi, ${primeiro(c.cliente)}! Aqui é da ${nomeCasa()} 💈 Agora temos app próprio para agendar, ver seus pontos${c.plano ? ' e o seu plano' : ''}. `
  + `Toque no link e crie sua senha${c.plano ? ` (seu ${c.plano.nome} continua igual${c.plano.vence ? `, em dia até ${dataBR(c.plano.vence)}` : ''})` : ''}: ${APP()}?convite=${c.codigo}\nDeus abençoe!`;
TELAS.migracao = (p = {}) => tela('Migrar clientes', () => rpc('migracao_painel'), d => {
  MG = d; const aba = p.aba || 'importar', pend = d.convites.filter(c => !c.usado && !c.tem_conta);
  return `<div class="section-header"><h2>Migrar clientes</h2></div>
  ${abas('migracao', aba, [['importar', 'Importar lista'], ['convites', 'Convites', pend.length || ''], ['cartao', 'Plano no cartão', d.pix_para_cartao.length || '']])}
  ${aba === 'importar' ? `<div class="section-box v15-explica"><i class="bi bi-box-arrow-in-down" style="color:var(--accent);font-size:1.4rem"></i><div>
    <b>Veio de outro sistema?</b> Exporte a lista de clientes de lá (planilha) e cole aqui. Quem é assinante entra com o plano, o valor que já paga e o dia que vence.
    Depois, em "Convites", mande o link no WhatsApp: o cliente cria a senha e já vê o plano dele. Se quiser, ele passa a mensalidade para o cartão (cobra sozinho todo mês).</div></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-table"></i> Lista de clientes</div>
    <p class="text-sm text-muted">Colunas: <b>nome; whatsapp</b>; email; nascimento; plano; valor; vence. Só nome e WhatsApp são obrigatórios. O nome do plano tem que ser igual ao cadastrado aqui (${d.planos.map(x => esc(x.nome)).join(', ') || 'cadastre os planos primeiro'}).</p>
    <div class="v15-plano-acoes" style="margin:8px 0"><label class="btn-topo" style="cursor:pointer"><i class="bi bi-filetype-csv"></i> Escolher arquivo .csv<input type="file" accept=".csv,.txt,text/csv" hidden onchange="V20.arquivo(this)"></label>
      <a class="btn-topo" style="text-decoration:none" download="modelo-clientes.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + MODELO)}"><i class="bi bi-download"></i> Baixar modelo</a></div>
    <textarea id="mgTxt" rows="7" class="v15-texto" placeholder="Ou cole aqui (do Excel ou Google Planilhas)" oninput="V20.prever()"></textarea>
    <div id="mgPrev"></div></div>`
  : aba === 'convites' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-send"></i> Convites para criar a senha</div>
    <p class="text-sm text-muted mb-16">Toque no WhatsApp de cada cliente: a mensagem já vai pronta com o link. Ele cria a senha e entra (o link só serve para ele).</p>
    ${d.convites.map(c => `<div class="v15-rank"><div><strong>${esc(c.cliente)}</strong>
      <small>${c.plano ? `${esc(c.plano.nome)} · ${moeda(c.plano.valor)}${c.plano.vence ? ' · vence ' + dataBR(c.plano.vence) : ''} · ` : ''}${c.usado || c.tem_conta ? chip('Já entrou no app', 'verde') : c.enviado ? chip('Convite enviado') : chip('Falta enviar', 'ouro')}</small></div>
      ${c.usado || c.tem_conta ? '' : `<div class="v15-plano-acoes"><a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(msgConvite(c), c.whatsapp)}" onclick="V20.enviado('${c.id}')"><i class="bi bi-whatsapp"></i> Enviar</a>
        <button class="btn-topo" onclick="V20.copiar('${c.id}')" aria-label="Copiar link"><i class="bi bi-link-45deg"></i></button></div>`}</div>`).join('') || vazio('Importe a lista na primeira aba.')}</div>`
  : `<div class="section-box"><div class="box-tit"><i class="bi bi-credit-card"></i> Assinantes que ainda pagam no Pix</div>
    <p class="text-sm text-muted mb-16">${d.asaas ? 'Mande a mensagem: no app, em Minha conta, ele toca em "Usar cartão" e cadastra o cartão na página segura do Asaas. Depois cobra sozinho todo mês.' : 'Para oferecer o cartão, ligue a cobrança automática em Configurações → Pagamentos.'}</p>
    ${d.pix_para_cartao.map(c => `<div class="v15-rank"><div><strong>${esc(c.cliente)}</strong><small>${esc(c.plano)} · ${moeda(c.valor)}${c.vence ? ' · vence ' + dataBR(c.vence) : ''}${c.tem_conta ? '' : ' · ainda sem senha no app'}</small></div>
      ${d.asaas ? wa(c.whatsapp, `Oi, ${primeiro(c.cliente)}! Para você não precisar lembrar do Pix todo mês, dá para deixar o ${c.plano} no cartão: abra o app, vá em Minha conta e toque em "Usar cartão". ${APP()}?aba=conta`) : ''}</div>`).join('') || vazio('Todos os assinantes já estão no cartão.')}</div>`}`;
});

/* ───────── PAGAMENTOS (Pix e cartão) ───────── */
TELAS.pagamentos = () => tela('Pagamentos', async () => ({ P: (() => { try { return lerPersonalidade(); } catch(_){ return {}; } })(), s: await funcao('asaas', { acao: 'status' }), m: await rpc('migracao_painel').catch(() => null) }), ({ P, s, m }) => {
  const ok = s && s.ok && s.configurado;
  return `<div class="section-header"><h2>Pagamentos</h2></div>
  <div class="v14-kpis">${kpi('Pix', P.pix_chave ? 'Configurado' : 'Falta a chave', P.pix_chave ? 'QR Code no app e no balcão' : 'preencha abaixo', P.pix_chave ? 'destaque' : '')}
    ${kpi('Cartão (Asaas)', ok ? (s.ambiente === 'producao' ? 'Ligado' : 'Modo teste') : s && s.erro === 'nao_publicada' ? 'Falta publicar' : 'Falta configurar', ok ? 'cobrança automática disponível' : 'veja os passos abaixo')}
    ${kpi('Assinantes no Pix', m ? m.pix_para_cartao.length : '—', 'podem passar para o cartão')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-qr-code"></i> Pix da barbearia</div>
    <div class="campo-row"><div class="campo"><label for="pgTipo">Tipo da chave</label><select id="pgTipo">${[['', '—'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['telefone', 'Telefone'], ['email', 'E-mail'], ['aleatoria', 'Chave aleatória']].map(([k, t]) => `<option value="${k}" ${P.pix_tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="campo"><label for="pgChave">Chave Pix</label><input id="pgChave" maxlength="80" value="${esc(P.pix_chave || '')}"></div></div>
    <div class="campo-row"><div class="campo"><label for="pgNome">Nome do recebedor (até 25 letras)</label><input id="pgNome" maxlength="25" value="${esc(P.pix_nome || '')}"></div>
      <div class="campo"><label for="pgCid">Cidade (até 15 letras)</label><input id="pgCid" maxlength="15" value="${esc(P.pix_cidade || '')}" placeholder="ORLANDIA"></div></div>
    <button class="btn-modal primario" style="max-width:260px" id="pgOk" onclick="V20.salvarPix()"><i class="bi bi-check2"></i> Salvar Pix</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-credit-card"></i> Cartão e cobrança automática (Asaas)</div>
    ${ok ? `<p class="text-sm">Tudo certo${s.ambiente === 'producao' ? '' : ' (ainda no modo de teste do Asaas)'}. O cliente paga plano, pacote, loja, curso e sinal no cartão, e a mensalidade cobra sozinha.</p>
      <div class="v15-plano-acoes" style="margin-top:10px"><button class="btn-topo primario" onclick="navegar('clube')"><i class="bi bi-gem"></i> Vender plano no cartão (Clube Gold)</button>
        <button class="btn-topo" onclick="navegar('migracao',{aba:'cartao'})"><i class="bi bi-arrow-repeat"></i> Passar assinantes do Pix para o cartão</button></div>
      <p class="text-sm text-muted" style="margin-top:10px">No balcão: venda o plano no Clube Gold escolhendo "Cartão (Asaas)". Aparece um link e um QR: o cliente abre no celular dele e digita o cartão na página segura do Asaas. O número do cartão nunca passa pelo sistema.</p>`
    : `<ol class="v15-passos"><li>Crie a conta da barbearia no <b>asaas.com</b> (é onde o dinheiro do cartão cai).</li>
      <li>No Asaas: Integrações → <b>Chave de API</b>. Copie e cole <b>direto no Supabase</b> (Edge Functions → Secrets) com o nome <code>ASAAS_API_KEY</code>. Não mande por WhatsApp.</li>
      <li>Ainda em Secrets: <code>ASAAS_AMBIENTE</code> = producao, <code>ASAAS_EMPRESA_ID</code> = o código da barbearia (está no LEIA-ME) e <code>ASAAS_WEBHOOK_TOKEN</code> = um texto longo que você inventa.</li>
      <li>No Asaas: Integrações → Webhooks → endereço da função <code>asaas-webhook</code> com o mesmo token.</li>
      <li>Volte aqui: o cartão aparece como "Ligado".</li></ol>`}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-box-arrow-in-down"></i> Veio de outro sistema?</div>
    <p class="text-sm">Importe os clientes e assinantes e mande o convite para cada um criar a senha.</p>
    <button class="btn-topo primario" style="margin-top:8px" onclick="navegar('migracao')"><i class="bi bi-people"></i> Migrar clientes</button></div>`;
});

/* ───────── BENEFÍCIOS DO ASSINANTE (o que o app explica em "Como funciona") ───────── */
let BN = [];
const DS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
TELAS.beneficios = () => tela('Benefícios do assinante', () => rpc('beneficios_painel'), d => {
  BN = d;
  return `<div class="section-header"><h2>Benefícios do assinante</h2><a class="btn-topo" style="text-decoration:none" href="agendar.html?aba=planos" target="_blank" rel="noopener"><i class="bi bi-eye"></i> Ver no app</a></div>
  <p class="text-sm text-muted mb-16">O que você escrever aqui aparece no app em "Como funciona este plano", com exemplos em reais. Os descontos nos produtos da loja já saem sozinhos para quem é assinante.</p>
  ${d.map(p => `<div class="section-box"><div class="box-tit"><i class="bi bi-gem"></i> ${esc(p.nome)} · ${moeda(p.preco)}</div>
    <div class="campo"><label for="bnV_${p.id}">O que está incluso (um por linha)</label><textarea id="bnV_${p.id}" rows="3" class="v15-texto">${esc((p.vantagens || []).join('\n'))}</textarea></div>
    <div class="campo-row"><div class="campo"><label for="bnS_${p.id}">Desconto nos outros serviços (%)</label><input id="bnS_${p.id}" inputmode="decimal" value="${p.desc_servicos ?? ''}"></div>
      <div class="campo"><label for="bnP_${p.id}">Desconto nos produtos (%)</label><input id="bnP_${p.id}" inputmode="decimal" value="${p.desc_produtos ?? ''}"></div></div>
    <div class="campo"><label>Dias que vale</label><div class="v20-dias">${DS.map((n, i) => `<label><input type="checkbox" class="bnD_${p.id}" value="${i}" ${!p.dias || p.dias.includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div></div>
    <div class="campo-row"><div class="campo"><label for="bnA_${p.id}">Agenda liberada com (dias de antecedência)</label><input id="bnA_${p.id}" inputmode="numeric" value="${p.antecedencia ?? ''}"></div>
      <div class="campo"><label for="bnM_${p.id}">Horários marcados ao mesmo tempo</label><input id="bnM_${p.id}" inputmode="numeric" value="${p.simultaneos ?? ''}"></div></div>
    <div class="campo"><label for="bnC_${p.id}">Recado extra (opcional)</label><input id="bnC_${p.id}" maxlength="300" value="${esc(p.como_funciona || '')}" placeholder="Ex.: o plano é pessoal e não pode ser usado por outra pessoa"></div>
    <button class="btn-topo primario" id="bnOk_${p.id}" onclick="V20.salvarBeneficio('${p.id}')"><i class="bi bi-check2"></i> Salvar</button></div>`).join('') || vazio('Cadastre os planos em Cadastros → Planos.')}`;
});

/* fechar atendimento: botão "aplicar desconto de assinante" */
const concluir0 = window.AGENDA_REAL && AGENDA_REAL.concluir;
if (concluir0) AGENDA_REAL.concluir = async function(id){
  await concluir0.apply(this, arguments);
  const x = (AGENDA_REAL.porId || {})[id], cli = x && x.raw && x.raw.cliente_id, d = document.getElementById('cDesc');
  if (!cli || !d) return;
  const b = await rpc('cliente_beneficio', { p_cliente: cli }).catch(() => null);
  if (!b || !num(b.desc_servicos)) return;
  d.closest('.campo-row').insertAdjacentHTML('afterend', `<div class="v16-notas v20-ind" id="v20Assin"><span><i class="bi bi-gem"></i> Assinante <b>${esc(b.plano)}</b>: ${num(b.desc_servicos)}% nos serviços fora do plano${num(b.desc_produtos) ? `, ${num(b.desc_produtos)}% nos produtos` : ''}.
    <a href="#" onclick="event.preventDefault();V20.aplicarAssin(${num(b.desc_servicos)})">Aplicar ${num(b.desc_servicos)}% no serviço</a></span></div>`);
};

/* ───────── "Indicado por" no horário da agenda ───────── */
const obs = new MutationObserver(() => {
  document.querySelectorAll('#modal-ag-real [onclick*="AGENDA_REAL.concluir"]').forEach(async b => {
    if (b.dataset.v20) return; b.dataset.v20 = '1';
    const id = (b.getAttribute('onclick').match(/'([^']+)'/) || [])[1]; if (!id || !window.AGENDA_REAL) return;
    const it = (AGENDA_REAL.itens || []).find(x => x.id === id), cli = it && ((it.raw || {}).cliente_id || it.cliente_id);
    if (!cli) return;
    const r = await rpc('indicado_por', { p_cliente: cli }).catch(() => null);
    if (!r || (!r.quem && !num(r.amigos))) return;
    const t = [r.quem ? `<i class="bi bi-hand-thumbs-up"></i> Indicado por <b>${esc(r.quem)}</b>` : '', num(r.amigos) ? `<i class="bi bi-people"></i> Já indicou ${r.amigos} amigo(s)${num(r.assinantes) ? `, ${r.assinantes} assinante(s)` : ''}` : ''].filter(Boolean);
    b.insertAdjacentHTML('beforebegin', `<div class="v16-notas v20-ind">${t.map(x => `<span>${x}</span>`).join('')}</div>`);
  });
});
obs.observe(document.body, { childList: true, subtree: true });

/* ───────── ações ───────── */
const V20 = window.V20 = {
  async salvarBeneficio(id){
    const dias = [...document.querySelectorAll('.bnD_' + id)].filter(c => c.checked).map(c => Number(c.value));
    const r = await acao('plano_beneficios_salvar', { p_id: id, p: { vantagens: v('bnV_' + id).split('\n'), desc_servicos: v('bnS_' + id) ? String(numBR(v('bnS_' + id))) : '',
      desc_produtos: v('bnP_' + id) ? String(numBR(v('bnP_' + id))) : '', dias: dias.length === 7 ? [] : dias, antecedencia: v('bnA_' + id), simultaneos: v('bnM_' + id), como_funciona: v('bnC_' + id) } },
      document.getElementById('bnOk_' + id), 'Salvo: já aparece no app.');
    if (r) navegar('beneficios');
  },
  aplicarAssin(pct){ const c = document.getElementById('cValor'), d = document.getElementById('cDesc'); if (!c || !d) return;
    d.value = String((Math.round(numBR(c.value) * pct) / 100).toFixed(2)).replace('.', ','); if (window.AGENDA_REAL && AGENDA_REAL.total) AGENDA_REAL.total(); DB.toast(`Desconto de ${pct}% aplicado.`, 'sucesso'); },
  async criterio(btn){ const c = (document.querySelector('input[name=nvCrit]:checked') || {}).value;
    if (await acao('indicacao_regras_salvar', { p: { niveis_criterio: c } }, btn, c === 'gasto' ? 'Critério salvo: o mínimo de cada nível agora é em reais.' : 'Critério salvo.')) navegar('niveis'); },
  async salvarIndica(){
    const r = await acao('indicacao_regras_salvar', { p: { ativo: marcado('inAt'), gatilho: (document.querySelector('input[name=inGat]:checked') || {}).value,
      premio: (document.querySelector('input[name=inPr]:checked') || {}).value, desc_pct: String(numBR(v('inDesc') || '0')), desc_max: String(numBR(v('inMax') || '0')),
      pontos: v('inPts') || '0', bonus: v('inBon') || '0' } }, document.getElementById('inOk'), 'Regras salvas. Os descontos foram recalculados.');
    if (r) navegar('niveis', { aba: 'indica' });
  },
  async asaasValores(el){ el.textContent = 'Atualizando…'; const r = await funcao('asaas', { acao: 'valores_indicacao' });
    DB.toast(r && r.ok ? `${r.atualizadas} atualizada(s) no Asaas${r.falhas ? `, ${r.falhas} com erro` : ''}.` : 'Não deu certo: ' + ((r && r.erro) || 'sem conexão'), r && r.ok ? 'sucesso' : 'erro'); navegar('niveis', { aba: 'indica' }); },
  arquivo(inp){ const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => { let t = String(rd.result || ''); if (t.includes('�')) { const r2 = new FileReader(); r2.onload = () => { document.getElementById('mgTxt').value = r2.result; V20.prever(); }; r2.readAsText(f, 'windows-1252'); return; }
      document.getElementById('mgTxt').value = t.replace(/^﻿/, ''); V20.prever(); }; rd.readAsText(f, 'utf-8'); },
  prever(){
    LINHAS = lerTabela(v('mgTxt')); const el = document.getElementById('mgPrev'); if (!el) return;
    if (!LINHAS.length) { el.innerHTML = ''; return; }
    const comPlano = LINHAS.filter(r => r.plano).length;
    el.innerHTML = `<p class="text-sm" style="margin:10px 0 6px"><b>${LINHAS.length}</b> cliente(s) · <b>${comPlano}</b> com plano. Confira as primeiras linhas:</p>
      <div class="v20-prev">${LINHAS.slice(0, 8).map(r => `<div><b>${esc(r.nome || '—')}</b><span>${esc(r.whatsapp || 'sem WhatsApp')}${r.plano ? ` · ${esc(r.plano)}${r.valor ? ' ' + moeda(r.valor) : ''}${r.vence ? ' · vence ' + dataBR(r.vence) : ''}` : ''}</span></div>`).join('')}</div>
      <button class="btn-modal primario" style="max-width:320px;margin-top:10px" id="mgOk" onclick="V20.importar()"><i class="bi bi-box-arrow-in-down"></i> Importar ${LINHAS.length} cliente(s)</button>`;
  },
  async importar(){
    const r = await acao('migracao_importar', { p_linhas: LINHAS }, document.getElementById('mgOk'));
    if (!r) return;
    janela('<i class="bi bi-check2-circle"></i> Importação', `<p>${r.novos} novo(s) · ${r.atualizados} já existiam · ${r.planos} plano(s) criados.</p>
      ${r.erros.length ? `<p class="text-sm" style="margin-top:8px"><b>Para conferir (${r.erros.length}):</b></p><div class="v20-prev">${r.erros.slice(0, 40).map(e => `<div><b>Linha ${e.linha} · ${esc(e.nome || '')}</b><span>${esc(e.motivo)}</span></div>`).join('')}</div>` : ''}
      <button class="btn-modal primario" style="margin-top:12px" onclick="V15.fechar();navegar('migracao',{aba:'convites'})"><i class="bi bi-send"></i> Ir para os convites</button>`);
  },
  enviado(id){ rpc('convite_enviado', { p_id: id }).then(() => setTimeout(() => navegar('migracao', { aba: 'convites' }), 600)).catch(() => {}); },
  copiar(id){ const c = MG.convites.find(x => x.id === id); navigator.clipboard.writeText(`${APP()}?convite=${c.codigo}`).then(() => DB.toast('Link copiado', 'sucesso')); },
  async salvarPix(){
    const P = (() => { try { return lerPersonalidade(); } catch(_){ return {}; } })();
    const novo = Object.assign({}, P, { pix_tipo: v('pgTipo'), pix_chave: v('pgChave').trim(), pix_nome: v('pgNome').trim(), pix_cidade: v('pgCid').trim() });
    const b = document.getElementById('pgOk'); b.disabled = true;
    try { await Equipe.gravarPersonalidade(novo); salvarPersonalidade(novo); DB.toast('Pix salvo.', 'sucesso'); navegar('pagamentos'); }
    catch(e){ DB.toast(e.message || 'Não deu certo.', 'erro'); }
    b.disabled = false;
  },
};
Object.assign(TITULOS, { beneficios: 'Benefícios do assinante', indicacao: 'Indique um amigo', migracao: 'Migrar clientes', pagamentos: 'Pagamentos' });
})();
