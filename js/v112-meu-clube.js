/* ═══════════════════════════════════════════════
   v112-meu-clube.js · MEU CLUBE no painel
   Categorias (Normal, Gold, Platinum, Diamond), pontos automáticos pelo
   caixa, dois catálogos (avulso e assinantes), presente anual, campanhas,
   validade dos pontos, avisos e custo dos prêmios.
   Substitui a tela "Clube de pontos" (TELAS.fidelidade).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, dataBR, pct, kpi, vazio, janela, fechar } = V15;
const REAL = !CONFIG.MODO_DEMO;
const CATS = ['normal', 'gold', 'platinum', 'diamond'];
const CAT_NOME = { normal: 'Normal', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond' };
const CART_NOME = { avulso: 'avulso', assinante: 'assinante' };
const TIPO_NOME = { ganho: 'Ganhou', atendimento: 'Atendimento', resgate: 'Troca', estorno: 'Estorno', vencimento: 'Venceu',
  devolucao: 'Devolvido', ajuste: 'Ajuste', bonus_cadastro: 'Bônus', aniversario: 'Aniversário' };
const CATEG_FIN = ['Plano mensal', 'Atendimento', 'Atendimento (app)', 'Sinal', 'Produto', 'Produtos', 'Pacotes', 'Loja'];
const n0 = v => Number(v || 0).toLocaleString('pt-BR');
const mesAtual = () => V15.mesAtual();
const numero = v => { const t = String(v ?? '').trim(); return t.includes(',') ? V15.numBR(t) : Number(t); };
let D = null, M = null;

/* ───────── dados: banco de verdade ou demonstração ───────── */
async function rpc(fn, args){
  if (!REAL) return DEMO.rpc(fn, args || {});
  return V15.rpc(fn, args);
}
async function acao(fn, args, btn, ok){
  if (btn) btn.disabled = true;
  try {
    const r = await rpc(fn, args);
    if (r && r.erro) { DB.toast(r.erro, 'aviso', 5500); if (btn) btn.disabled = false; return null; }
    if (ok) DB.toast(ok, 'sucesso');
    return r || {};
  } catch (e) { DB.toast(erroMC(e), 'erro', 6000); if (btn) btn.disabled = false; return null; }
}
function erroMC(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if (/Could not find the function|does not exist|schema cache/i.test(m)) return 'Falta rodar o SQL da versão 112 (Meu Clube) no Supabase.';
  return V15.erro(e);
}
function telaMC(carregar, desenhar){
  return (async () => {
    let d;
    try { d = await carregar(); }
    catch (e) { return `<div class="section-box v15-demo"><i class="bi bi-exclamation-triangle"></i> Não foi possível abrir o <b>Meu Clube</b>.<br><small>${esc(erroMC(e))}</small></div>`; }
    try { return desenhar(d); }
    catch (e) { console.error(e); return `<div class="section-box">Erro ao montar a tela: ${esc(e.message)}</div>`; }
  })();
}

/* ───────── visual ───────── */
const corTexto = hex => { const h = String(hex || '#111').replace('#', ''); const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(f.substr(i, 2), 16) || 0); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#141414' : '#fff'; };
const catDe = codigo => (D && D.categorias || []).find(c => c.codigo === codigo) || { codigo, nome: 'Clube ' + (CAT_NOME[codigo] || codigo), cor: '#333' };
function selo(codigo){
  const c = catDe(codigo);
  return `<span class="mc-selo" style="background:${esc(c.cor)};color:${corTexto(c.cor)};border-color:${esc(c.cor2 || c.cor)}">${codigo === 'diamond' ? '<i class="bi bi-gem"></i> ' : ''}${esc(CAT_NOME[codigo] || codigo)}</span>`;
}
function cartao(c, nome, pontos, sub){
  const fg = corTexto(c.cor);
  return `<div class="mc-cartao mc-${esc(c.codigo)}" style="background:linear-gradient(135deg,${esc(c.cor)} 0%,${esc(c.cor2 || c.cor)} 100%);color:${fg}">
    <div class="mc-cartao-topo"><span>Meu Clube</span>${c.codigo === 'diamond' ? '<i class="bi bi-gem"></i>' : c.codigo === 'platinum' ? '<i class="bi bi-award"></i>' : c.codigo === 'gold' ? '<i class="bi bi-star-fill"></i>' : '<i class="bi bi-scissors"></i>'}</div>
    <div class="mc-cartao-cat">${esc(c.nome)}</div>
    ${nome ? `<div class="mc-cartao-nome">${esc(nome)}</div>` : ''}
    <div class="mc-cartao-pts">${pontos != null ? `<b>${n0(pontos)}</b> pontos` : ''}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}
const campo = (id, rot, val, extra = '') => `<div class="campo"><label for="${id}">${rot}</label><input id="${id}" value="${esc(val ?? '')}" ${extra}></div>`;
const vInput = id => (document.getElementById(id) || {}).value || '';
const marcado = id => !!(document.getElementById(id) || {}).checked;

/* ───────── tela ───────── */
const ABAS = [['resumo', 'Resumo'], ['membros', 'Membros'], ['premios', 'Prêmios'], ['categorias', 'Categorias'], ['campanhas', 'Campanhas'], ['custos', 'Custo dos prêmios'], ['regras', 'Regras']];

TELAS.fidelidade = (p = {}) => {
  const aba = ABAS.some(a => a[0] === p.aba) ? p.aba : 'resumo';
  const mes = p.mes || mesAtual();
  return telaMC(async () => {
    const [d, extra] = await Promise.all([rpc('mc_painel'),
      aba === 'membros' ? rpc('mc_membros', { p_busca: p.busca || null, p_categoria: p.cat || null })
      : (aba === 'custos' || aba === 'resumo') ? rpc('mc_custos', { p_mes: mes + '-01' }) : null]);
    return { d, extra };
  }, ({ d, extra }) => {
    D = d;
    const pend = (d.resgates_pendentes || []).length, pres = (d.presentes || []).length;
    const topo = `<div class="section-header"><h2><i class="bi bi-gem"></i> Meu Clube</h2></div>
      ${d.ativo ? '' : `<div class="section-box mc-aviso"><i class="bi bi-pause-circle"></i> <b>O Meu Clube ainda está desligado.</b> Os clientes continuam no clube de pontos antigo.
        Monte as categorias e os prêmios e, no dia do lançamento, ligue em <a href="#" onclick="event.preventDefault();navegar('fidelidade',{aba:'regras'})">Regras</a>.</div>`}
      ${V15.abas('fidelidade', aba, ABAS.map(([k, t]) => [k, t, k === 'resumo' && (pend + pres) ? pend + pres : '']))}`;
    const corpo = { resumo: () => abaResumo(d, extra), membros: () => abaMembros(d, extra, p), premios: () => abaPremios(d),
      categorias: () => abaCategorias(d), campanhas: () => abaCampanhas(d), custos: () => abaCustos(d, extra, mes), regras: () => abaRegras(d) }[aba]();
    return topo + corpo;
  });
};

function abaResumo(d, c){
  const k = d.kpis || {}, at = (c && c.atual) || {}, meta = num(c && c.meta_pct);
  const pctMes = at.pct == null ? null : num(at.pct);
  return `<div class="v14-kpis">
    ${kpi('Pontos ganhos no mês', n0(k.pontos_mes), 'pelo caixa e pela loja', 'destaque')}
    ${kpi('Trocas no mês', n0(k.trocas_mes), `${n0(k.pendentes)} esperando entrega`)}
    ${kpi('Presentes anuais', n0(k.presentes), 'para entregar')}
    ${kpi('Custo dos prêmios', pctMes == null ? '—' : pct(pctMes), `meta: até ${pct(meta)} da receita`, pctMes != null && pctMes > meta ? 'alerta' : '')}
  </div>
  <div class="v14-duas">
    <div class="section-box"><div class="box-tit"><i class="bi bi-upc-scan"></i> Dar baixa em prêmio</div>
      <p class="text-sm text-muted" style="margin-bottom:8px">O cliente mostra o código que aparece no app dele.</p>
      <div class="campo"><input id="mcCod" placeholder="Ex.: LX2TZP" maxlength="8" style="text-transform:uppercase;letter-spacing:.15em;font-weight:800" aria-label="Código do prêmio"></div>
      <button class="btn-modal primario" id="mcCodOk" onclick="MEUCLUBE.baixa()">Confirmar prêmio entregue</button>
      ${(d.resgates_pendentes || []).length ? `<div class="sep"></div>${d.resgates_pendentes.map(r => `<div class="v14-linha"><div><strong>${esc(r.cliente)}</strong><span>${esc(r.nome)} · código ${esc(r.codigo)} · ${dataBR(r.quando)}</span></div>
        <button class="v14-btn" onclick="MEUCLUBE.baixa('${esc(r.codigo)}',this)">Entregar</button>
        <button class="v14-btn" onclick="MEUCLUBE.cancelarTroca('${r.id}',this)" title="Devolve os pontos">Cancelar</button></div>`).join('')}` : ''}</div>
    <div class="section-box"><div class="box-tit"><i class="bi bi-gift"></i> Presentes anuais para entregar</div>
      ${(d.presentes || []).length ? d.presentes.map(p => `<div class="v14-linha"><div><strong>${esc(p.cliente)}</strong><span>${esc(p.presente || 'Presente')} · ${esc(CAT_NOME[p.categoria] || '')} · desde ${dataBR(p.desde)}</span></div>
        <button class="v14-btn" onclick="MEUCLUBE.entregarPresente('${p.id}',this)">Entregue</button></div>`).join('')
        : vazio('Nenhum presente esperando. Quem completa 12 mensalidades seguidas aparece aqui.')}</div>
  </div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-layers"></i> Categorias</div>
    <div class="mc-cats">${(d.categorias || []).map(ct => `<div>${cartao(ct, null, null, `${String(ct.multiplicador).replace('.', ',')} ponto por real${ct.presente_nome ? ' · presente: ' + esc(ct.presente_nome) : ''}`)}</div>`).join('')}</div>
    <p class="text-sm text-muted" style="margin-top:8px">Clientes sem assinatura ficam no Normal. Assinantes ficam no Gold, Platinum ou Diamond conforme o plano, a mensalidade ou a escolha manual (aba Membros).</p></div>`;
}

function abaMembros(d, lista, p){
  lista = lista || [];
  const cont = CATS.reduce((o, k) => (o[k] = lista.filter(x => x.categoria === k).length, o), {});
  return `<div class="section-box">
    <div class="mc-busca"><input id="mcBusca" placeholder="Buscar por nome ou WhatsApp" value="${esc(p.busca || '')}" aria-label="Buscar cliente"
       onkeydown="if(event.key==='Enter')MEUCLUBE.buscar()"><button class="btn-topo primario" onclick="MEUCLUBE.buscar()"><i class="bi bi-search"></i> Buscar</button></div>
    <div class="v15-filtros" style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">
      <button class="${!p.cat ? 'ativo' : ''}" onclick="navegar('fidelidade',{aba:'membros',busca:${JSON.stringify(p.busca || '').replace(/"/g, '&quot;')}})">Todos</button>
      ${CATS.map(k => `<button class="${p.cat === k ? 'ativo' : ''}" onclick="navegar('fidelidade',{aba:'membros',cat:'${k}'})">${CAT_NOME[k]}${!p.cat ? ` <em>${cont[k]}</em>` : ''}</button>`).join('')}</div>
    ${lista.length ? lista.map(m => `<div class="v14-linha"><div>${selo(m.categoria)} <strong>${esc(m.nome)}</strong>
        <span>${m.plano ? `${esc(m.plano)} · ${moeda(m.mensal)}/mês${m.adimplente ? '' : ' · <b class="vermelho">pagamento pendente</b>'}` : 'Sem assinatura'}${m.manual ? ' · categoria escolhida à mão' : ''}</span></div>
        <div class="mc-saldos">${num(m.assinante) ? `<b>${n0(m.assinante)}</b><small>assinante</small>` : ''}${num(m.avulso) || !num(m.assinante) ? `<b>${n0(m.avulso)}</b><small>avulso</small>` : ''}</div>
        <button class="v14-btn" onclick="MEUCLUBE.cliente('${m.id}')">Ver</button></div>`).join('')
      : vazio(p.busca ? 'Nenhum cliente encontrado.' : 'Ninguém no clube ainda.')}
    <p class="text-sm text-muted" style="margin-top:8px">Aparecem os assinantes e quem já tem pontos. Para achar outro cliente, use a busca.</p></div>`;
}

function abaPremios(d){
  const sem = (d.premios || []).filter(r => r.ativo && !num(r.custo)).length;
  const bloco = (cat, tit, txt) => {
    const l = (d.premios || []).filter(r => (r.catalogo || 'avulso') === cat);
    return `<div class="section-box"><div class="box-tit"><i class="bi ${cat === 'assinante' ? 'bi-star' : 'bi-scissors'}"></i> ${tit}
        <a href="#" class="v14-link" onclick="event.preventDefault();MEUCLUBE.premio(null,'${cat}')">+ novo prêmio</a></div>
      <p class="text-sm text-muted" style="margin-bottom:6px">${txt}</p>
      ${l.length ? l.map(r => `<div class="v14-linha" style="${r.ativo === false ? 'opacity:.55' : ''}"><div><strong>${esc(r.nome)}</strong>
          <span>${r.descricao ? esc(r.descricao) + ' · ' : ''}${r.estoque == null ? 'sem limite' : `estoque: ${r.estoque}`} · custo ${num(r.custo) ? moeda(r.custo) : '<b class="vermelho">sem custo</b>'} · ${n0(r.trocas)} troca(s)${r.ativo === false ? ' · desligado' : ''}</span></div>
        <b style="color:var(--accent)">${n0(r.pontos)} pts</b><button class="v14-btn" onclick="MEUCLUBE.premio('${r.id}')">Editar</button></div>`).join('') : vazio('Nenhum prêmio neste catálogo.')}</div>`;
  };
  return `${sem ? `<div class="section-box mc-aviso"><i class="bi bi-calculator"></i> ${sem} prêmio(s) sem custo. Preencha quanto cada prêmio custa para a barbearia, para o relatório de custo ficar certo.</div>` : ''}
    <div class="v14-duas">${bloco('avulso', 'Catálogo do Clube Normal', 'Trocado com os pontos de cliente avulso.')}
    ${bloco('assinante', 'Catálogo exclusivo de assinantes', 'Só para Gold, Platinum e Diamond com a assinatura em dia. Usa os pontos de assinante.')}</div>`;
}

function abaCategorias(d){
  const planos = d.planos || [], conv = planos.filter(x => x.ativo);
  return `<div class="mc-cats">${(d.categorias || []).map(c => `<div class="section-box">
      ${cartao(c, null, null, '')}
      <div class="v14-linha"><div><span>Pontos por real</span></div><b>${String(c.multiplicador).replace('.', ',')}${num(c.multiplicador) > 1 ? ` (+${Math.round((num(c.multiplicador) - 1) * 100)}%)` : ''}</b></div>
      ${c.codigo === 'platinum' || c.codigo === 'diamond' ? `<div class="v14-linha"><div><span>Entra automático com mensalidade a partir de</span></div><b>${c.mensal_min ? moeda(c.mensal_min) : 'só pelo plano ou à mão'}</b></div>` : ''}
      ${c.codigo !== 'normal' ? `<div class="v14-linha"><div><span>Presente anual</span></div><b>${c.presente_nome ? `${esc(c.presente_nome)} · ${c.presente_meses} meses` : 'não tem'}</b></div>` : ''}
      <p class="text-sm text-muted" style="margin:6px 0">${(c.beneficios || []).map(esc).join(' · ')}</p>
      <button class="v14-btn" onclick="MEUCLUBE.categoria('${c.codigo}')"><i class="bi bi-pencil"></i> Editar</button></div>`).join('')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-card-checklist"></i> Categoria de cada plano</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">"Automática" segue a mensalidade (Diamond a partir do valor mínimo; senão, Gold).
      O plano equivalente serve para a proteção contra reajuste do Platinum: o assinante fica protegido enquanto o plano equivalente custar menos que a mensalidade dele.</p>
    ${planos.map(pl => `<div class="v14-linha mc-plano"><div><strong>${esc(pl.nome)}</strong><span>${moeda(pl.preco)} · ${n0(pl.assinantes)} assinante(s)${pl.ativo ? '' : ' · plano personalizado'}</span></div>
      <select aria-label="Categoria do plano" onchange="MEUCLUBE.plano('${pl.id}',this)" data-campo="cat">
        <option value="">Automática</option>${CATS.map(k => `<option value="${k}" ${pl.clube_categoria === k ? 'selected' : ''}>${CAT_NOME[k]}</option>`).join('')}</select>
      <select aria-label="Plano equivalente" onchange="MEUCLUBE.plano('${pl.id}',this)" data-campo="eq">
        <option value="">Sem equivalente</option>${conv.filter(x => x.id !== pl.id).map(x => `<option value="${x.id}" ${pl.clube_equivalente_id === x.id ? 'selected' : ''}>${esc(x.nome)} (${moeda(x.preco)})</option>`).join('')}</select></div>`).join('') || vazio('Nenhum plano.')}</div>`;
}

function abaCampanhas(d){
  const hoje = V15.hojeISO();
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-megaphone"></i> Campanhas de pontos
      <a href="#" class="v14-link" onclick="event.preventDefault();MEUCLUBE.campanha()">+ nova campanha</a></div>
    <p class="text-sm text-muted" style="margin-bottom:8px">Ex.: pontos em dobro em dezembro. Vale para o que for pago dentro das datas.</p>
    ${(d.campanhas || []).length ? d.campanhas.map(c => { const vale = c.ativo && c.inicio <= hoje && c.fim >= hoje;
      return `<div class="v14-linha" style="${c.ativo ? '' : 'opacity:.55'}"><div><strong>${esc(c.nome)}</strong>
        <span>${dataBR(c.inicio)} a ${dataBR(c.fim)} · pontos x${String(c.fator).replace('.', ',')} · ${(c.categorias || []).length ? c.categorias.map(k => CAT_NOME[k]).join(', ') : 'todas as categorias'}${vale ? ' · <b style="color:var(--accent)">valendo agora</b>' : ''}${c.ativo ? '' : ' · desligada'}</span></div>
        <button class="v14-btn" onclick="MEUCLUBE.campanha('${c.id}')">Editar</button></div>`; }).join('') : vazio('Nenhuma campanha.')}</div>`;
}

function abaCustos(d, c, mes){
  c = c || { serie: [], atual: {}, comprometido: {}, sem_custo: [], por_premio: [] };
  const a = c.atual || {}, meta = num(c.meta_pct), p = a.pct == null ? null : num(a.pct);
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const max = Math.max(meta * 1.5, ...c.serie.map(s => num(s.pct)), 1);
  return `${V15.seletorMes('fidelidade', mes, "{aba:'custos'}")}
  <div class="v14-kpis">
    ${kpi('Receita que gera pontos', moeda(a.receita), 'mensalidades, serviços e produtos pagos')}
    ${kpi('Custo dos prêmios trocados', moeda(a.premios), `${n0(a.trocas)} troca(s) entregues`)}
    ${kpi('Custo dos presentes anuais', moeda(a.presentes), 'presentes entregues')}
    ${kpi('Custo sobre a receita', p == null ? '—' : pct(p), `meta: até ${pct(meta)}`, p != null && p > meta ? 'alerta' : 'destaque')}
  </div>
  ${p != null && p > meta ? `<div class="section-box mc-aviso"><i class="bi bi-exclamation-triangle"></i> O custo passou da meta neste mês. Vale rever os pontos dos prêmios mais trocados ou pausar campanhas.</div>` : ''}
  <div class="v14-duas">
    <div class="section-box"><div class="box-tit"><i class="bi bi-graph-up"></i> Últimos 6 meses</div>
      <div class="mc-graf">${c.serie.map(s => { const v = s.pct == null ? 0 : num(s.pct); const [, mm] = s.mes.split('-').map(Number);
        return `<div class="mc-graf-col${v > meta ? ' acima' : ''}" title="${s.mes}: ${pct(s.pct)} · ${moeda(s.custo)}"><span>${s.pct == null ? '—' : pct(v)}</span>
          <div class="mc-graf-b"><i style="height:${Math.max(v / max * 100, v > 0 ? 3 : 0)}%"></i><u style="bottom:${meta / max * 100}%"></u></div><small>${MES[mm - 1]}</small></div>`; }).join('')}</div>
      <p class="text-sm text-muted" style="margin-top:6px">A linha tracejada é a meta de ${pct(meta)}. Barra vermelha: mês acima da meta.</div></div>
    <div class="section-box"><div class="box-tit"><i class="bi bi-list-ol"></i> Prêmios entregues no mês</div>
      ${(c.por_premio || []).length ? c.por_premio.map(x => `<div class="v14-linha"><div><strong>${esc(x.nome)}</strong><span>${n0(x.trocas)} troca(s)</span></div><b>${moeda(x.custo)}</b></div>`).join('') : vazio('Nenhum prêmio entregue neste mês.')}
      <div class="sep"></div>
      <div class="v14-linha"><div><span>Já comprometido: trocas esperando entrega</span></div><b>${moeda((c.comprometido || {}).trocas_pendentes)}</b></div>
      <div class="v14-linha"><div><span>Já comprometido: presentes a entregar</span></div><b>${moeda((c.comprometido || {}).presentes_a_entregar)}</b></div>
      ${(c.sem_custo || []).length ? `<p class="text-sm" style="margin-top:8px;color:var(--vermelho)"><i class="bi bi-exclamation-circle"></i> Sem custo cadastrado: ${c.sem_custo.map(esc).join(', ')}. Preencha em Prêmios.</p>` : ''}</div>
  </div>`;
}

function abaRegras(d){
  const g = d.config || {}, cats = g.categorias_fin || CATEG_FIN, todas = [...new Set([...CATEG_FIN, ...cats])];
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-power"></i> Ligar o Meu Clube</div>
    ${d.ativo ? `<p class="text-sm" style="margin-bottom:8px"><b style="color:var(--accent)">Ligado desde ${dataBR(g.inicio)}.</b> Os pontos vêm sozinhos do caixa e da loja.</p>
      <button class="btn-topo" onclick="MEUCLUBE.ligar(false,this)"><i class="bi bi-pause"></i> Desligar e voltar ao clube antigo</button>`
    : `<p class="text-sm" style="margin-bottom:8px">Ao ligar, os pontos passam a vir do caixa (mensalidades, serviços, produtos e loja) com o multiplicador de cada categoria.
       Os pontos que os clientes já têm continuam valendo e passam a ter validade a partir de hoje.</p>
      ${campo('mcInicio', 'Começa a valer em', g.inicio || V15.hojeISO(), 'type="date"')}
      <button class="btn-modal primario" onclick="MEUCLUBE.ligar(true,this)"><i class="bi bi-play-fill"></i> Ligar o Meu Clube</button>`}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Regras</div>
    <div class="mc-grade">
      ${campo('mcVal', 'Validade dos pontos (meses)', g.validade_meses, 'type="number" min="1" max="120"')}
      ${campo('mcMeta', 'Meta de custo dos prêmios (% da receita)', String(g.meta_custo_pct ?? 5).replace('.', ','), 'inputmode="decimal"')}
      ${campo('mcPres', 'Presente anual: contar mensalidades desde', g.presente_desde || g.inicio || '', 'type="date"')}
    </div>
    <p class="text-sm" style="margin:10px 0 4px"><b>O que gera pontos</b> (lançamentos pagos do caixa nestas categorias)</p>
    <div class="mc-checks">${todas.map((t, i) => `<label><input type="checkbox" id="mcCf${i}" data-cat="${esc(t)}" ${cats.includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
    <p class="text-sm text-muted">Nunca geram pontos: atendimentos incluídos na assinatura, cortesias, trocas e permutas, e o que veio do sistema antigo.</p>
    <div class="sep"></div>
    <p class="text-sm" style="margin-bottom:4px"><b>Avisos para o cliente</b> (notificação do app)</p>
    <label class="mc-check"><input type="checkbox" id="mcAv" ${g.avisos_ativos !== false ? 'checked' : ''}> Mandar avisos: perto do prêmio, já pode trocar, pontos perto de vencer e presente anual</label>
    <div class="mc-grade">
      ${campo('mcPerto', 'Avisar "falta pouco" quando chegar em (% do prêmio)', g.aviso_perto_pct, 'type="number" min="10" max="99"')}
      ${campo('mcVence', 'Avisar pontos vencendo com quantos dias antes', g.aviso_vencer_dias, 'type="number" min="1" max="180"')}
    </div>
    <p class="text-sm text-muted">Os avisos chegam como notificação para quem ativou os avisos no app. O envio pelo WhatsApp entra quando a integração do WhatsApp estiver ligada.</p>
    <div class="sep"></div>
    <div class="campo"><label for="mcReg">Regulamento (aparece no app do cliente)</label><textarea id="mcReg" rows="9">${esc(g.regulamento || '')}</textarea></div>
    <button class="btn-modal primario" id="mcRegOk" onclick="MEUCLUBE.salvarRegras()"><i class="bi bi-check2"></i> Salvar regras</button></div>`;
}

/* ───────── ações ───────── */
window.MEUCLUBE = {
  buscar(){ navegar('fidelidade', { aba: 'membros', busca: vInput('mcBusca').trim() }); },
  async baixa(cod, btn){
    const c = String(cod || vInput('mcCod')).trim().toUpperCase();
    if (c.length < 6) return DB.toast('Digite o código de 6 letras.', 'aviso');
    const r = await acao('usar_resgate', { p_codigo: c }, btn || document.getElementById('mcCodOk'));
    if (r) { DB.toast(`Prêmio entregue: ${r.nome}`, 'sucesso'); navegar('fidelidade'); }
  },
  async cancelarTroca(id, btn){
    if (!confirm('Cancelar esta troca? Os pontos voltam para o cliente.')) return;
    if (await acao('mc_resgate_cancelar', { p_resgate: id }, btn, 'Troca cancelada. Os pontos voltaram.')) navegar('fidelidade');
  },
  async entregarPresente(id, btn){
    if (await acao('mc_presente_entregar', { p_id: id }, btn, 'Presente marcado como entregue.')) navegar('fidelidade');
  },
  async ligar(on, btn){
    if (!on && !confirm('Desligar o Meu Clube? Os pontos deixam de vir do caixa e o app volta a mostrar o clube antigo.')) return;
    const r = await acao('mc_config_salvar', { p: on ? { ativo: true, inicio: vInput('mcInicio') || V15.hojeISO() } : { ativo: false } }, btn,
      on ? 'Meu Clube ligado.' : 'Meu Clube desligado.');
    if (r) navegar('fidelidade', { aba: 'regras' });
  },
  async salvarRegras(){
    const cats = [...document.querySelectorAll('[data-cat]')].filter(x => x.checked).map(x => x.dataset.cat);
    if (!cats.length) return DB.toast('Marque pelo menos uma categoria do caixa que gera pontos.', 'aviso');
    const r = await acao('mc_config_salvar', { p: {
      validade_meses: vInput('mcVal'), meta_custo_pct: numero(vInput('mcMeta')) || 5, presente_desde: vInput('mcPres'),
      avisos_ativos: marcado('mcAv'), aviso_perto_pct: vInput('mcPerto'), aviso_vencer_dias: vInput('mcVence'),
      categorias_fin: cats, regulamento: vInput('mcReg') } }, document.getElementById('mcRegOk'), 'Regras salvas.');
    if (r) navegar('fidelidade', { aba: 'regras' });
  },
  premio(id, cat){
    const r = id ? (D.premios || []).find(x => x.id === id) : { nome: '', descricao: '', pontos: '', ativo: true, catalogo: cat || 'avulso', estoque: null, custo: '', ordem: 0 };
    if (!r) return;
    janela(`<i class="bi bi-stars"></i> ${id ? 'Editar prêmio' : 'Novo prêmio'}`, `
      ${campo('pmNome', 'Prêmio', r.nome, 'maxlength="60" placeholder="Ex.: Pomada 70 g"')}
      ${campo('pmDesc', 'Descrição <span class="text-muted">(opcional)</span>', r.descricao, 'maxlength="120"')}
      <div class="mc-grade">
        ${campo('pmPts', 'Pontos para trocar', r.pontos, 'type="number" min="1" step="1"')}
        <div class="campo"><label for="pmCat">Catálogo</label><select id="pmCat">
          <option value="avulso" ${r.catalogo !== 'assinante' ? 'selected' : ''}>Clube Normal (avulso)</option>
          <option value="assinante" ${r.catalogo === 'assinante' ? 'selected' : ''}>Exclusivo de assinantes</option></select></div>
        ${campo('pmCusto', 'Custo para a barbearia (R$)', r.custo === '' ? '' : String(num(r.custo)).replace('.', ','), 'inputmode="decimal" placeholder="Ex.: 25,00"')}
        ${campo('pmEst', 'Estoque <span class="text-muted">(vazio = sem limite)</span>', r.estoque ?? '', 'type="number" min="0" step="1"')}
        ${campo('pmOrd', 'Ordem no catálogo', r.ordem || 0, 'type="number" step="1"')}
      </div>
      <label class="mc-check"><input type="checkbox" id="pmAtivo" ${r.ativo !== false ? 'checked' : ''}> Aparece para o cliente</label>
      <button class="btn-modal primario" id="pmOk" onclick="MEUCLUBE.salvarPremio(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarPremio(id){
    const nome = vInput('pmNome').trim(), pts = parseInt(vInput('pmPts'));
    if (!nome) return DB.toast('Dê um nome ao prêmio.', 'aviso');
    if (!(pts > 0)) return DB.toast('Digite quantos pontos o prêmio custa.', 'aviso');
    const custo = vInput('pmCusto').trim();
    const r = await acao('mc_recompensa_salvar', { p: { id: id || '', nome, descricao: vInput('pmDesc').trim(), pontos: pts, catalogo: vInput('pmCat'),
      custo: custo ? numero(custo) : 0, estoque: vInput('pmEst').trim(), ordem: vInput('pmOrd') || 0, ativo: marcado('pmAtivo') } },
      document.getElementById('pmOk'), 'Prêmio salvo.');
    if (r) { fechar(); navegar('fidelidade', { aba: 'premios' }); }
  },
  categoria(codigo){
    const c = (D.categorias || []).find(x => x.codigo === codigo); if (!c) return;
    janela(`<i class="bi bi-layers"></i> ${esc(c.nome)}`, `
      ${campo('ctNome', 'Nome', c.nome, 'maxlength="40"')}
      <div class="mc-grade">
        <div class="campo"><label for="ctCor">Cor principal</label><input id="ctCor" type="color" value="${esc(c.cor || '#111111')}"></div>
        <div class="campo"><label for="ctCor2">Cor do brilho</label><input id="ctCor2" type="color" value="${esc(c.cor2 || c.cor || '#333333')}"></div>
        ${campo('ctMult', 'Pontos por real', String(c.multiplicador).replace('.', ','), 'inputmode="decimal"')}
        ${codigo === 'platinum' || codigo === 'diamond' ? campo('ctMin', 'Entra automático com mensalidade a partir de (R$, vazio = não)', c.mensal_min == null ? '' : String(c.mensal_min).replace('.', ','), 'inputmode="decimal"') : ''}
      </div>
      ${codigo !== 'normal' ? `<div class="mc-grade">
        ${campo('ctPres', 'Presente anual <span class="text-muted">(vazio = sem presente)</span>', c.presente_nome || '', 'maxlength="60"')}
        ${campo('ctMeses', 'Mensalidades seguidas para ganhar', c.presente_meses || 12, 'type="number" min="1" max="60"')}
        ${campo('ctPCusto', 'Custo do presente (R$)', String(num(c.presente_custo)).replace('.', ','), 'inputmode="decimal"')}</div>` : ''}
      <div class="campo"><label for="ctBen">Benefícios <span class="text-muted">(um por linha)</span></label><textarea id="ctBen" rows="4">${esc((c.beneficios || []).join('\n'))}</textarea></div>
      <div class="campo"><label for="ctMsg">Mensagem no cartão <span class="text-muted">({nome} e {barbearia} são trocados sozinhos)</span></label><textarea id="ctMsg" rows="5">${esc(c.mensagem || '')}</textarea></div>
      <button class="btn-modal primario" id="ctOk" onclick="MEUCLUBE.salvarCategoria('${codigo}')"><i class="bi bi-check2"></i> Salvar</button>`, true);
  },
  async salvarCategoria(codigo){
    const mult = numero(vInput('ctMult'));
    if (!(mult >= 0)) return DB.toast('Digite os pontos por real. Ex.: 1,2', 'aviso');
    const p = { codigo, nome: vInput('ctNome').trim(), cor: vInput('ctCor'), cor2: vInput('ctCor2'), multiplicador: mult,
      beneficios: vInput('ctBen').split('\n').map(x => x.trim()).filter(Boolean), mensagem: vInput('ctMsg') };
    if (document.getElementById('ctMin')) { const m = vInput('ctMin').trim(); p.mensal_min = m ? numero(m) : ''; }
    if (document.getElementById('ctPres')) { p.presente_nome = vInput('ctPres').trim(); p.presente_meses = vInput('ctMeses'); p.presente_custo = numero(vInput('ctPCusto')) || 0; }
    if (await acao('mc_categoria_salvar', { p }, document.getElementById('ctOk'), 'Categoria salva.')) { fechar(); navegar('fidelidade', { aba: 'categorias' }); }
  },
  async plano(id, sel){
    const linha = sel.closest('.mc-plano'), cat = linha.querySelector('[data-campo=cat]').value, eq = linha.querySelector('[data-campo=eq]').value;
    const r = await acao('mc_plano_salvar', { p_plano: id, p_categoria: cat || null, p_equivalente: eq || null }, null, 'Plano atualizado.');
    if (r) { const pl = (D.planos || []).find(x => x.id === id); if (pl) { pl.clube_categoria = cat || null; pl.clube_equivalente_id = eq || null; } }
  },
  campanha(id){
    const c = id ? (D.campanhas || []).find(x => x.id === id) : { nome: '', inicio: V15.hojeISO(), fim: V15.hojeISO(), fator: 2, categorias: [], ativo: true };
    if (!c) return;
    janela(`<i class="bi bi-megaphone"></i> ${id ? 'Editar campanha' : 'Nova campanha'}`, `
      ${campo('cpNome', 'Nome', c.nome, 'maxlength="60" placeholder="Ex.: Dezembro em dobro"')}
      <div class="mc-grade">${campo('cpIni', 'Começa', c.inicio, 'type="date"')}${campo('cpFim', 'Termina', c.fim, 'type="date"')}
        ${campo('cpFator', 'Multiplica os pontos por', String(c.fator).replace('.', ','), 'inputmode="decimal"')}</div>
      <p class="text-sm" style="margin:6px 0 4px">Vale para <span class="text-muted">(nenhuma marcada = todas)</span></p>
      <div class="mc-checks">${CATS.map(k => `<label><input type="checkbox" data-cp="${k}" ${(c.categorias || []).includes(k) ? 'checked' : ''}> ${CAT_NOME[k]}</label>`).join('')}</div>
      <label class="mc-check"><input type="checkbox" id="cpAtivo" ${c.ativo !== false ? 'checked' : ''}> Campanha ligada</label>
      <button class="btn-modal primario" id="cpOk" onclick="MEUCLUBE.salvarCampanha(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarCampanha(id){
    const ini = vInput('cpIni'), fim = vInput('cpFim'), fator = numero(vInput('cpFator'));
    if (!ini || !fim || fim < ini) return DB.toast('Confira as datas da campanha.', 'aviso');
    if (!(fator > 0)) return DB.toast('Digite por quanto os pontos são multiplicados. Ex.: 2', 'aviso');
    const r = await acao('mc_campanha_salvar', { p: { id: id || '', nome: vInput('cpNome').trim(), inicio: ini, fim, fator,
      categorias: [...document.querySelectorAll('[data-cp]')].filter(x => x.checked).map(x => x.dataset.cp), ativo: marcado('cpAtivo') } },
      document.getElementById('cpOk'), 'Campanha salva.');
    if (r) { fechar(); navegar('fidelidade', { aba: 'campanhas' }); }
  },
  async cliente(id){
    janela('<i class="bi bi-person-badge"></i> Cliente no Meu Clube', '<p class="text-sm text-muted">Carregando…</p>', true);
    let c;
    try { c = await rpc('mc_cliente', { p_cliente: id }); } catch (e) { return janela('Meu Clube', `<p class="text-sm">${esc(erroMC(e))}</p>`); }
    M = c;
    const ct = catDe(c.categoria), s = c.saldos || {}, seq = c.sequencia || {};
    const prem = cart => (c.premios || []).filter(p => p.catalogo === cart).map(p => {
      const saldo = num(s[cart]), f = Math.max(0, p.pontos - saldo), w = Math.min(100, Math.round(saldo * 100 / p.pontos));
      return `<div class="mc-prog"><div><span>${esc(p.nome)} · ${n0(p.pontos)} pts</span>${p.esgotado ? '<span class="text-muted">esgotado</span>'
        : f ? `<span class="text-muted">faltam ${n0(f)}</span>` : `<button class="v14-btn" onclick="MEUCLUBE.trocarBalcao('${c.id}','${p.id}',this)">Trocar agora</button>`}</div><i><b style="width:${w}%"></b></i></div>`; }).join('');
    janela(`<i class="bi bi-person-badge"></i> ${esc(c.nome)}`, `
      ${cartao(ct, c.nome, num(s.assinante) || num(s.avulso), c.plano ? `${esc(c.plano)} · ${moeda(c.mensal)}/mês${c.adimplente ? '' : ' · pagamento pendente'}` : 'Cliente avulso')}
      <div class="v14-kpis" style="margin-top:12px">${kpi('Saldo de assinante', n0(s.assinante))}${kpi('Saldo avulso', n0(s.avulso))}
        ${seq.presente ? kpi('Presente anual', `${n0(seq.seguidas)} de ${n0(seq.meses)}`, `mensalidades seguidas · ${esc(seq.presente)}`) : ''}</div>
      ${num(s.assinante) || c.plano ? `<p class="text-sm" style="margin:8px 0 4px"><b>Catálogo de assinantes</b></p>${prem('assinante') || '<p class="text-sm text-muted">Nenhum prêmio.</p>'}` : ''}
      <p class="text-sm" style="margin:8px 0 4px"><b>Catálogo do Clube Normal</b></p>${prem('avulso') || '<p class="text-sm text-muted">Nenhum prêmio.</p>'}
      <div class="sep"></div>
      <div class="mc-grade">
        <div class="campo"><label for="mbCat">Categoria</label><select id="mbCat"><option value="">Automática (pelo plano)</option>
          ${['gold', 'platinum', 'diamond'].map(k => `<option value="${k}" ${c.manual === k ? 'selected' : ''}>${CAT_NOME[k]}</option>`).join('')}</select></div>
        ${campo('mbObs', 'Observação', c.obs || '', 'maxlength="140" placeholder="Ex.: confirmado pelo Thiago"')}
      </div>
      <p class="text-sm text-muted">A categoria escolhida à mão só vale enquanto o cliente tiver assinatura ativa.</p>
      <button class="btn-topo" id="mbOk" onclick="MEUCLUBE.salvarMembro('${c.id}')"><i class="bi bi-check2"></i> Salvar categoria</button>
      <div class="sep"></div>
      <p class="text-sm" style="margin-bottom:4px"><b>Ajustar pontos</b> (fica registrado no extrato)</p>
      <div class="mc-grade">${campo('ajPts', 'Pontos (use - para tirar)', '', 'type="number" step="1" placeholder="Ex.: 100 ou -50"')}
        <div class="campo"><label for="ajCart">Saldo</label><select id="ajCart"><option value="${c.plano ? 'assinante' : 'avulso'}">${c.plano ? 'Assinante' : 'Avulso'}</option><option value="${c.plano ? 'avulso' : 'assinante'}">${c.plano ? 'Avulso' : 'Assinante'}</option></select></div>
        ${campo('ajMot', 'Motivo', '', 'maxlength="120" placeholder="Ex.: correção de lançamento"')}</div>
      <button class="btn-topo" id="ajOk" onclick="MEUCLUBE.ajustar('${c.id}')"><i class="bi bi-plus-slash-minus"></i> Ajustar</button>
      <div class="sep"></div>
      <p class="text-sm" style="margin-bottom:4px"><b>Extrato</b></p>
      ${(c.extrato || []).length ? c.extrato.slice(0, 40).map(m => `<div class="v14-linha"><div><span>${dataBR(m.criado_em)} · ${esc(TIPO_NOME[m.tipo] || m.tipo)} · ${esc(m.descricao || '')} · ${esc(CART_NOME[m.carteira] || '')}${m.vence_em && m.pontos > 0 ? ` · vence ${dataBR(m.vence_em)}` : ''}</span></div>
        <b style="color:${m.pontos < 0 ? 'var(--vermelho)' : 'var(--accent)'}">${m.pontos > 0 ? '+' : ''}${n0(m.pontos)}</b></div>`).join('') : '<p class="text-sm text-muted">Ainda sem pontos.</p>'}
      ${(c.resgates || []).length ? `<p class="text-sm" style="margin:10px 0 4px"><b>Trocas</b></p>${c.resgates.map(r => `<div class="v14-linha"><div><span>${dataBR(r.criado_em)} · ${esc(r.nome)} · código ${esc(r.codigo)}</span></div>
        <b>${r.status === 'pendente' ? 'esperando' : r.status === 'usado' ? 'entregue' : 'cancelada'}</b></div>`).join('')}` : ''}
      ${(c.presentes || []).length ? `<p class="text-sm" style="margin:10px 0 4px"><b>Presentes anuais</b></p>${c.presentes.map(p => `<div class="v14-linha"><div><span>${dataBR(p.conquistado_em)} · ${esc(p.presente_nome || '')}</span></div><b>${p.status === 'entregue' ? 'entregue' : p.status === 'disponivel' ? 'a entregar' : p.status}</b></div>`).join('')}` : ''}`, true);
  },
  async trocarBalcao(cliente, premio, btn){
    const p = (M.premios || []).find(x => x.id === premio);
    if (!confirm(`Trocar ${p ? p.nome : 'o prêmio'} agora? Os pontos saem do saldo do cliente.`)) return;
    const r = await acao('mc_resgatar_balcao', { p_cliente: cliente, p_recompensa: premio }, btn);
    if (r) { DB.toast(`Troca feita: ${r.nome}. Código ${r.codigo}. Confirme a entrega no Resumo.`, 'sucesso', 6500); MEUCLUBE.cliente(cliente); }
  },
  async salvarMembro(id){
    const r = await acao('mc_membro_salvar', { p_cliente: id, p_categoria: vInput('mbCat') || null, p_obs: vInput('mbObs') || null }, document.getElementById('mbOk'));
    if (r) { DB.toast(`Categoria agora: ${CAT_NOME[r.categoria] || r.categoria}.`, 'sucesso'); MEUCLUBE.cliente(id); }
  },
  async ajustar(id){
    const pts = parseInt(vInput('ajPts')), mot = vInput('ajMot').trim();
    if (!pts) return DB.toast('Digite os pontos.', 'aviso');
    if (!mot) return DB.toast('Escreva o motivo do ajuste.', 'aviso');
    const r = await acao('mc_ajustar', { p_cliente: id, p_carteira: vInput('ajCart'), p_pontos: pts, p_motivo: mot }, document.getElementById('ajOk'));
    if (r) { DB.toast(`Pontos ajustados. Saldo: ${n0(r.saldo)}.`, 'sucesso'); MEUCLUBE.cliente(id); }
  },
};

/* ───────── demonstração (sem banco) ───────── */
const DEMO = (() => {
  const hoje = () => V15.hojeISO();
  const id = () => 'd' + Math.random().toString(36).slice(2, 10);
  const S = {
    config: { modo: 'meu_clube', inicio: hoje(), validade_meses: 18, meta_custo_pct: 5, aviso_perto_pct: 80, aviso_vencer_dias: 30, avisos_ativos: true,
      categorias_fin: CATEG_FIN.slice(), presente_desde: null, regulamento: '1. Os pontos valem por 18 meses.\n2. Os pontos só entram depois que o pagamento é confirmado.' },
    categorias: [
      { codigo: 'normal', nome: 'Clube Normal', cor: '#111111', cor2: '#333333', multiplicador: 1, mensal_min: null, presente_nome: null, presente_meses: 12, presente_custo: 0, beneficios: ['1 ponto por real gasto', 'Troque pontos por serviços'], mensagem: 'Olá, {nome}!' },
      { codigo: 'gold', nome: 'Clube Gold', cor: '#C9A84C', cor2: '#8C6D1F', multiplicador: 1, mensal_min: null, presente_nome: null, presente_meses: 12, presente_custo: 0, beneficios: ['1 ponto por real nas mensalidades, produtos e serviços extras', 'Catálogo exclusivo de assinantes'], mensagem: 'Olá, {nome}!' },
      { codigo: 'platinum', nome: 'Clube Platinum', cor: '#C0C4C8', cor2: '#7E858C', multiplicador: 1.2, mensal_min: null, presente_nome: 'Pomada 70 g', presente_meses: 12, presente_custo: 25, beneficios: ['1,2 ponto por real (20% a mais)', 'Presente anual: pomada 70 g', 'Proteção contra reajuste'], mensagem: 'Olá, {nome}!' },
      { codigo: 'diamond', nome: 'Clube Diamond', cor: '#0B0B0B', cor2: '#9BD8FF', multiplicador: 1.4, mensal_min: 500, presente_nome: 'Shampoo ou condicionador', presente_meses: 12, presente_custo: 40, beneficios: ['1,4 ponto por real (40% a mais)', 'Presente anual: shampoo ou condicionador', 'Atendimento personalizado'], mensagem: 'Olá, {nome}!' }],
    premios: [['Sobrancelha', 600, 'avulso', 8], ['Barba', 900, 'avulso', 14], ['Corte', 1080, 'avulso', 18], ['Corte e barba', 2000, 'avulso', 30],
      ['Pomada 70 g', 1200, 'assinante', 25], ['Hidratação capilar', 1500, 'assinante', 0], ['Óleo de barba', 1800, 'assinante', 28], ['Leave-in Black White', 2000, 'assinante', 0],
      ['Shampoo', 2400, 'assinante', 35], ['Condicionador', 2400, 'assinante', 35], ['Kit completo', 5000, 'assinante', 90]]
      .map(([nome, pontos, catalogo, custo], i) => ({ id: 'p' + i, nome, pontos, catalogo, custo, estoque: null, ativo: true, ordem: i, trocas: i % 3, descricao: nome === 'Kit completo' ? 'Shampoo, condicionador e pomada' : '' })),
    campanhas: [{ id: 'c1', nome: 'Dezembro em dobro (exemplo)', inicio: hoje().slice(0, 8) + '01', fim: hoje().slice(0, 8) + '28', fator: 2, categorias: ['gold'], ativo: true }],
    planos: [{ id: 'pl1', nome: 'Plano Corte Ilimitado Gold', preco: 160, ativo: true, assinantes: 36 }, { id: 'pl2', nome: 'Corte e Barba Ilimitado Gold', preco: 244, ativo: true, assinantes: 28 },
      { id: 'pl3', nome: 'Plano Exemplo Diamond', preco: 550, ativo: false, assinantes: 1 }, { id: 'pl4', nome: 'Plano Exemplo Platinum', preco: 252, ativo: false, assinantes: 1, clube_categoria: 'platinum', clube_equivalente_id: 'pl2' }],
    membros: [
      { id: 'm1', nome: 'Cliente Exemplo Diamond', categoria: 'diamond', plano: 'Plano Exemplo Diamond', mensal: 550, adimplente: true, avulso: 0, assinante: 9240 },
      { id: 'm2', nome: 'Cliente Exemplo Platinum', categoria: 'platinum', plano: 'Plano Exemplo Platinum', mensal: 252, adimplente: true, avulso: 120, assinante: 3628 },
      { id: 'm3', nome: 'Cliente Exemplo Gold', categoria: 'gold', plano: 'Plano Corte Ilimitado Gold', mensal: 160, adimplente: false, avulso: 0, assinante: 1340 },
      { id: 'm4', nome: 'Cliente Exemplo Avulso', categoria: 'normal', plano: null, mensal: 0, adimplente: false, avulso: 870, assinante: 0 }],
    pendentes: [{ id: 'r1', nome: 'Sobrancelha', codigo: 'EXEMP1', pontos: 600, cliente: 'Cliente Exemplo Avulso', quando: hoje() }],
    presentes: [{ id: 'g1', cliente: 'Cliente Exemplo Diamond', presente: 'Shampoo ou condicionador', categoria: 'diamond', desde: hoje() }],
  };
  const serie = () => { const out = []; for (let i = 5; i >= 0; i--) { const m = V15.somaMes(V15.mesAtual(), -i); const rec = 38000 + i * 1200, c = [900, 1250, 1500, 1700, 2100, 1650][5 - i];
    out.push({ mes: m, receita: rec, premios: c - (i === 0 ? 40 : 0), presentes: i === 0 ? 40 : 0, trocas: Math.round(c / 25), custo: c, pct: +(c * 100 / rec).toFixed(2) }); } return out; };
  const resp = {
    mc_painel: () => ({ config: S.config, ativo: S.config.modo === 'meu_clube', categorias: S.categorias, premios: S.premios, campanhas: S.campanhas, planos: S.planos,
      kpis: { pontos_mes: 48210, trocas_mes: 37, pendentes: S.pendentes.length, saldo_aberto: 251300, presentes: S.presentes.length },
      resgates_pendentes: S.pendentes, presentes: S.presentes }),
    mc_custos: () => { const s = serie(); return { mes: V15.mesAtual(), meta_pct: S.config.meta_custo_pct, atual: s[5], serie: s,
      comprometido: { trocas_pendentes: 8, presentes_a_entregar: 40 }, sem_custo: S.premios.filter(p => p.ativo && !num(p.custo)).map(p => p.nome),
      por_premio: [{ nome: 'Corte', trocas: 22, custo: 396 }, { nome: 'Pomada 70 g', trocas: 18, custo: 450 }, { nome: 'Sobrancelha', trocas: 31, custo: 248 }] }; },
    mc_membros: a => S.membros.filter(m => (!a.p_categoria || m.categoria === a.p_categoria) && (!a.p_busca || m.nome.toLowerCase().includes(a.p_busca.toLowerCase()))),
    mc_cliente: a => { const m = S.membros.find(x => x.id === a.p_cliente) || S.membros[0];
      return { ...m, saldos: { avulso: m.avulso, assinante: m.assinante }, sequencia: { seguidas: 7, meses: 12, presente: (S.categorias.find(c => c.codigo === m.categoria) || {}).presente_nome },
        premios: S.premios.filter(p => p.ativo), extrato: [{ criado_em: hoje(), pontos: 770, tipo: 'ganho', carteira: 'assinante', descricao: 'Plano mensal', vence_em: '2028-06-05' },
          { criado_em: hoje(), pontos: -1200, tipo: 'resgate', carteira: 'assinante', descricao: 'Pomada 70 g' }], resgates: [], presentes: [] }; },
    usar_resgate: a => { const r = S.pendentes.find(x => x.codigo === String(a.p_codigo).toUpperCase()); if (!r) return { erro: 'Código não encontrado ou já usado.' };
      S.pendentes = S.pendentes.filter(x => x !== r); return { ok: true, nome: r.nome, pontos: r.pontos }; },
    mc_resgate_cancelar: a => { S.pendentes = S.pendentes.filter(x => x.id !== a.p_resgate); return { ok: true }; },
    mc_presente_entregar: a => { S.presentes = S.presentes.filter(x => x.id !== a.p_id); return { ok: true }; },
    mc_config_salvar: a => { const p = a.p; if ('ativo' in p) { S.config.modo = p.ativo ? 'meu_clube' : 'classico'; if (p.ativo) S.config.inicio = p.inicio; }
      Object.keys(p).forEach(k => { if (k !== 'ativo' && k !== 'inicio') S.config[k] = p[k]; }); return { ok: true, config: S.config }; },
    mc_categoria_salvar: a => { const c = S.categorias.find(x => x.codigo === a.p.codigo); Object.assign(c, a.p); return { ok: true, categoria: c }; },
    mc_recompensa_salvar: a => { const p = { ...a.p, pontos: Number(a.p.pontos), custo: Number(a.p.custo) || 0, estoque: a.p.estoque === '' ? null : Number(a.p.estoque) };
      if (p.id) Object.assign(S.premios.find(x => x.id === p.id), p); else S.premios.push({ ...p, id: id(), trocas: 0 }); return { ok: true }; },
    mc_campanha_salvar: a => { if (a.p.id) Object.assign(S.campanhas.find(x => x.id === a.p.id), a.p); else S.campanhas.unshift({ ...a.p, id: id() }); return { ok: true }; },
    mc_plano_salvar: () => ({ ok: true }),
    mc_membro_salvar: a => { const m = S.membros.find(x => x.id === a.p_cliente); if (m && a.p_categoria) m.categoria = a.p_categoria; return { ok: true, categoria: m ? m.categoria : 'gold' }; },
    mc_ajustar: a => { const m = S.membros.find(x => x.id === a.p_cliente); if (m) m[a.p_carteira] += a.p_pontos; return { ok: true, saldo: m ? m[a.p_carteira] : a.p_pontos }; },
    mc_resgatar_balcao: () => ({ ok: true, nome: 'Prêmio', codigo: 'EXEMP2' }),
  };
  return { rpc: async (fn, a) => { if (!resp[fn]) throw new Error('Could not find the function ' + fn); return JSON.parse(JSON.stringify(resp[fn](a))); } };
})();

Object.assign(TITULOS, { fidelidade: 'Meu Clube' });
})();
