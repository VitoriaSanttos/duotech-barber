/* ═══════════════════════════════════════════════
   agenda-real.js · Agenda ligada ao banco (painel com login)

   • Lê os horários da tabela `agendamentos` (inclusive os marcados
     pelo app do cliente, que aparecem com o ícone de celular).
   • Novo agendamento: acha ou cadastra o cliente pelo WhatsApp e grava.
   • Abrir um horário: confirmar, concluir (com forma de pagamento),
     faltou, cancelar, remarcar e lembrete no WhatsApp.
   Os pontos do clube entram sozinhos quando o horário é concluído
   e pago (regra que já está no banco).
   No modo demonstração este arquivo não faz nada.
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (CONFIG.MODO_DEMO) return;

const esc = DB.esc;
const R = { itens: [], porId: {}, clientes: null, servicosOk: false };
window.AGENDA_REAL = R;

const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const soNumeros = t => String(t || '').replace(/\D/g, '');
const fone = t => { const n = soNumeros(t); return n.length > 11 && n.startsWith('55') ? n.slice(2) : n; };   // igual ao banco
const foneBonito = t => { const n = fone(t);
  return n.length === 11 ? `(${n.slice(0,2)}) ${n.slice(2,7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0,2)}) ${n.slice(2,6)}-${n.slice(6)}` : n; };
const linkWa = (w, msg) => `https://wa.me/55${fone(w)}?text=${encodeURIComponent(msg)}`;
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', cartao_credito: 'Crédito', cartao_debito: 'Débito', plano: 'Plano', cortesia: 'Cortesia', troca: 'Troca de serviço' };

function traduz(e){
  const m = String(e && (e.message || e.details) || e || '');
  if (/agend_sem_conflito_barbeiro|exclusion|23P01/i.test(m + (e && e.code))) return 'Esse profissional já tem horário nesse período. Escolha outro horário ou outro profissional.';
  if (/fim > inicio|check constraint/i.test(m)) return 'Confira o horário.';
  return window.erroEquipe ? window.erroEquipe(e) : m;
}
async function conexao(){ return [await Equipe.sb(), await Equipe.eid()]; }

/* ───── serviços de verdade (para o Novo agendamento) ───── */
async function carregarServicos(){
  if (R.servicosOk) return;
  const [c, eid] = await conexao();
  const { data, error } = await c.from('servicos').select('*').eq('empresa_id', eid).eq('ativo', true).order('ordem').order('nome');
  if (error) throw error;
  if (data && data.length) { SERVICOS.length = 0; data.forEach(s => SERVICOS.push({ ...s, preco: Number(s.preco), duracao_min: Number(s.duracao_min) || 30 })); }
  R.servicosOk = true;
}

/* ───── horários do período ───── */
R.cor = function(a){
  if (a.status === 'faltou' || a.status === 'cancelado') return 'vermelho';
  if (a.status === 'concluido') return 'cinza';
  if (/infantil/i.test(a.servico || '') || (a.plano && /infantil/i.test(a.plano.nome))) return 'rosa';
  if (!a.plano) return 'verde';
  if (a.plano.cor) return 'cor-plano';
  const v = a.plano.preco;
  return v <= 165 ? 'laranja' : v <= 255 ? 'azul' : v <= 355 ? 'roxo' : 'preto';
};
/* v94: cor escolhida no cadastro do plano (Cadastros → Planos → Cor na agenda) */
R.corEstilo = a => (a && a.plano && a.plano.cor && !['faltou','cancelado','concluido'].includes(a.status)) ? `--evc:${a.plano.cor};` : '';
R.legendaPlanos = () => { const vistos = {}; Object.values(R.planos || {}).forEach(p => { if (p.cor && !vistos[p.nome]) vistos[p.nome] = p.cor; });
  return Object.entries(vistos).map(([n, c]) => `<span><i style="background:${c}"></i>${String(n).replace(/[<>&"]/g, '')}</span>`).join(''); };
R.carregar = async function(de, ate){
  const [c, eid] = await conexao();
  await carregarServicos().catch(() => {});
  const ini = new Date(de.getFullYear(), de.getMonth(), de.getDate());
  const fim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate() + 1);
  const base = 'id,inicio,fim,status,origem,preco,desconto,servico_nome,servico_id,barbeiro_id,cliente_id,observacoes,forma_pagamento,pago,plano_cliente_id,clientes(nome,whatsapp)';
  const busca = cols => c.from('agendamentos').select(cols)
    .eq('empresa_id', eid).gte('inicio', ini.toISOString()).lt('inicio', fim.toISOString())
    .neq('status', 'cancelado').order('inicio');
  // versão 16: chegada, atraso e sinal (se o SQL novo ainda não rodou, usa o básico)
  let { data, error } = await busca(base + ',chegou_em,atraso_min,sinal_valor,sinal_pago,sinal_informado_em,confirmado_cliente_em,extras,troca_detalhe,atendimento_inicio,atendimento_fim,horas_conta,encaixe');
  if (error) ({ data, error } = await busca(base + ',chegou_em,atraso_min,sinal_valor,sinal_pago,sinal_informado_em,confirmado_cliente_em,extras,troca_detalhe,atendimento_inicio,atendimento_fim,horas_conta'));   // v106: banco ainda sem a coluna encaixe
  if (error) ({ data, error } = await busca(base + ',chegou_em,atraso_min,sinal_valor,sinal_pago,sinal_informado_em,confirmado_cliente_em'));
  if (error) ({ data, error } = await busca(base));
  if (error) throw error;
  R.itens = (data || []).map(a => {
    const i = new Date(a.inicio), f = new Date(a.fim);
    const minIni = i.getHours() * 60 + i.getMinutes();
    return { id: a.id, data: iso(i), ini: minIni, fim: Math.max(minIni + 15, mesmoDiaMin(i, f)),
      cliente: (a.clientes && a.clientes.nome) || 'Cliente', whatsapp: (a.clientes && a.clientes.whatsapp) || '',
      servico: a.servico_nome || 'Serviço', valor: Math.max(Number(a.preco) - Number(a.desconto || 0), 0),
      barbeiro: a.barbeiro_id || '', status: a.status, origem: a.origem, doApp: a.origem === 'link', confirmou: !!a.confirmado_cliente_em,
      encaixe: !!a.encaixe || /^Encaixe/.test(a.observacoes || ''), raw: a };
  });
  // versão 33: cor por plano (laranja/azul/roxo/preto), avulso verde, infantil rosa
  R.planos = {};
  try {
    const { data: pu } = await c.from('planos_cliente_usos').select('id,cliente_id,valor_personalizado,planos_cliente!plano_id(nome,preco,cor)').eq('empresa_id', eid).eq('status', 'ativo');
    const porUso = {};
    (pu || []).forEach(u => { const p = u.planos_cliente || {}; R.planos[u.cliente_id] = porUso[u.id] = { usoId: u.id, preco: Number(u.valor_personalizado != null ? u.valor_personalizado : p.preco) || 0, nome: p.nome || '', cor: p.cor || null }; });
    // v109: outra pessoa que usa o plano do titular (ex.: o filho) aparece com o plano dele
    try {
      const { data: ou, error: eu } = await c.from('planos_cliente_usuarios').select('assinatura_id,cliente_id').eq('empresa_id', eid).eq('ativo', true);
      if (!eu) (ou || []).forEach(x => { if (porUso[x.assinatura_id] && !R.planos[x.cliente_id]) R.planos[x.cliente_id] = Object.assign({}, porUso[x.assinatura_id], { doTitular: true }); });
    } catch (e2) {}
  } catch (e) { R.planos = {}; }
  R.itens.forEach(x => { x.plano = R.planos[x.raw.cliente_id] || null; });
  R.porId = Object.fromEntries(R.itens.map(x => [x.id, x]));
  // palavra de Deus nos lembretes (opção em Ajustes; se não achar, não envia)
  try { const { data: aj } = await c.from('empresa_ajustes').select('mensagem_deus').eq('empresa_id', eid).maybeSingle(); R.deus = !!(aj && aj.mensagem_deus); } catch(e){ R.deus = false; }
  // folgas e bloqueios (versão 25): um pedaço por dia, para desenhar na grade
  R.bloqueios = [];
  try {
    const { data: bl } = await c.from('bloqueios').select('id,inicio,fim,motivo,barbeiro_id')
      .eq('empresa_id', eid).lt('inicio', fim.toISOString()).gt('fim', ini.toISOString()).order('inicio');
    (bl || []).forEach(b => {
      const bi = new Date(b.inicio), bf = new Date(b.fim);
      for (let d = new Date(bi.getFullYear(), bi.getMonth(), bi.getDate()); d < bf; d.setDate(d.getDate() + 1)) {
        const d0 = new Date(d), d1 = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
        if (d1 <= ini || d0 >= fim) continue;
        const a = Math.max(bi, d0), z = Math.min(bf, d1);
        R.bloqueios.push({ id: b.id, data: iso(d0), ini: Math.round((a - d0) / 60000), fim: Math.round((z - d0) / 60000),
          barbeiro: b.barbeiro_id || '', motivo: b.motivo || '' });
      }
    });
  } catch(e){ R.bloqueios = []; }
};
const mesmoDiaMin = (i, f) => iso(i) === iso(f) ? f.getHours() * 60 + f.getMinutes() : 24 * 60;

/* ───── janela própria (não mexe nas janelas de demonstração) ───── */
function janela(id, html){
  let o = document.getElementById(id);
  if (!o) { o = document.createElement('div'); o.className = 'overlay'; o.id = id; document.body.appendChild(o); }
  o.innerHTML = `<div class="modal">${html}</div>`;
  _abrirModal(id);
  return o;
}
const topo = (id, titulo) => `<div class="modal-topo"><h3>${titulo}</h3><button class="btn-fechar" onclick="fecharModal('${id}')" aria-label="Fechar">×</button></div>`;
const nomeProf = id => (obterBarbeiros().find(b => b.id === id) || {}).nome || 'Sem profissional';
const recarregar = () => { if (window._telaAtual === 'agenda') navegar('agenda'); };

/* v108: hora que o cliente chegou, que o atendimento começou e que terminou (saiu).
   Grava em chegou_em, atendimento_inicio e atendimento_fim. */
const hhmmOu = v => v ? hhmm(new Date(v)) : '';
function blocoHoras(px, v, aberto, dica){
  return `<details class="campo" ${aberto ? 'open' : ''} style="border:1px dashed var(--border, #444);border-radius:10px;padding:10px">
    <summary style="cursor:pointer;font-weight:700"><i class="bi bi-clock-history"></i> Horários do atendimento <span class="text-muted" style="font-weight:400">(chegada, começo e fim)</span></summary>
    <div class="campo-row" style="margin-top:8px">
      <div class="campo"><label for="${px}Chegou">Chegou</label><input id="${px}Chegou" type="time" value="${v.chegou || ''}"></div>
      <div class="campo"><label for="${px}Comecou">Começou</label><input id="${px}Comecou" type="time" value="${v.comecou || ''}"></div>
      <div class="campo"><label for="${px}Terminou">Terminou (saiu)</label><input id="${px}Terminou" type="time" value="${v.terminou || ''}"></div>
    </div>
    <small class="text-muted">${dica}</small></details>`;
}
/* lê os três campos no dia informado; devolve { erro } se a ordem estiver errada */
function lerHoras(px, dia){
  const em = k => { const el = document.getElementById(px + k); return el && el.value ? new Date(`${dia}T${el.value}:00`) : null; };
  const h = { chegou: em('Chegou'), comecou: em('Comecou'), terminou: em('Terminou') };
  if (h.chegou && h.comecou && h.chegou > h.comecou) return { erro: 'A chegada não pode ser depois do começo do atendimento.' };
  if (h.comecou && h.terminou && h.terminou <= h.comecou) return { erro: 'O fim do atendimento precisa ser depois do começo.' };
  if (h.chegou && h.terminou && h.terminou <= h.chegou) return { erro: 'O fim do atendimento precisa ser depois da chegada.' };
  return h;
}
const colunasHoras = h => { const o = {};
  if (h.chegou) o.chegou_em = h.chegou.toISOString();
  if (h.comecou) o.atendimento_inicio = h.comecou.toISOString();
  if (h.terminou) o.atendimento_fim = h.terminou.toISOString();
  return o; };

/* v108: editar só os horários de um atendimento (encaixe, atendimento já feito ou já fechado).
   Não mexe no valor, no caixa nem na comissão. */
R.horas = function(id){
  const x = R.porId[id]; if (!x) return;
  const a = x.raw;
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-clock-history" style="color:var(--accent)"></i> Horários do atendimento')}
    <div class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.servico)} · ${esc(new Date(a.inicio).toLocaleDateString('pt-BR'))}</div>
    <div class="campo-row">
      <div class="campo"><label for="hEntrada">Horário na agenda: entrada</label><input id="hEntrada" type="time" value="${hhmm(new Date(a.inicio))}"></div>
      <div class="campo"><label for="hSaida">Saída</label><input id="hSaida" type="time" value="${hhmm(new Date(a.fim))}"></div>
    </div>
    ${blocoHoras('h', { chegou: hhmmOu(a.chegou_em), comecou: hhmmOu(a.atendimento_inicio), terminou: hhmmOu(a.atendimento_fim) }, true,
      'Mudar aqui não altera valor, caixa nem comissão. Para mudar pagamento, use Editar comanda.')}
    <div class="modal-acoes"><button class="btn-topo" onclick="AGENDA_REAL.abrir('${id}')">Voltar</button>
      <button class="btn-topo primario" id="hOk" onclick="AGENDA_REAL.salvarHoras('${id}')"><i class="bi bi-check-lg"></i> Salvar horários</button></div>`);
};
R.salvarHoras = async function(id){
  const x = R.porId[id]; if (!x) return;
  const a = x.raw, dia = iso(new Date(a.inicio));
  const ent = document.getElementById('hEntrada').value, sai = document.getElementById('hSaida').value;
  if (!ent || !sai) return DB.toast('Preencha a entrada e a saída da agenda.', 'aviso');
  const ini = new Date(`${dia}T${ent}:00`), fim = new Date(`${dia}T${sai}:00`);
  if (fim <= ini) return DB.toast('A saída precisa ser depois da entrada.', 'aviso');
  const h = lerHoras('h', dia); if (h.erro) return DB.toast(h.erro, 'aviso');
  const mudou = { inicio: ini.toISOString(), fim: fim.toISOString(),
    chegou_em: h.chegou ? h.chegou.toISOString() : null,
    atendimento_inicio: h.comecou ? h.comecou.toISOString() : null,
    atendimento_fim: h.terminou ? h.terminou.toISOString() : null };
  const btn = document.getElementById('hOk'); btn.disabled = true;
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update(mudou).eq('id', id);
    if (error) throw error;
    Object.assign(a, mudou);
    fecharModal('modal-ag-real'); DB.toast('Horários salvos', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); btn.disabled = false; }
};

/* ───── abrir um horário ───── */
R.abrir = function(id){
  const x = R.porId[id]; if (!x) return;
  const a = x.raw, i = new Date(a.inicio);
  const quando = i.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }) + ' · ' + hhmm(i);
  const st = (window.AGENDA_NOME_STATUS || {})[a.status] || a.status;
  const aberto = ['agendado', 'confirmado', 'em_atendimento'].includes(a.status);
  const nome1 = x.cliente.split(' ')[0].toLowerCase().replace(/^./, c => c.toUpperCase());
  const linkConf = location.origin + location.pathname.replace(/[^/]*$/, '') + 'agendar.html?confirmar=' + x.id;
  const lembrete = `Olá, ${nome1}! Lembrete do seu horário: ${x.servico}, ${quando}${a.barbeiro_id ? ' com ' + nomeProf(a.barbeiro_id) : ''}.` +
    (['agendado', 'confirmado'].includes(a.status) ? `\nToque para confirmar: ${linkConf}` : '') + `\nAté lá!` +
    (R.deus && window.MENSAGEM_DEUS ? '\n\n' + MENSAGEM_DEUS.texto(MENSAGEM_DEUS.sortear(x.id)) : '');
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-calendar-event" style="color:var(--accent)"></i> Agendamento')}
    <div style="background:var(--bg2);border-radius:var(--r);padding:14px;margin-bottom:12px">
      <div style="font-size:1.1rem;font-weight:800">${esc(x.cliente)}</div>
      <div style="font-size:.82rem;color:var(--muted);margin-top:2px">${esc(quando)} · ${esc(nomeProf(a.barbeiro_id))}</div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
        <span class="badge ${{agendado:'amarelo',confirmado:'verde',em_atendimento:'verde',concluido:'cinza',faltou:'vermelho'}[a.status] || 'cinza'}">${esc(st)}</span>
        ${x.doApp ? '<span class="badge azul"><i class="bi bi-phone"></i> Marcado pelo app</span>' : '<span class="badge cinza">Balcão</span>'}
        ${x.confirmou ? '<span class="badge verde"><i class="bi bi-check2-circle"></i> Confirmou pelo link</span>' : ''}
        ${a.pago ? `<span class="badge verde">Pago · ${esc(FORMAS[a.forma_pagamento] || a.forma_pagamento || '')}</span>` : ''}
      </div>
    </div>
    <div class="section-box" style="margin-bottom:12px">
      <div style="font-size:.88rem;font-weight:700">${esc(x.servico)}</div>
      <div style="font-size:.86rem;color:var(--verde);font-weight:700;margin-top:4px">${DB.moeda(x.valor)}</div>
      ${x.whatsapp ? `<div class="text-sm text-muted" style="margin-top:6px"><i class="bi bi-whatsapp"></i> ${esc(foneBonito(x.whatsapp))}</div>` : ''}
      ${(a.extras || []).length ? `<div class="text-sm" style="margin-top:6px"><i class="bi bi-plus-circle"></i> Extras: ${a.extras.map(e => esc(e.nome) + ' (' + DB.moeda(e.preco) + ')').join(', ')}</div>` : ''}
      ${a.forma_pagamento && !a.pago ? `<div class="text-sm" style="margin-top:6px"><i class="bi bi-wallet2"></i> Vai pagar com: <b>${esc(FORMAS[a.forma_pagamento] || a.forma_pagamento)}</b></div>` : ''}
      ${a.troca_detalhe ? `<div class="text-sm" style="margin-top:6px"><i class="bi bi-arrow-left-right"></i> Troca: ${esc(a.troca_detalhe)}</div>` : ''}
      ${a.observacoes ? `<div class="text-sm" style="margin-top:6px">${esc(a.observacoes)}</div>` : ''}
      ${a.chegou_em || a.atendimento_inicio || a.atendimento_fim ? `<div class="text-sm" style="margin-top:6px"><i class="bi bi-clock-history"></i> ${[a.chegou_em ? 'Chegou ' + hhmmOu(a.chegou_em) : '', a.atendimento_inicio ? 'começou ' + hhmmOu(a.atendimento_inicio) : '', a.atendimento_fim ? 'terminou ' + hhmmOu(a.atendimento_fim) : ''].filter(Boolean).join(' · ')}</div>` : ''}
    </div>
    ${aberto ? `
      <button class="btn-modal primario" onclick="AGENDA_REAL.concluir('${a.id}')"><i class="bi bi-check2-all"></i> Concluir atendimento</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        ${a.status === 'agendado' ? `<button class="btn-modal secundario" onclick="AGENDA_REAL.status('${a.id}','confirmado')"><i class="bi bi-check-lg"></i> Confirmar</button>` : ''}
        <button class="btn-modal secundario" onclick="AGENDA_REAL.remarcar('${a.id}')"><i class="bi bi-arrow-repeat"></i> Remarcar</button>
        ${x.whatsapp ? `<a class="btn-modal secundario" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="${esc(linkWa(x.whatsapp, lembrete))}"><i class="bi bi-whatsapp"></i> Lembrete</a>` : ''}
        <button class="btn-modal secundario" onclick="AGENDA_REAL.status('${a.id}','faltou')"><i class="bi bi-person-x"></i> Faltou</button>
        <button class="btn-modal secundario" onclick="AGENDA_REAL.extra('${a.id}')"><i class="bi bi-pencil-square"></i> Editar serviço</button>
        <button class="btn-modal secundario" onclick="AGENDA_REAL.terminou('${a.id}')"><i class="bi bi-stopwatch"></i> Terminou antes</button>
        <button class="btn-modal secundario" onclick="AGENDA_REAL.horas('${a.id}')"><i class="bi bi-clock-history"></i> Editar horários</button>
      </div>
      <button class="btn-modal secundario" id="btnCancelarAg" style="margin-top:8px;color:var(--vermelho);border-color:var(--vermelho)" onclick="AGENDA_REAL.cancelar('${a.id}', this)"><i class="bi bi-x-circle"></i> Cancelar horário</button>`
    : `<p class="text-sm text-muted">Este horário já foi ${a.status === 'faltou' ? 'marcado como falta' : 'concluído'}.</p>
       ${a.status === 'concluido' ? `<button class="btn-modal secundario" onclick="AGENDA_REAL.editarComanda('${a.id}')"><i class="bi bi-pencil-square"></i> Editar comanda</button>` : ''}
       <button class="btn-modal secundario" style="margin-top:8px" onclick="AGENDA_REAL.horas('${a.id}')"><i class="bi bi-clock-history"></i> Editar horários</button>`}`);
};

/* v100: editar uma comanda já fechada.
   Desfaz o fechamento (financeiro, caixa, estoque, uso do plano, selo) e abre
   a tela de fechamento já preenchida para corrigir e fechar de novo. */
R.editarComanda = function(id){
  const x = R.porId[id]; if (!x) return;
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-pencil-square" style="color:var(--accent)"></i> Editar comanda')}
    <div class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.servico)} · ${DB.moeda(x.valor)}</div>
    <p class="text-sm">A comanda vai ser <b>reaberta</b>: os lançamentos dela saem do financeiro e do caixa, os produtos voltam ao estoque e o atendimento do plano volta para o cliente.</p>
    <p class="text-sm">Em seguida abre a tela de fechamento já preenchida. Corrija o que precisar e clique em <b>Fechar e registrar</b>.</p>
    <p class="text-sm text-muted">Se você fechar a tela sem salvar, a comanda fica aberta na agenda (Em atendimento) até ser fechada de novo.</p>
    <div class="modal-acoes"><button class="btn-topo" onclick="fecharModal('modal-ag-real')">Voltar</button>
      <button class="btn-topo primario" id="ecOk" onclick="AGENDA_REAL.reabrir('${id}')">Reabrir e editar</button></div>`);
};
R.reabrir = async function(id){
  const btn = document.getElementById('ecOk'); if (btn) btn.disabled = true;
  try {
    const { data, error } = await (await Equipe.sb()).rpc('barbearia_reabrir_comanda', { p_agendamento: id });
    if (error) throw error;
    if (data && data.erro) { if (btn) btn.disabled = false; return DB.toast(data.erro, 'aviso', 7000); }
    const x = R.porId[id];
    if (x) Object.assign(x.raw, { status: 'em_atendimento', pago: false, forma_pagamento: data.forma });
    R._prefill = data;
    _produtos = null;
    await R.concluir(id);
    DB.toast('Comanda reaberta. Corrija e feche de novo.', 'info', 4000);
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); if (btn) btn.disabled = false; }
};

R.status = async function(id, st){
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update({ status: st }).eq('id', id);
    if (error) throw error;
    fecharModal('modal-ag-real');
    DB.toast({ confirmado: 'Horário confirmado', faltou: 'Marcado como falta', em_atendimento: 'Atendimento começou: o tempo está contando' }[st] || 'Salvo', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 5000); }
};
R.cancelar = async function(id, btn){
  if (!btn.dataset.ok) { btn.dataset.ok = '1'; btn.innerHTML = 'Toque de novo para cancelar'; setTimeout(() => { delete btn.dataset.ok; btn.innerHTML = '<i class="bi bi-x-circle"></i> Cancelar horário'; }, 3500); return; }
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update({ status: 'cancelado', cancelado_por: 'barbearia' }).eq('id', id);
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast('Horário cancelado', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 5000); }
};

/* v69: serviço extra num horário já marcado (o cliente resolveu fazer mais coisa) */
R.extra = async function(id){
  const x = R.porId[id]; if (!x) return;
  await carregarServicos().catch(() => {});
  const exTot = (x.raw.extras || []).reduce((t, e) => t + Number(e.preco || 0), 0);
  const principal = Math.max(Number(x.raw.preco || 0) - exTot, 0);
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-pencil-square" style="color:var(--accent)"></i> Editar serviço')}
    <div class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.servico)} · ${DB.moeda(Number(x.raw.preco || 0))}</div>
    <div class="campo"><label for="exPrinc">Serviço principal</label>
      <div class="ex-linha"><select id="exPrinc" onchange="AGENDA_REAL.precoPrinc()">${SERVICOS.map(s => `<option value="${esc(s.id)}" data-preco="${Number(s.preco)}" ${String(s.id) === String(x.raw.servico_id) ? 'selected' : ''}>${esc(s.nome)} · ${DB.moeda(s.preco)}</option>`).join('')}</select>
        <input id="exPrincV" inputmode="decimal" aria-label="Valor do serviço principal" style="width:90px" value="${String(principal.toFixed(2)).replace('.', ',')}">
        <button type="button" class="btn-topo primario" onclick="AGENDA_REAL.salvarPrinc('${id}')"><i class="bi bi-check2"></i> Salvar</button></div></div>
    ${(x.raw.extras || []).length ? `<div class="campo"><label>Extras já lançados <span class="text-muted">(lançou errado? troque ou tire)</span></label>
      ${x.raw.extras.map((e, i) => `<div class="ex-linha"><select id="exT${i}" aria-label="Trocar ${esc(e.nome)}">${SERVICOS.map(s => `<option value="${esc(s.id)}" ${String(s.id) === String(e.id) ? 'selected' : ''}>${esc(s.nome)} · ${DB.moeda(s.preco)}</option>`).join('')}</select>
        <button type="button" class="btn-topo" onclick="AGENDA_REAL.trocarExtra('${id}',${i})"><i class="bi bi-arrow-repeat"></i> Trocar</button>
        <button type="button" class="btn-topo" onclick="AGENDA_REAL.removerExtra('${id}',${i})" aria-label="Tirar ${esc(e.nome)}"><i class="bi bi-trash"></i></button></div>`).join('')}</div>` : ''}
    <div class="campo"><label for="exServ">Qual serviço a mais?</label><select id="exServ">${SERVICOS.map(s => `<option value="${esc(s.id)}">${esc(s.nome)} · ${DB.moeda(s.preco)}</option>`).join('')}</select></div>
    <p class="text-sm text-muted" style="margin:6px 0 12px"><i class="bi bi-info-circle"></i> O extra não ocupa tempo na agenda: é feito dentro do mesmo horário do serviço principal. O barbeiro vê se consegue fazer.</p>
    <button class="btn-modal primario" id="exOk" onclick="AGENDA_REAL.salvarExtra('${id}')"><i class="bi bi-check-lg"></i> Adicionar</button>`);
};
R.salvarExtra = async function(id){
  const x = R.porId[id], a = x.raw, s = SERVICOS.find(v => String(v.id) === document.getElementById('exServ').value); if (!s) return;
  const btn = document.getElementById('exOk'); btn.disabled = true;
  const extras = [...(a.extras || []), { id: s.id, nome: s.nome, preco: Number(s.preco), min: s.duracao_min }];
  const novo = { extras, preco: Number(a.preco || 0) + Number(s.preco), servico_nome: (a.servico_nome || x.servico) + ' + ' + s.nome };
  // v95: o extra não conta hora a mais para o barbeiro: guarda as horas do atendimento original
  if (a.horas_conta == null) novo.horas_conta = Math.round((new Date(a.fim) - new Date(a.inicio)) / 36000) / 100;
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update(novo).eq('id', id);
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast(`${s.nome} adicionado · total ${DB.moeda(novo.preco)}`, 'sucesso'); recarregar();
  } catch(e){ DB.toast(/extras/i.test(e.message || '') ? 'Falta rodar o agenda-v69.sql no Supabase.' : traduz(e), 'erro', 6000); btn.disabled = false; }
};
/* v97: editar extra lançado errado (trocar ou tirar) */
async function gravarExtras(id, extras, msg){
  const x = R.porId[id], a = x.raw;
  const antes = (a.extras || []).reduce((t, e) => t + Number(e.preco || 0), 0), depois = extras.reduce((t, e) => t + Number(e.preco || 0), 0);
  const base = String(a.servico_nome || x.servico).split(' + ')[0];
  const novo = { extras, preco: Math.max(Number(a.preco || 0) - antes + depois, 0), servico_nome: [base, ...extras.map(e => e.nome)].join(' + ') };
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update(novo).eq('id', id);
    if (error) throw error;
    a.extras = extras; a.preco = novo.preco; a.servico_nome = novo.servico_nome; x.servico = novo.servico_nome;
    DB.toast(msg + ' · total ' + DB.moeda(novo.preco), 'sucesso');
    R.extra(id); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); }
}
R.precoPrinc = function(){
  const o = document.getElementById('exPrinc').selectedOptions[0];
  if (o) document.getElementById('exPrincV').value = String(Number(o.dataset.preco).toFixed(2)).replace('.', ',');
};
R.salvarPrinc = async function(id){
  const x = R.porId[id]; if (!x) return; const a = x.raw;
  const s = SERVICOS.find(v => String(v.id) === document.getElementById('exPrinc').value); if (!s) return;
  const v = Number(String(document.getElementById('exPrincV').value || '0').replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(v) || v < 0) return DB.toast('Confira o valor.', 'aviso');
  const extras = a.extras || [];
  const novo = { servico_id: s.id, preco: Math.round((v + extras.reduce((t, e) => t + Number(e.preco || 0), 0)) * 100) / 100,
    servico_nome: [s.nome, ...extras.map(e => e.nome)].join(' + ') };
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update(novo).eq('id', id);
    if (error) throw error;
    Object.assign(a, novo); x.servico = novo.servico_nome;
    DB.toast(`Serviço: ${novo.servico_nome} · total ${DB.moeda(novo.preco)}`, 'sucesso');
    R.extra(id); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); }
};
R.trocarExtra = function(id, i){
  const x = R.porId[id]; if (!x) return;
  const s = SERVICOS.find(v => String(v.id) === document.getElementById('exT' + i).value); if (!s) return;
  const extras = (x.raw.extras || []).slice(); const velho = extras[i];
  extras[i] = { id: s.id, nome: s.nome, preco: Number(s.preco), min: s.duracao_min };
  gravarExtras(id, extras, `${velho ? velho.nome : 'Extra'} trocado por ${s.nome}`);
};
R.removerExtra = function(id, i){
  const x = R.porId[id]; if (!x) return;
  const extras = (x.raw.extras || []).slice(); const velho = extras[i];
  if (!velho || !confirm(`Tirar ${velho.nome} (${DB.moeda(velho.preco)}) deste atendimento?`)) return;
  extras.splice(i, 1);
  gravarExtras(id, extras, `${velho.nome} retirado`);
};
/* v69: terminou antes do previsto: libera o resto do horário para encaixar outro cliente */
R.terminou = async function(id){
  const x = R.porId[id], a = x.raw;
  const agora = new Date(); agora.setSeconds(0, 0); agora.setMinutes(Math.ceil(agora.getMinutes() / 5) * 5);
  const ini = new Date(a.inicio), fimAtual = new Date(a.fim);
  let fim = agora < ini ? new Date(ini.getTime() + 15 * 60000) : agora;
  if (fim >= fimAtual) return DB.toast('O horário já está no fim. Nada para liberar.', 'aviso');
  const livre = Math.round((fimAtual - fim) / 60000);
  if (!confirm(`Terminou às ${hhmm(fim)}? Isso libera ${livre} min (até ${hhmm(fimAtual)}) na agenda de ${nomeProf(a.barbeiro_id)} para encaixar outro cliente.\n\nEste atendimento continua contando ${Math.round((fimAtual - ini) / 60000)} min para o barbeiro, e o encaixe não conta hora a mais.`)) return;
  try {
    const horas = a.horas_conta != null ? Number(a.horas_conta) : Math.round((fimAtual - ini) / 36000) / 100;
    const { error } = await (await Equipe.sb()).from('agendamentos').update({ fim: fim.toISOString(), horas_conta: horas }).eq('id', id);
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast(`Liberado: ${hhmm(fim)} às ${hhmm(fimAtual)}`, 'sucesso');
    if (confirm(`Quer encaixar alguém agora com ${nomeProf(a.barbeiro_id)} às ${hhmm(fim)}?`)) window.abrirModalNovoAgendamento({ prof: a.barbeiro_id, dia: iso(fim), hora: hhmm(fim), encaixe: true });
    else recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); }
};

/* concluir: valor, desconto, produtos e forma de pagamento (versão 14)
   Grava tudo de uma vez pela função barbearia_fechar_comanda:
   agenda, financeiro, caixa, comissão, pontos, estoque e uso do plano. */
let _produtos = null;
async function produtosVenda(){
  if (_produtos) return _produtos;
  const [c, eid] = await conexao();
  const { data } = await c.from('produtos').select('id,nome,preco_venda,estoque_atual')
    .eq('empresa_id', eid).eq('ativo', true).gt('preco_venda', 0).order('nome');
  return (_produtos = data || []);
}
const numBR = v => Number(String(v || '0').replace(/\./g, '').replace(',', '.'));
// v109: lista dos planos ativos (titular · plano), para escolher qual plano o atendimento usa
async function planosAtivosLista(){
  const [c, eid] = await conexao();
  const { data } = await c.from('planos_cliente_usos').select('id,cliente_id,planos_cliente!plano_id(nome),clientes!cliente_id(nome)').eq('empresa_id', eid).eq('status', 'ativo');
  return (data || []).map(u => ({ id: u.id, cliente_id: u.cliente_id, titular: (u.clientes || {}).nome || 'Cliente', plano: (u.planos_cliente || {}).nome || 'Plano' }))
    .sort((a, b) => a.titular.localeCompare(b.titular, 'pt-BR'));
}
function opcoesPlanoUso(lista, sel){
  return '<option value="">Plano do próprio cliente</option>' + lista.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.titular)} · ${esc(u.plano)}</option>`).join('');
}
R.qtd = {};
R.concluir = async function(id){
  const x = R.porId[id]; if (!x) return;
  R._fechando = id;
  R.qtd = {}; R.descProd = {};
  let prods = []; try { prods = await produtosVenda(); } catch(e){}
  let lp = []; try { lp = await planosAtivosLista(); } catch(e){}
  R._lp = lp;
  const proprio = lp.find(u => u.cliente_id === x.raw.cliente_id), outro = (R.planos || {})[x.raw.cliente_id];
  const selPlano = x.raw.plano_cliente_id || (proprio ? proprio.id : '') || (outro && outro.usoId) || '';
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-receipt" style="color:var(--verde)"></i> Fechar atendimento')}
    <div class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.servico)} · ${esc(nomeProf(x.barbeiro))}</div>
    <div class="campo"><label for="cValor">Valor do serviço (R$)</label>
      <input id="cValor" inputmode="decimal" value="${String(Number(x.raw.preco || 0).toFixed(2)).replace('.', ',')}" oninput="AGENDA_REAL.total()"></div>
    ${prods.length ? `<div class="campo"><label>Produtos vendidos junto</label>
      <div class="v14-prods">${prods.map(p => `<div class="v14-prod"><span>${esc(p.nome)}<small>${DB.moeda(Number(p.preco_venda))}${Number(p.estoque_atual) <= 0 ? ' · sem estoque' : ''}</small></span>
        <button type="button" onclick="AGENDA_REAL.mais('${p.id}',-1)" aria-label="Menos ${esc(p.nome)}">−</button><b id="q-${p.id}">0</b>
        <button type="button" onclick="AGENDA_REAL.mais('${p.id}',1)" aria-label="Mais ${esc(p.nome)}">+</button></div>`).join('')}</div></div>` : ''}
    <div class="campo"><label for="cForma">Forma de pagamento</label>
      <select id="cForma" onchange="AGENDA_REAL.total()">${Object.entries(FORMAS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <div class="campo" id="cPlanoBox" style="display:none"><label for="cPlanoUso">Qual plano este atendimento usa</label>
      <select id="cPlanoUso">${opcoesPlanoUso(lp, selPlano)}</select>
      <small class="text-muted">Ex.: o filho que corta no plano do pai. Conta no limite do mês do titular.</small></div>
    <div class="campo" id="cExBox" style="display:none"><label for="cFormaEx" id="cExLabel">Pago em</label>
      <select id="cFormaEx">${['pix', 'dinheiro', 'cartao_credito', 'cartao_debito'].map(k => `<option value="${k}">${FORMAS[k]}</option>`).join('')}</select></div>
    <div class="campo" id="cTrocaBox" style="display:none"><label for="cTroca">Detalhe da troca <span class="text-muted">(vai para a ficha do cliente)</span></label>
      <textarea id="cTroca" rows="2" maxlength="400">${esc(x.raw.troca_detalhe || '')}</textarea></div>
    <div class="cm-desc">
      <div class="cm-desc-topo"><b><i class="bi bi-tag"></i> Desconto</b>
        <div class="v15-filtros" role="tablist">
          <button type="button" class="ativo" data-dt="serv" onclick="AGENDA_REAL.abaDesc('serv')">No serviço</button>
          <button type="button" data-dt="prod" onclick="AGENDA_REAL.abaDesc('prod')">Nos produtos</button>
          ${(x.raw.extras || []).length ? '<button type="button" data-dt="ext" onclick="AGENDA_REAL.abaDesc(\'ext\')">Nos extras</button>' : ''}</div></div>
      <div class="cm-dp" data-dp="serv">
        <div class="campo-row"><div class="campo"><label for="cDesc">Desconto no serviço (R$)</label>
          <input id="cDesc" inputmode="decimal" value="${String(Number(x.raw.desconto || 0).toFixed(2)).replace('.', ',')}" oninput="AGENDA_REAL.total()"></div>
          <div class="campo"><label>Ou em %</label><div class="cm-pcts">${[5, 10, 15, 20].map(n => `<button type="button" onclick="AGENDA_REAL.pct('cDesc','cValor',${n})">${n}%</button>`).join('')}</div></div></div></div>
      <div class="cm-dp" data-dp="prod" hidden><div id="cDescProd"><p class="text-sm text-muted">Adicione um produto acima com o + para dar desconto nele.</p></div></div>
      ${(x.raw.extras || []).length ? `<div class="cm-dp" data-dp="ext" hidden><div class="campo"><label for="cDescEx">Desconto nos extras (R$) · ${x.raw.extras.map(e => esc(e.nome)).join(', ')}</label>
        <input id="cDescEx" inputmode="decimal" value="0,00" oninput="AGENDA_REAL.total()"></div>
        <div class="campo"><label>Ou em %</label><div class="cm-pcts">${[5, 10, 15, 20].map(n => `<button type="button" onclick="AGENDA_REAL.pctEx(${n})">${n}%</button>`).join('')}</div></div></div>` : ''}
      <p class="text-sm text-muted" id="cDescResumo" style="margin:6px 0 0"></p>
    </div>
    ${(() => { const a = x.raw, ini = new Date(a.inicio), fim = new Date(a.fim);
      const agora = new Date(); agora.setSeconds(0, 0);
      const terminou = a.atendimento_fim ? hhmmOu(a.atendimento_fim) : (iso(agora) === iso(ini) && agora > ini ? hhmm(agora) : hhmm(fim));
      return blocoHoras('c', { chegou: hhmmOu(a.chegou_em), comecou: a.atendimento_inicio ? hhmmOu(a.atendimento_inicio) : hhmm(ini), terminou }, false,
        'Já vem preenchido. Corrija se o cliente chegou, começou ou saiu em outro horário.'); })()}
    <div class="v14-total"><span>Total</span><strong id="cTotal">—</strong></div>
    <p class="text-sm text-muted" id="cAviso">Dinheiro, Pix ou cartão entram no caixa e dão pontos do clube. Plano usa um atendimento do mês do cliente.</p>
    <button class="btn-modal primario" id="cOk" onclick="AGENDA_REAL.confirmarConclusao('${id}')"><i class="bi bi-check2-all"></i> Fechar e registrar</button>`);
  { const f = document.getElementById('cForma'); if (f) { if (x.raw.forma_pagamento && FORMAS[x.raw.forma_pagamento]) f.value = x.raw.forma_pagamento; else if ((R.planos || {})[x.raw.cliente_id] || x.raw.plano_cliente_id) f.value = 'plano'; } }
  const pf = R._prefill; R._prefill = null;   // v100: comanda reaberta vem preenchida
  if (pf) {
    (pf.produtos || []).forEach(p => {
      if (!prods.find(z => z.id === p.id)) return;
      R.qtd[p.id] = (R.qtd[p.id] || 0) + Number(p.qtd || 0);
      const d = Math.max((Number(p.cheio || 0) - Number(p.preco || 0)) * Number(p.qtd || 0), 0);
      if (d > 0) R.descProd[p.id] = (R.descProd[p.id] || 0) + Math.round(d * 100) / 100;
      const el = document.getElementById('q-' + p.id); if (el) el.textContent = R.qtd[p.id];
    });
    R.listaDescProd();
    const fe = document.getElementById('cFormaEx'); if (fe && pf.forma_extras && FORMAS[pf.forma_extras]) fe.value = pf.forma_extras;
    const de = document.getElementById('cDescEx'); if (de && Number(pf.desconto_extras) > 0) de.value = String(Number(pf.desconto_extras).toFixed(2)).replace('.', ',');
    const t = document.querySelector('#modal-ag-real .modal-topo h3'); if (t) t.innerHTML = '<i class="bi bi-pencil-square" style="color:var(--accent)"></i> Editar comanda';
  }
  R.total();
};
R.descProd = {};
R.mais = function(pid, d){
  R.qtd[pid] = Math.max(0, (R.qtd[pid] || 0) + d);
  const el = document.getElementById('q-' + pid); if (el) el.textContent = R.qtd[pid];
  R.listaDescProd(); R.total();
};
/* v95: desconto no serviço, nos produtos ou nos extras */
R.abaDesc = function(t){
  document.querySelectorAll('.cm-desc [data-dt]').forEach(b => b.classList.toggle('ativo', b.dataset.dt === t));
  document.querySelectorAll('.cm-desc [data-dp]').forEach(d => { d.hidden = d.dataset.dp !== t; });
};
R.pct = function(alvo, base, n){
  const b = numBR(document.getElementById(base).value || '0');
  document.getElementById(alvo).value = String((Math.round(b * n) / 100).toFixed(2)).replace('.', ',');
  R.total();
};
R.listaDescProd = function(){
  const box = document.getElementById('cDescProd'); if (!box) return;
  const sel = (_produtos || []).filter(p => (R.qtd[p.id] || 0) > 0);
  if (!sel.length) { box.innerHTML = '<p class="text-sm text-muted">Adicione um produto acima com o + para dar desconto nele.</p>'; return; }
  box.innerHTML = sel.map(p => { const tot = (R.qtd[p.id] || 0) * Number(p.preco_venda);
    return `<div class="cm-dprod"><span>${esc(p.nome)} <small class="text-muted">${R.qtd[p.id]} x ${DB.moeda(Number(p.preco_venda))} = ${DB.moeda(tot)}</small></span>
      <input inputmode="decimal" aria-label="Desconto em ${esc(p.nome)}" placeholder="0,00" value="${R.descProd[p.id] ? String(R.descProd[p.id].toFixed(2)).replace('.', ',') : ''}" oninput="AGENDA_REAL.descProd['${p.id}']=Math.min(numBRx(this.value),${tot});AGENDA_REAL.total()">
      <span class="cm-pcts">${[5, 10, 15, 20].map(n => `<button type="button" onclick="AGENDA_REAL.descProd['${p.id}']=${(Math.round(tot * n) / 100).toFixed(2)};AGENDA_REAL.listaDescProd();AGENDA_REAL.total()">${n}%</button>`).join('')}</span></div>`; }).join('')
    + (sel.length > 1 ? `<div class="cm-dprod cm-dtodos"><span><b>Em todos os produtos</b></span><span class="cm-pcts">${[5, 10, 15, 20].map(n => `<button type="button" onclick="AGENDA_REAL.pctProdTodos(${n})">${n}%</button>`).join('')}</span></div>` : '');
};
/* v102: porcentagem também nos produtos (todos de uma vez) e nos extras */
R.pctProdTodos = function(n){
  (_produtos || []).forEach(p => { const q = R.qtd[p.id] || 0; if (q > 0) R.descProd[p.id] = Math.round(q * Number(p.preco_venda) * n) / 100; });
  R.listaDescProd(); R.total();
};
R.pctEx = function(n){
  const x = R.porId && R.porId[R._fechando]; if (!x) return;
  const tot = (x.raw.extras || []).reduce((t, e) => t + Number(e.preco || 0), 0);
  document.getElementById('cDescEx').value = String((Math.round(tot * n) / 100).toFixed(2)).replace('.', ',');
  R.total();
};
window.numBRx = v => Number(String(v || '0').replace(/\./g, '').replace(',', '.')) || 0;
R.total = function(){
  const v = Math.max(numBR(document.getElementById('cValor').value) - numBR(document.getElementById('cDesc').value), 0);
  Object.keys(R.descProd).forEach(k => { if (!(R.qtd[k] > 0)) delete R.descProd[k]; });
  const dProd = Object.values(R.descProd).reduce((t, x) => t + (Number(x) || 0), 0);
  const dEx = document.getElementById('cDescEx') ? numBR(document.getElementById('cDescEx').value) : 0;
  const forma = document.getElementById('cForma').value;
  const prod = Math.max((_produtos || []).reduce((s, p) => s + (R.qtd[p.id] || 0) * Number(p.preco_venda), 0) - dProd, 0);
  const ex = R.porId && R.porId[R._fechando];
  const vEx = ex ? Math.max((ex.raw.extras || []).reduce((t, e) => t + Number(e.preco || 0), 0) - dEx, 0) : 0;
  const dServ = numBR(document.getElementById('cDesc').value);
  const rs = document.getElementById('cDescResumo');
  if (rs) rs.textContent = (dServ || dProd || dEx) ? 'Descontos: ' + [dServ ? 'serviço ' + DB.moeda(dServ) : '', dProd ? 'produtos ' + DB.moeda(dProd) : '', dEx ? 'extras ' + DB.moeda(dEx) : ''].filter(Boolean).join(' · ') : '';
  const semDinheiro = ['plano', 'cortesia', 'troca'].includes(forma);
  const bx = document.getElementById('cExBox'); if (bx) bx.style.display = semDinheiro && (vEx || prod) ? '' : 'none';
  const lb = document.getElementById('cExLabel'); if (lb) lb.textContent = (vEx && prod ? 'Extras e produtos' : vEx ? 'Serviços extras' : 'Produtos') + ' (' + DB.moeda(vEx + prod) + ') pagos em';
  const tb = document.getElementById('cTrocaBox'); if (tb) tb.style.display = forma === 'troca' ? '' : 'none';
  const pb = document.getElementById('cPlanoBox'); if (pb) pb.style.display = forma === 'plano' ? '' : 'none';   // v109
  const servico = semDinheiro ? vEx : v;
  document.getElementById('cTotal').textContent = DB.moeda(servico + prod) + (forma === 'plano' ? ' (serviço pelo plano' + (vEx ? ' + extras' : '') + ')' : forma === 'cortesia' ? ' (serviço cortesia)' : forma === 'troca' ? ' (troca de serviço' + (vEx ? ' + extras' : '') + ')' : '');
};
R.confirmarConclusao = async function(id){
  const btn = document.getElementById('cOk');
  const valor = numBR(document.getElementById('cValor').value), desc = numBR(document.getElementById('cDesc').value);
  if (!Number.isFinite(valor) || valor < 0 || !Number.isFinite(desc) || desc < 0) return DB.toast('Confira os valores.', 'aviso');
  if (desc > valor) return DB.toast('O desconto não pode passar do valor.', 'aviso');
  const produtos = Object.entries(R.qtd).filter(([, q]) => q > 0).map(([pid, q]) => {
    const p = (_produtos || []).find(z => z.id === pid), cheio = p ? Number(p.preco_venda) : 0;
    const d = Math.min(Number(R.descProd[pid]) || 0, cheio * q);   // v95: desconto no produto vira preço unitário menor
    return { id: pid, qtd: q, preco: Math.round((cheio - d / q) * 100) / 100 }; });
  const descEx = document.getElementById('cDescEx') ? numBR(document.getElementById('cDescEx').value) : 0;
  if (!Number.isFinite(descEx) || descEx < 0) return DB.toast('Confira o desconto dos extras.', 'aviso');
  const xh = R.porId[id], hs = xh ? lerHoras('c', iso(new Date(xh.raw.inicio))) : {};
  if (hs.erro) return DB.toast(hs.erro, 'aviso');
  btn.disabled = true;
  try {
    const ch = colunasHoras(hs);   // v108: grava antes de fechar; o banco mantém o que já estiver preenchido
    if (document.getElementById('cForma').value === 'plano' && document.getElementById('cPlanoUso')) ch.plano_cliente_id = document.getElementById('cPlanoUso').value || null;   // v109: qual plano usa
    if (Object.keys(ch).length) { const { error: eh } = await (await Equipe.sb()).from('agendamentos').update(ch).eq('id', id); if (eh) throw eh; }
    const { data, error } = await (await Equipe.sb()).rpc('barbearia_fechar_comanda', {
      p_agendamento: id, p_forma: document.getElementById('cForma').value, p_desconto: desc, p_preco: valor, p_produtos: produtos, p_desconto_extras: descEx,
      ...(() => { const f = document.getElementById('cForma').value, o = {};
        const bx = document.getElementById('cExBox');
        if (['plano', 'cortesia', 'troca'].includes(f) && bx && bx.style.display !== 'none') o.p_forma_extras = document.getElementById('cFormaEx').value;
        if (f === 'troca') o.p_troca = document.getElementById('cTroca').value.trim();
        return o; })() });
    if (error) throw error;
    if (data && data.erro) {
      btn.disabled = false;
      if (/caixa/i.test(data.erro)) {
        document.getElementById('cAviso').innerHTML = `<span style="color:var(--vermelho)">${esc(data.erro)}</span> <a href="#" onclick="event.preventDefault();fecharModal('modal-ag-real');navegar('caixa')">Abrir o caixa</a>`;
      }
      return DB.toast(data.erro, 'aviso', 5000);
    }
    _produtos = null;
    fecharModal('modal-ag-real');
    DB.toast(`Atendimento fechado · ${DB.moeda(Number(data.total || 0))}${data.pontos ? ` · +${data.pontos} pontos` : ''}`, 'sucesso');
    if (window._telaAtual === 'agenda') navegar('agenda'); else if (window._telaAtual) navegar(window._telaAtual);
  } catch(e){ DB.toast(traduz(e), 'erro', 5000); btn.disabled = false; }
};

/* ───── bloquear horário / folga (versão 25) ───── */
R.bloquear = function(dia, prof){
  const hoje = dia || iso(new Date());
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-slash-circle" style="color:var(--accent)"></i> Bloquear horário')}
    <p class="text-sm text-muted" style="margin-bottom:10px">Folga, almoço, médico… O horário some do link de agendamento do cliente.</p>
    <div class="campo"><label for="bProf">Quem fica indisponível</label>
      <select id="bProf"><option value="">Barbearia inteira</option>${obterBarbeiros().filter(b => b.ativo !== false).map(b =>
        `<option value="${esc(b.id)}" ${b.id === prof ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></div>
    <div class="campo-row">
      <div class="campo"><label for="bDia">Dia</label><input id="bDia" type="date" value="${esc(hoje)}"></div>
      <div class="campo"><label for="bDiaFim">Até o dia (opcional)</label><input id="bDiaFim" type="date"></div>
    </div>
    <label class="text-sm" style="display:flex;gap:6px;align-items:center;margin:6px 0"><input id="bTodo" type="checkbox" onchange="document.getElementById('bHoras').style.display=this.checked?'none':''"> Dia inteiro</label>
    <div class="campo-row" id="bHoras">
      <div class="campo"><label for="bDe">Das</label><input id="bDe" type="time" step="900" value="12:00"></div>
      <div class="campo"><label for="bAte">Até</label><input id="bAte" type="time" step="900" value="13:00"></div>
    </div>
    <div class="campo"><label for="bMot">Motivo (opcional)</label><input id="bMot" maxlength="80" placeholder="Ex.: folga, almoço, consulta"></div>
    <div class="modal-acoes"><button class="btn-topo" onclick="fecharModal('modal-ag-real')">Cancelar</button>
      <button class="btn-topo primario" id="bOk" onclick="AGENDA_REAL.salvarBloqueio()">Bloquear</button></div>`);
};
R.salvarBloqueio = async function(){
  const dia = document.getElementById('bDia').value, fimDia = document.getElementById('bDiaFim').value || dia;
  const todo = document.getElementById('bTodo').checked;
  const de = todo ? '00:00' : document.getElementById('bDe').value, ate = todo ? '23:59' : document.getElementById('bAte').value;
  if (!dia || !de || !ate) return DB.toast('Escolha o dia e os horários.', 'aviso');
  const ini = new Date(`${dia}T${de}:00`), fim = new Date(`${fimDia}T${ate}:00`);
  if (!(fim > ini)) return DB.toast('O fim precisa ser depois do início.', 'aviso');
  const btn = document.getElementById('bOk'); btn.disabled = true;
  try {
    const [c, eid] = await conexao();
    const { error } = await c.from('bloqueios').insert({ empresa_id: eid, barbeiro_id: document.getElementById('bProf').value || null,
      inicio: ini.toISOString(), fim: fim.toISOString(), motivo: document.getElementById('bMot').value.trim() || null });
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast('Horário bloqueado', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); btn.disabled = false; }
};
R.abrirBloqueio = function(id){
  const b = (R.bloqueios || []).find(x => x.id === id); if (!b) return;
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-slash-circle" style="color:var(--accent)"></i> Horário bloqueado')}
    <div class="text-sm"><b>${esc(b.barbeiro ? nomeProf(b.barbeiro) : 'Barbearia inteira')}</b></div>
    <div class="text-sm text-muted" style="margin:4px 0 12px">${esc(b.data.split('-').reverse().join('/'))} · ${hhmm(new Date(2000,0,1,0,b.ini))} às ${hhmm(new Date(2000,0,1,0,b.fim % 1440))}${b.motivo ? ' · ' + esc(b.motivo) : ''}</div>
    <div class="modal-acoes"><button class="btn-topo" onclick="fecharModal('modal-ag-real')">Fechar</button>
      <button class="btn-topo primario" onclick="AGENDA_REAL.removerBloqueio('${esc(id)}')">Liberar horário</button></div>`);
};
R.removerBloqueio = async function(id){
  try {
    const [c, eid] = await conexao();
    const { error } = await c.from('bloqueios').delete().eq('id', id).eq('empresa_id', eid);
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast('Horário liberado', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); }
};

/* remarcar: dia, hora e profissional */
const opcoesProf = sel => '<option value="">Sem preferência</option>' +
  obterBarbeiros().filter(b => b.ativo !== false).map(b => `<option value="${esc(b.id)}" ${b.id === sel ? 'selected' : ''}>${esc(b.nome)}</option>`).join('');
R.remarcar = function(id){
  const x = R.porId[id]; if (!x) return;
  const i = new Date(x.raw.inicio);
  janela('modal-ag-real', `${topo('modal-ag-real', '<i class="bi bi-arrow-repeat" style="color:var(--accent)"></i> Remarcar')}
    <div class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.servico)}</div>
    <div class="campo-row">
      <div class="campo"><label for="rDia">Dia</label><input id="rDia" type="date" value="${iso(i)}"></div>
      <div class="campo"><label for="rHora">Horário</label><input id="rHora" type="time" step="300" value="${hhmm(i)}"></div>
    </div>
    <div class="campo"><label for="rProf">Profissional</label><select id="rProf">${opcoesProf(x.raw.barbeiro_id)}</select></div>
    <button class="btn-modal primario" id="rOk" onclick="AGENDA_REAL.salvarRemarcar('${id}')"><i class="bi bi-check-lg"></i> Salvar</button>`);
};
R.salvarRemarcar = async function(id){
  const x = R.porId[id], btn = document.getElementById('rOk');
  const dia = document.getElementById('rDia').value, hora = document.getElementById('rHora').value;
  if (!dia || !hora) return DB.toast('Escolha dia e horário.', 'aviso');
  const dur = new Date(x.raw.fim) - new Date(x.raw.inicio);
  const ini = new Date(`${dia}T${hora}:00`), fim = new Date(ini.getTime() + dur);
  btn.disabled = true;
  try {
    const { error } = await (await Equipe.sb()).from('agendamentos').update({
      inicio: ini.toISOString(), fim: fim.toISOString(), barbeiro_id: document.getElementById('rProf').value || null }).eq('id', id);
    if (error) throw error;
    fecharModal('modal-ag-real'); DB.toast('Horário remarcado', 'sucesso'); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro', 5000); btn.disabled = false; }
};

/* ───── novo agendamento ───── */
async function listaClientes(){
  if (R.clientes) return R.clientes;
  const [c, eid] = await conexao();
  const { data, error } = await c.from('clientes').select('id,nome,whatsapp').eq('empresa_id', eid).order('nome').limit(3000);
  if (error) throw error;
  return (R.clientes = data || []);
}
/* ───── novo agendamento (v69: dia da agenda + Hoje, serviços extras, forma de pagamento, troca, aviso de não assinante) ───── */
const FORMAS_AG = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao_credito', 'Cartão de crédito'], ['cartao_debito', 'Cartão de débito'], ['plano', 'Plano (cliente do Clube)'], ['troca', 'Troca de serviço']];
let NV = { extras: [], cls: [], planos: [], usos: {} };
async function planosVenda(){
  if (R.planosVenda) return R.planosVenda;
  const [c, eid] = await conexao();
  const { data } = await c.from('planos_cliente').select('id,nome,preco,regra_resumo,descricao,mais_vendido,ordem,frequencia').eq('empresa_id', eid).eq('ativo', true).order('ordem').order('preco');
  return (R.planosVenda = data || []);
}
const diaAgenda = () => { try { const st = window.AGENDA_ESTADO && AGENDA_ESTADO(); if (st && st.data) return iso(st.data); } catch (_) {} return iso(new Date()); };
const servPor = id => SERVICOS.find(x => String(x.id) === String(id));
function nvResumo(){
  const s = servPor((document.getElementById('nServ') || {}).value);
  const ex = NV.extras.map(servPor).filter(Boolean);
  const min = s ? s.duracao_min : 0;   // v99: serviço extra não ocupa tempo, é feito dentro da hora do serviço principal
  const val = (s ? s.preco : 0) + ex.reduce((t, x) => t + Number(x.preco || 0), 0);
  const box = document.getElementById('nExtrasLista');
  if (box) box.innerHTML = ex.length ? ex.map((x, i) => `<span class="nv-chip">${esc(x.nome)} · ${DB.moeda(x.preco)} <button type="button" onclick="AGENDA_REAL.nvTirar(${i})" aria-label="Tirar ${esc(x.nome)}">×</button></span>`).join('') : '<span class="text-sm text-muted">Nenhum extra.</span>';
  const r = document.getElementById('nResumo');
  if (r) r.innerHTML = `<span>${ex.length ? `${esc(s ? s.nome : '')} + ${ex.length} extra${ex.length > 1 ? 's' : ''}` : 'Total'} · ${min} min</span><b>${DB.moeda(val)}</b>`;
  nvForma();
}
function nvForma(){
  const f = (document.getElementById('nForma') || {}).value;
  const t = document.getElementById('nTrocaBox'); if (t) t.style.display = f === 'troca' ? '' : 'none';
  const pb = document.getElementById('nPlanoBox'); if (pb) pb.style.display = f === 'plano' ? '' : 'none';   // v109
  const e = document.getElementById('nExtrasPagto'); if (e) e.style.display = (['plano', 'troca'].includes(f) && NV.extras.length) ? '' : 'none';
}
function nvCliente(){
  const cli = document.getElementById('nCli'), wa = fone(document.getElementById('nWa').value);
  const c = NV.cls.find(x => (wa && fone(x.whatsapp) === wa) || (!wa && x.nome === cli.value)) || NV.cls.find(x => x.nome === cli.value);
  const box = document.getElementById('nPlanoInfo'), f = document.getElementById('nForma');
  if (!c) { box.innerHTML = cli.value.trim().length > 2 ? alertaPlanos('Cliente novo (ainda não cadastrado)') : ''; return; }
  const u = NV.usos[c.id];
  { const ps = document.getElementById('nPlanoUso'); if (ps) ps.value = u ? u.usoId : ''; }   // v109
  if (u) {
    const venc = u.venc ? new Date(u.venc + 'T12:00:00') : null, hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const vencido = venc && venc <= hoje && u.cobranca !== 'asaas';
    f.value = vencido ? 'pix' : 'plano';
    box.innerHTML = vencido
      ? `<div class="nv-alerta vermelho"><i class="bi bi-exclamation-octagon"></i><div><b>Plano ${esc(u.nome)} venceu em ${venc.toLocaleDateString('pt-BR')}.</b> O plano é pago no começo do período: cobre a mensalidade antes do atendimento (Clube Gold > receber), senão o atendimento é cobrado avulso.</div></div>`
      : `<div class="nv-alerta verde"><i class="bi bi-star-fill"></i><div><b>${u.doTitular ? `Usa o plano de ${esc(u.titular || 'outro cliente')}: ${esc(u.nome)}` : `Assinante: ${esc(u.nome)}`}</b>${venc ? ` · pago até ${venc.toLocaleDateString('pt-BR')}` : ''}${u.limite ? ` · usou ${u.usados} de ${u.limite} no mês` : ''}${u.intervalo ? ` · 1 atendimento a cada ${u.intervalo} dias` : ''}${u.obs ? ` · ${esc(u.obs)}` : ''}. Extras fora do plano são cobrados à parte.</div></div>`;
  } else { if (f.value === 'plano') f.value = 'pix'; box.innerHTML = alertaPlanos('Este cliente não é assinante'); }
  if (c.whatsapp && !document.getElementById('nWa').value) document.getElementById('nWa').value = foneBonito(c.whatsapp);
  nvForma();
}
/* v91: a conta de cada plano com o preço avulso certo (corte, corte + barba, infantil, barba) */
function contaPlano(p){
  const preco = nome => { const x = SERVICOS.find(v => String(v.nome).trim().toLowerCase() === nome); return x ? Number(x.preco) : 0; };
  const n = String(p.nome).toLowerCase(), quinz = (p.frequencia || '') === 'quinzenal' || /barba/.test(n);
  let unit = 0, txt = '';
  if (/infantil/.test(n)) unit = preco('corte infantil');
  else if (/corte/.test(n) && /barba/.test(n)) unit = preco('corte') + preco('barba a vapor');
  else if (/barba/.test(n)) unit = preco('barba a vapor');
  else if (/corte/.test(n)) unit = preco('corte');
  if (!unit) return null;
  const vezes = quinz ? 2 : 4; txt = quinz ? 'A cada 15 dias pagaria' : 'Toda semana pagaria';
  const avulso = unit * vezes; return { avulso, eco: avulso - Number(p.preco), txt };
}
function alertaPlanos(titulo){
  const s = servPor((document.getElementById('nServ') || {}).value);
  const avulso = s ? Number(s.preco) : 0;
  return `<div class="nv-alerta ouro"><i class="bi bi-megaphone"></i><div><b>${esc(titulo)}: ofereça o Clube Gold!</b>
    ${NV.planos.length ? `<div class="nv-planos">${NV.planos.map(p => { const c = contaPlano(p);
      return `<div class="nv-plano"><b>${esc(p.nome)}${p.mais_vendido ? ' <span class="badge ouro">mais vendido</span>' : ''}</b><span class="nv-preco">${DB.moeda(p.preco)}/mês</span>
        ${p.regra_resumo || p.descricao ? `<small>${esc(String(p.regra_resumo || p.descricao).slice(0, 170))}</small>` : ''}
        ${c && c.eco > 0 ? `<small class="verde">${c.txt}: ${DB.moeda(c.avulso)} avulso. Economiza ${DB.moeda(c.eco)} por mês.</small>` : ''}</div>`; }).join('')}</div>` : ''}
    <small>Para vender: Clube Gold > Vender plano.</small></div></div>`;
}
R.nvAdd = function(){ const v = document.getElementById('nExtraSel').value; if (!v) return; NV.extras.push(v); document.getElementById('nExtraSel').value = ''; nvResumo(); };
R.nvTirar = function(i){ NV.extras.splice(i, 1); nvResumo(); };
R.nvHoje = function(){ document.getElementById('nDia').value = iso(new Date()); };
window.abrirModalNovoAgendamento = async function(pre){
  pre = (pre && pre.dia) ? pre : null;
  NV = { extras: [], cls: [], planos: [], usos: {}, lista: [] };
  try { await carregarServicos(); NV.cls = await listaClientes(); } catch(e){ DB.toast(traduz(e), 'erro'); }
  try { NV.planos = await planosVenda(); } catch(e){ NV.planos = []; }
  try {
    const [c0, eid0] = await conexao();
    const cols = 'id,cliente_id,cortes_usados_mes,proximo_vencimento,cobranca,planos_cliente!plano_id(nome,cortes_mes),clientes!cliente_id(nome)';
    let { data: pu, error: ep } = await c0.from('planos_cliente_usos').select(cols + ',intervalo_dias,atendimentos_mes,regra_obs').eq('empresa_id', eid0).eq('status', 'ativo');
    if (ep) ({ data: pu } = await c0.from('planos_cliente_usos').select(cols).eq('empresa_id', eid0).eq('status', 'ativo'));   // banco ainda sem a v109
    const porUso = {};
    NV.lista = (pu || []).map(u => ({ id: u.id, cliente_id: u.cliente_id, titular: (u.clientes || {}).nome || 'Cliente', plano: (u.planos_cliente || {}).nome || 'Plano' })).sort((a, b) => a.titular.localeCompare(b.titular, 'pt-BR'));
    (pu || []).forEach(u => { NV.usos[u.cliente_id] = porUso[u.id] = { usoId: u.id, nome: (u.planos_cliente || {}).nome || 'Plano', limite: u.atendimentos_mes != null ? u.atendimentos_mes : (u.planos_cliente || {}).cortes_mes,
      usados: u.cortes_usados_mes || 0, venc: u.proximo_vencimento, cobranca: u.cobranca, intervalo: u.intervalo_dias || null, obs: u.regra_obs || '', titular: (u.clientes || {}).nome || '' }; });
    try {   // v109: quem usa o plano do titular
      const { data: ou, error: eu } = await c0.from('planos_cliente_usuarios').select('assinatura_id,cliente_id').eq('empresa_id', eid0).eq('ativo', true);
      if (!eu) (ou || []).forEach(x => { if (porUso[x.assinatura_id] && !NV.usos[x.cliente_id]) NV.usos[x.cliente_id] = Object.assign({}, porUso[x.assinatura_id], { doTitular: true }); });
    } catch(e2){}
  } catch(e){}
  R.clube = NV.usos;
  const agora = new Date(); agora.setMinutes(Math.ceil((agora.getMinutes() + 1) / 15) * 15, 0, 0);
  const dia0 = pre ? pre.dia : diaAgenda();
  const hora0 = pre ? pre.hora : (dia0 === iso(new Date()) ? hhmm(agora) : '09:00');
  const opServ = sel => SERVICOS.map(s => `<option value="${esc(s.id)}" ${String(s.id) === String(sel) ? 'selected' : ''}>${esc(s.nome)} · ${s.duracao_min} min · ${DB.moeda(s.preco)}</option>`).join('');
  janela('modal-novo-real', `${topo('modal-novo-real', '<i class="bi bi-calendar-plus" style="color:var(--accent)"></i> Novo agendamento')}
    <div class="campo"><label for="nCli">Cliente</label>
      <input id="nCli" list="nCliLista" autocomplete="off" placeholder="Digite o nome ou escolha da lista">
      <datalist id="nCliLista">${NV.cls.map(c => `<option value="${esc(c.nome)}">${c.whatsapp ? esc(foneBonito(c.whatsapp)) : ''}</option>`).join('')}</datalist></div>
    <div class="campo"><label for="nWa">WhatsApp do cliente <span class="text-muted">(opcional)</span></label>
      <input id="nWa" type="tel" inputmode="numeric" placeholder="(16) 99999-9999"></div>
    <div id="nPlanoInfo"></div>
    <div class="campo"><label for="nServ">Serviço principal</label><select id="nServ" onchange="AGENDA_REAL.nvAtualizar()">${opServ(pre && pre.servico)}</select></div>
    <div class="campo"><label for="nExtraSel">Serviços extras <span class="text-muted">(pigmentação, sobrancelha, barba…)</span></label>
      <div style="display:flex;gap:6px"><select id="nExtraSel" style="flex:1"><option value="">Escolha um extra…</option>${opServ('')}</select>
      <button type="button" class="btn-topo primario" onclick="AGENDA_REAL.nvAdd()"><i class="bi bi-plus-lg"></i> Adicionar</button></div>
      <div id="nExtrasLista" class="nv-chips"></div></div>
    <div class="campo"><label for="nProf">Profissional</label><select id="nProf">${opcoesProf(pre ? pre.prof : (obterBarbeiros().find(b => b.ativo !== false) || {}).id)}</select></div>
    <div class="campo-row">
      <div class="campo"><label for="nDia">Dia</label><div style="display:flex;gap:6px"><input id="nDia" type="date" value="${dia0}" style="flex:1"><button type="button" class="btn-topo" onclick="AGENDA_REAL.nvHoje()">Hoje</button></div></div>
      <div class="campo"><label for="nHora">Horário</label><input id="nHora" type="time" step="300" value="${hora0}"></div>
    </div>
    ${blocoHoras('n', {}, !!(pre && pre.encaixe), 'Opcional. Preencha num encaixe ou quando o atendimento já aconteceu. Se preencher o fim, o horário na agenda vai até ele.')}
    <div class="campo"><label for="nForma">Como vai pagar</label>
      <select id="nForma" onchange="AGENDA_REAL.nvAtualizar()">${FORMAS_AG.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
      <small class="text-muted">É só a previsão: o pagamento de verdade é registrado ao fechar o atendimento.</small></div>
    <div class="campo" id="nPlanoBox" style="display:none"><label for="nPlanoUso">Qual plano vai usar</label>
      <select id="nPlanoUso">${opcoesPlanoUso(NV.lista || [], '')}</select>
      <small class="text-muted">Ex.: o filho que corta no plano do pai. Ao fechar, conta no limite do titular.</small></div>
    <div class="campo" id="nTrocaBox" style="display:none"><label for="nTroca">Detalhe da troca <span class="text-muted">(fica na ficha do cliente)</span></label>
      <textarea id="nTroca" rows="2" maxlength="400" placeholder="Ex.: corte em troca de 2 posts no Instagram / conserto do ar-condicionado"></textarea></div>
    <div class="campo" id="nExtrasPagto" style="display:none"><label for="nFormaEx">Os extras ele paga em</label>
      <select id="nFormaEx">${FORMAS_AG.slice(0, 4).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <div class="campo"><label for="nObs">Observação <span class="text-muted">(opcional)</span></label><input id="nObs" maxlength="300"></div>
    <label class="campo" style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;border:1px dashed var(--border, #444);border-radius:10px;padding:10px">
      <input type="checkbox" id="nEncaixe" ${pre && pre.encaixe ? 'checked' : ''} style="width:auto;margin-top:3px">
      <span><i class="bi bi-lightning-charge"></i> <b>Encaixe</b>: pode ficar junto com outro cliente, depois do fechamento ou num dia que já passou<br><small class="text-muted">Use para pôr alguém entre os horários, atender mais tarde ou lançar um atendimento que já foi feito. Se ficar junto com outro cliente, não conta hora a mais para o barbeiro.</small></span></label>
    <div class="campo" style="border:1px dashed var(--border, #444);border-radius:10px;padding:10px">
      <label style="display:flex;gap:8px;align-items:center;cursor:pointer;margin:0"><input type="checkbox" id="nFixo" onchange="document.getElementById('nFixoOp').style.display=this.checked?'':'none'" style="width:auto">
        <span><i class="bi bi-arrow-repeat"></i> <b>Horário fixo</b>: repetir neste dia da semana e horário</span></label>
      <div id="nFixoOp" style="display:none;margin-top:8px"><select id="nFixoCada"><option value="1">Toda semana</option><option value="2">A cada 2 semanas</option><option value="3">A cada 3 semanas</option><option value="4">A cada 4 semanas</option></select>
        <small class="text-muted">A agenda já fica marcada para os próximos 2 meses e vai se renovando sozinha. Se o barbeiro já tiver alguém naquele horário, aquele dia fica de fora. <a href="#" onclick="event.preventDefault();AGENDA_REAL.fixos()">Ver todos os horários fixos</a></small></div></div>
    <div class="v14-total" id="nResumo"></div>
    <button class="btn-modal primario" id="nOk" onclick="AGENDA_REAL.salvarNovo()"><i class="bi bi-check-lg"></i> Salvar agendamento</button>`);
  if (pre && Array.isArray(pre.extras)) NV.extras = pre.extras.slice();
  const cli = document.getElementById('nCli');
  cli.addEventListener('change', nvCliente); cli.addEventListener('blur', nvCliente);
  document.getElementById('nWa').addEventListener('change', nvCliente);
  if (pre && pre.cliente) { cli.value = pre.cliente; nvCliente(); }
  nvResumo();
};
R.nvAtualizar = function(){ nvResumo(); const box = document.getElementById('nPlanoInfo'); if (box && /ofereça/.test(box.innerHTML)) nvCliente(); };
async function acharOuCriarCliente(nome, wa){
  const [c, eid] = await conexao(), cls = await listaClientes();
  const n = fone(wa);
  let achado = n ? cls.find(x => fone(x.whatsapp) === n) : (cls.find(x => x.nome.trim().toLowerCase() === nome.toLowerCase() && !x.whatsapp) || cls.find(x => x.nome.trim().toLowerCase() === nome.toLowerCase()));
  if (!achado && n) {
    const { data } = await c.from('clientes').select('id,nome,whatsapp').eq('empresa_id', eid).eq('whatsapp', n).maybeSingle();
    achado = data;
  }
  if (achado) return achado.id;
  const { data, error } = await c.from('clientes').insert({ empresa_id: eid, nome: nome.slice(0, 80), whatsapp: n || null, origem: 'balcao' }).select('id,nome,whatsapp').single();
  if (error) throw error;
  cls.push(data);
  return data.id;
}
R.salvarNovo = async function(){
  const nome = document.getElementById('nCli').value.trim();
  const s = servPor(document.getElementById('nServ').value);
  const dia = document.getElementById('nDia').value, hora = document.getElementById('nHora').value;
  const forma = document.getElementById('nForma').value, troca = (document.getElementById('nTroca') || {}).value || '';
  if (nome.length < 2) return DB.toast('Digite o nome do cliente.', 'aviso');
  if (!s || !s.id || String(s.id).length < 30) return DB.toast('Escolha um serviço cadastrado.', 'aviso');
  if (!dia || !hora) return DB.toast('Escolha dia e horário.', 'aviso');
  if (forma === 'troca' && troca.trim().length < 3) return DB.toast('Descreva a troca (o que o cliente vai dar em troca).', 'aviso');
  const ex = NV.extras.map(servPor).filter(Boolean);
  const btn = document.getElementById('nOk'); btn.disabled = true;
  try {
    const [c, eid] = await conexao();
    const cliente_id = await acharOuCriarCliente(nome, document.getElementById('nWa').value);
    const min = s.duracao_min || 60;   // v99: extra não aumenta o horário
    const preco = Number(s.preco) + ex.reduce((t, x) => t + Number(x.preco || 0), 0);
    const hs = lerHoras('n', dia); if (hs.erro) { btn.disabled = false; return DB.toast(hs.erro, 'aviso'); }
    const ini = new Date(`${dia}T${hora}:00`);
    if (hs.terminou && hs.terminou <= ini) { btn.disabled = false; return DB.toast('O fim do atendimento precisa ser depois do horário marcado.', 'aviso'); }
    const fim = hs.terminou || new Date(ini.getTime() + min * 60000);   // v108: com o fim preenchido, a agenda vai até ele
    const fixo = (document.getElementById('nFixo') || {}).checked, cada = Number((document.getElementById('nFixoCada') || {}).value || 1);
    const obs = [fixo ? 'Horário fixo' : '', document.getElementById('nObs').value.trim(),
      ex.length && ['plano', 'troca'].includes(forma) ? `Extras pagos em ${FORMAS[document.getElementById('nFormaEx').value] || document.getElementById('nFormaEx').value}` : ''].filter(Boolean).join(' · ');
    const linha = { empresa_id: eid, cliente_id, servico_id: s.id, servico_nome: [s.nome, ...ex.map(x => x.nome)].join(' + '),
      barbeiro_id: document.getElementById('nProf').value || null, inicio: ini.toISOString(), fim: fim.toISOString(),
      preco, origem: 'balcao', status: 'agendado', observacoes: obs || null, forma_pagamento: forma,
      extras: ex.map(x => ({ id: x.id, nome: x.nome, preco: Number(x.preco), min: x.duracao_min })) };
    if (forma === 'troca') linha.troca_detalhe = troca.trim();
    if (forma === 'plano' && (document.getElementById('nPlanoUso') || {}).value) linha.plano_cliente_id = document.getElementById('nPlanoUso').value;   // v109
    Object.assign(linha, colunasHoras(hs));   // v108: chegada, começo e fim
    const encaixe = !!(document.getElementById('nEncaixe') || {}).checked;
    if (encaixe) {
      // v106: avisa quem já está nesse horário com o mesmo profissional
      let junto = [];
      if (linha.barbeiro_id) {
        const { data: sob } = await c.from('agendamentos').select('inicio,clientes(nome)').eq('empresa_id', eid).eq('barbeiro_id', linha.barbeiro_id)
          .not('status', 'in', '(cancelado,faltou)').lt('inicio', linha.fim).gt('fim', linha.inicio);
        junto = sob || [];
      }
      if (junto.length && !confirm(`${nomeProf(linha.barbeiro_id)} já tem ${junto.map(j => ((j.clientes && j.clientes.nome) || 'cliente') + ' às ' + hhmm(new Date(j.inicio))).join(', ')}.\n\nEncaixar mesmo assim?`)) { btn.disabled = false; return; }
      linha.encaixe = true;
      if (junto.length) linha.horas_conta = 0;          // dentro de hora já contada: não conta hora a mais
      linha.observacoes = ['Encaixe', linha.observacoes].filter(Boolean).join(' · ');
    }
    let { data: nov, error } = await c.from('agendamentos').insert(linha).select('id').single();
    if (error && /encaixe/i.test(error.message || '')) { delete linha.encaixe; ({ data: nov, error } = await c.from('agendamentos').insert(linha).select('id').single()); }   // banco ainda sem a v106
    if (error && /extras|troca_detalhe|forma_pagamento/i.test(error.message || '')) {     // banco ainda sem a v69: grava o básico
      delete linha.extras; delete linha.troca_detalhe; if (forma === 'troca') { linha.forma_pagamento = null; linha.observacoes = ('Troca: ' + troca.trim() + (obs ? ' · ' + obs : '')); }
      ({ data: nov, error } = await c.from('agendamentos').insert(linha).select('id').single());
    }
    if (error) throw error;
    if (fixo) {
      const { data: fx, error: ef } = await c.rpc('fixo_criar', { p_cliente: cliente_id, p_barbeiro: linha.barbeiro_id, p_servico: s.id, p_servico_nome: linha.servico_nome,
        p_inicio: linha.inicio, p_duracao: min, p_preco: preco, p_a_cada: cada, p_obs: document.getElementById('nObs').value.trim() || null });
      if (ef || (fx && fx.erro)) DB.toast('Agendamento salvo, mas o horário fixo não: ' + (fx && fx.erro || traduz(ef)), 'aviso', 7000);
      else { fecharModal('modal-novo-real'); DB.toast(`Horário fixo criado · ${(fx && fx.criados || 0) + 1} horário(s) já na agenda`, 'sucesso', 5000); navegar('agenda'); return; }
    }
    fecharModal('modal-novo-real');
    if (encaixe && nov && nov.id && fim <= new Date()) {
      // v106: atendimento que já aconteceu: abre direto o Fechar atendimento (financeiro, comissão, pontos, plano)
      DB.toast('Atendimento lançado. Agora feche a comanda.', 'sucesso');
      navegar('agenda'); if (window.agendaIrDia) window.agendaIrDia(dia);
      try { await R.carregar(ini, ini); if (R.porId[nov.id]) R.concluir(nov.id); } catch(e){}
      return;
    }
    DB.toast('Agendamento salvo', 'sucesso');
    navegar('agenda');
  } catch(e){ DB.toast(traduz(e), 'erro', 6000); btn.disabled = false; }
};
/* ───── v84 · horários fixos ───── */
const DIAS_SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
R.fixos = async function(){
  let L = [];
  try { const { data, error } = await (await Equipe.sb()).rpc('fixos_listar'); if (error) throw error; L = data || []; }
  catch(e){ return DB.toast(/fixos_listar/.test(String(e.message)) ? 'Falta atualizar o banco (horários fixos).' : traduz(e), 'erro'); }
  janela('modal-fixos', `${topo('modal-fixos', '<i class="bi bi-arrow-repeat" style="color:var(--accent)"></i> Horários fixos')}
    <p class="text-sm text-muted" style="margin-bottom:10px">Clientes que vêm sempre no mesmo dia e horário. A agenda fica preenchida para os próximos 2 meses e se renova sozinha todo dia. Para criar um novo, faça um <b>Novo agendamento</b> e marque <b>Horário fixo</b>.</p>
    ${L.length ? L.map(f => `<div class="v14-linha" style="align-items:flex-start"><div><strong>${esc(f.cliente)}</strong>
        <span>${DIAS_SEM[f.dia]} · ${esc(f.hora)}${f.a_cada > 1 ? ` · a cada ${f.a_cada} semanas` : ' · toda semana'} · ${esc(f.barbeiro || 'sem barbeiro')}</span>
        <span>${esc(f.servico)} · ${DB.moeda(f.preco)}${f.obs ? ' · ' + esc(f.obs) : ''}</span>
        <span>${f.proximo ? 'próximo: ' + new Date(f.proximo).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + hhmm(new Date(f.proximo)) : 'sem próximo horário marcado'}</span></div>
        <button class="btn-topo" onclick="AGENDA_REAL.fixoEncerrar('${esc(f.id)}', this)"><i class="bi bi-x-circle"></i> Encerrar</button></div>`).join('')
      : '<p class="text-sm text-muted">Nenhum horário fixo ainda.</p>'}`);
};
R.fixoEncerrar = async function(id, btn){
  if (!confirm('Encerrar este horário fixo? Os próximos horários dele que ainda estão marcados na agenda serão cancelados.')) return;
  btn.disabled = true;
  try {
    const { data, error } = await (await Equipe.sb()).rpc('fixo_encerrar', { p_id: id, p_cancelar_futuros: true });
    if (error || (data && data.erro)) throw (error || new Error(data.erro));
    DB.toast(`Horário fixo encerrado · ${data.cancelados || 0} horário(s) tirado(s) da agenda`, 'sucesso');
    R.fixos(); recarregar();
  } catch(e){ DB.toast(traduz(e), 'erro'); btn.disabled = false; }
};
})();
