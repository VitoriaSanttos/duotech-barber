/* ═══════════════════════════════════════════════
   meu-clube-cliente.js · v112 · MEU CLUBE no app do cliente
   Cartão digital da categoria, saldos (assinante e avulso separados),
   barra até o próximo prêmio, presente anual, pontos perto de vencer,
   catálogos, prêmios trocados, extrato e regulamento.
   Carrega ANTES do cliente.js; usa window.TP na hora de desenhar.
   Se o banco ainda não tem o Meu Clube, o app mostra o clube antigo.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const DEMO = !!(window.CONFIG && CONFIG.MODO_DEMO);
const n0 = v => Number(v || 0).toLocaleString('pt-BR');
const dia = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
const TIPO = { ganho: 'Pontos ganhos', atendimento: 'Atendimento', resgate: 'Troca', estorno: 'Estorno', vencimento: 'Pontos vencidos',
  devolucao: 'Pontos devolvidos', ajuste: 'Ajuste da barbearia', bonus_cadastro: 'Bônus de cadastro', aniversario: 'Aniversário' };
const corTexto = hex => { const h = String(hex || '#111').replace('#', ''); const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(f.substr(i, 2), 16) || 0); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#141414' : '#fff'; };
const ICONE = { normal: 'bi-scissors', gold: 'bi-star-fill', platinum: 'bi-award-fill', diamond: 'bi-gem' };

/* ───────── demonstração (sem banco): dados de exemplo ───────── */
const demo = (() => {
  const ler = (k, v) => { try { return JSON.parse(localStorage.getItem('tp_demo_mc_' + k)) ?? v; } catch(e){ return v; } };
  const gravar = (k, v) => { try { localStorage.setItem('tp_demo_mc_' + k, JSON.stringify(v)); } catch(e){} };
  const hoje = new Date(), d = n => new Date(Date.now() - n * 864e5).toISOString(), mais = m => { const x = new Date(); x.setMonth(x.getMonth() + m); return x.toISOString().slice(0, 10); };
  const CATS = [
    { codigo: 'normal', nome: 'Clube Normal', cor: '#111111', cor2: '#333333', multiplicador: 1, presente: null,
      beneficios: ['1 ponto por real gasto', 'Troque pontos por serviços'] },
    { codigo: 'gold', nome: 'Clube Gold', cor: '#C9A84C', cor2: '#8C6D1F', multiplicador: 1, presente: null,
      beneficios: ['1 ponto por real nas mensalidades, produtos e serviços extras', 'Catálogo exclusivo de assinantes'] },
    { codigo: 'platinum', nome: 'Clube Platinum', cor: '#C0C4C8', cor2: '#7E858C', multiplicador: 1.2, presente: 'Pomada 70 g',
      beneficios: ['1,2 ponto por real (20% a mais)', 'Presente anual: pomada 70 g', 'Proteção contra reajuste', 'Catálogo exclusivo de assinantes'] },
    { codigo: 'diamond', nome: 'Clube Diamond', cor: '#0B0B0B', cor2: '#9BD8FF', multiplicador: 1.4, presente: 'Shampoo ou condicionador',
      beneficios: ['1,4 ponto por real (40% a mais)', 'Presente anual: shampoo ou condicionador', 'Atendimento personalizado', 'Cartão digital exclusivo'] }];
  const premio = (id, nome, pontos, descricao) => ({ id, nome, pontos, descricao: descricao || null, esgotado: false });
  const CATALOGO = {
    avulso: [premio('mca1', 'Sobrancelha', 600), premio('mca2', 'Barba', 900), premio('mca3', 'Corte', 1080), premio('mca4', 'Corte e barba', 2000)],
    assinante: [premio('mcs1', 'Pomada 70 g', 1200, 'Fox ou Classy A: mate, cera ou teia'), premio('mcs2', 'Hidratação capilar', 1500),
      premio('mcs3', 'Óleo de barba', 1800), premio('mcs4', 'Leave-in Black White', 2000), premio('mcs5', 'Shampoo', 2400),
      premio('mcs6', 'Condicionador', 2400), premio('mcs7', 'Kit completo', 5000, 'Shampoo, condicionador e pomada')] };
  const REG = '1. Os pontos valem por 18 meses a partir da data em que foram ganhos.\n2. Os pontos só entram depois que o pagamento é confirmado.\n3. Atendimentos incluídos na assinatura não geram pontos.\n4. Os pontos são pessoais e não podem ser passados para outra pessoa.\n5. Brindes e cortesias não geram pontos.\n6. As trocas dependem do estoque e da agenda.\n7. Estornos e cancelamentos descontam os pontos.\n8. Os benefícios exclusivos exigem assinatura ativa e em dia.\n9. Os pontos de cliente avulso e de assinante ficam em saldos separados.';
  function conta(id){
    const tudo = ler('contas', {});
    if (!tudo[id]) {
      const exemplo = id === 'exemplo';
      tudo[id] = exemplo ? { cat: 'platinum', saldos: { assinante: 3628, avulso: 120 }, seguidas: 9, resgates: [],
        extrato: [
          { quando: d(4), pontos: 302, tipo: 'ganho', carteira: 'assinante', descricao: 'Mensalidade do plano', vence: mais(18) },
          { quando: d(12), pontos: 48, tipo: 'ganho', carteira: 'assinante', descricao: 'Produto: pomada', vence: mais(18) },
          { quando: d(34), pontos: 302, tipo: 'ganho', carteira: 'assinante', descricao: 'Mensalidade do plano', vence: mais(17) },
          { quando: d(64), pontos: -1200, tipo: 'resgate', carteira: 'assinante', descricao: 'Pomada 70 g' },
          { quando: d(95), pontos: 120, tipo: 'ganho', carteira: 'avulso', descricao: 'Corte (antes da assinatura)', vence: mais(1) }] }
        : { cat: 'normal', saldos: { assinante: 0, avulso: 0 }, seguidas: 0, resgates: [], extrato: [] };
      gravar('contas', tudo);
    }
    return tudo[id];
  }
  function dados(clienteId, nome){
    const base = { ativo: true, demo: true, barbearia: 'Thiago Prado Barbearia', clube_nome: 'Meu Clube', validade_meses: 18, regulamento: REG, categorias: CATS, catalogo: CATALOGO };
    if (!clienteId) return base;
    const c = conta(clienteId), cat = CATS.find(x => x.codigo === c.cat), assin = c.cat !== 'normal', primeiro = String(nome || 'Cliente').split(' ')[0];
    return { ...base,
      cliente: { nome: primeiro, nome_completo: nome, membro_desde: `${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear() - 1}` },
      categoria: { ...cat, mensagem: `${primeiro}, obrigado por fazer parte do ${cat.nome}. Este é um exemplo da mensagem que o Thiago escreve para cada categoria.` },
      assinante: assin, adimplente: assin, carteira: assin ? 'assinante' : 'avulso', saldos: { ...c.saldos },
      vencer: c.saldos.avulso > 0 && clienteId === 'exemplo' ? { pontos: 120, data: mais(1) } : null,
      presente: cat.presente ? { nome: cat.presente, meses: 12, seguidas: c.seguidas, faltam: 12 - c.seguidas, disponiveis: [] } : null,
      extrato: c.extrato, resgates: c.resgates };
  }
  function trocar(clienteId, recId){
    const c = conta(clienteId), cart = CATALOGO.assinante.find(x => x.id === recId) ? 'assinante' : 'avulso';
    const r = CATALOGO[cart].find(x => x.id === recId); if (!r) return { erro: 'Prêmio não encontrado.' };
    if (cart === 'assinante' && c.cat === 'normal') return { erro: 'Este prêmio é exclusivo para assinantes.' };
    if (c.saldos[cart] < r.pontos) return { erro: `Faltam ${n0(r.pontos - c.saldos[cart])} pontos para este prêmio.` };
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', codigo = Array.from({ length: 6 }, () => letras[Math.floor(Math.random() * 32)]).join('');
    c.saldos[cart] -= r.pontos;
    c.extrato.unshift({ quando: new Date().toISOString(), pontos: -r.pontos, tipo: 'resgate', carteira: cart, descricao: r.nome });
    c.resgates.unshift({ nome: r.nome, pontos: r.pontos, codigo, status: 'pendente', quando: new Date().toISOString(), carteira: cart });
    const tudo = ler('contas', {}); tudo[clienteId] = c; gravar('contas', tudo);
    return { ok: true, codigo, saldo: c.saldos[cart], nome: r.nome };
  }
  return { dados, trocar };
})();

/* ───────── desenho ───────── */
function cartao(m, logado){
  const c = logado ? m.categoria : (m.categorias || [])[0] || {}, fg = corTexto(c.cor);
  const pts = logado ? Number((m.saldos || {})[m.carteira] || 0) : 0;
  return `<div class="mc-cartao mcc-cartao mc-${TP.esc(c.codigo)}" style="background:linear-gradient(135deg,${TP.esc(c.cor)} 0%,${TP.esc(c.cor2 || c.cor)} 100%);color:${fg}">
    <div class="mc-cartao-topo"><span>${TP.esc(m.clube_nome || 'Meu Clube')} · ${TP.esc(m.barbearia || '')}</span><i class="bi ${ICONE[c.codigo] || 'bi-star-fill'}"></i></div>
    <div class="mc-cartao-cat">${TP.esc(c.nome || '')}</div>
    <div class="mc-cartao-nome">${logado ? TP.esc(m.cliente.nome_completo || m.cliente.nome) : 'Seu nome aqui'}${logado && m.cliente.membro_desde ? ` <small style="opacity:.75">· membro desde ${TP.esc(m.cliente.membro_desde)}</small>` : ''}</div>
    <div class="mc-cartao-pts"><b>${n0(pts)}</b><small>${logado && m.assinante ? 'pontos de assinante' : 'pontos'}</small></div></div>`;
}
function linhaPremio(r, saldo, podeTrocar, travado){
  const falta = r.pontos - saldo;
  const acao = !podeTrocar ? '' : r.esgotado ? '<span class="pts mcc-fraco">esgotado</span>'
    : travado ? '<span class="pts mcc-fraco"><i class="bi bi-lock"></i></span>'
    : falta <= 0 ? `<button class="btn btn-ouro" data-trocar="${TP.esc(r.id)}">Trocar</button>` : `<span class="pts mcc-fraco">faltam ${n0(falta)}</span>`;
  return `<div class="item"><div class="ic"><i class="bi bi-gift"></i></div>
    <div class="tx"><b>${TP.esc(r.nome)}</b><span>${n0(r.pontos)} pontos${r.descricao ? ' · ' + TP.esc(r.descricao) : ''}</span></div>${acao}</div>`;
}
function barra(titulo, dir, pct){
  return `<div class="progresso"><div class="rot"><span>${titulo}</span><span>${dir}</span></div>
    <div class="trilho"><div style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></div></div></div>`;
}

function html(){
  const E = TP.E, m = E.mc, esc = TP.esc;
  const logado = !!(E.conta && m.cliente);
  const topo = `<h2 class="titulo-aba">${esc(m.clube_nome || 'Meu Clube')}</h2>`;
  if (!logado) {
    return `${topo}<p class="sub-aba">Cada real que você gasta vira ponto. Assinantes ganham mais e têm um catálogo só deles.</p>
      ${cartao(m, false)}
      <div class="caixa" style="text-align:center"><p style="margin-bottom:12px">Entre na sua conta para ver seus pontos, sua categoria e trocar prêmios.</p>
        <button class="btn btn-preto btn-largo" data-acao="login">Entrar ou criar conta</button></div>
      <div class="lista"><h4>Categorias</h4>${(m.categorias || []).map(c => `<div class="item"><div class="ic mcc-ic" style="background:linear-gradient(135deg,${esc(c.cor)},${esc(c.cor2 || c.cor)});color:${corTexto(c.cor)}"><i class="bi ${ICONE[c.codigo] || 'bi-star'}"></i></div>
        <div class="tx"><b>${esc(c.nome)}</b><span>${(c.beneficios || []).map(esc).join(' · ')}</span></div></div>`).join('')}</div>
      <div class="lista"><h4>Prêmios</h4>${(m.catalogo.avulso || []).map(r => linhaPremio(r, 0, false)).join('')}</div>
      ${(m.catalogo.assinante || []).length ? `<div class="lista"><h4>Exclusivos para assinantes</h4>${m.catalogo.assinante.map(r => linhaPremio(r, 0, false)).join('')}</div>` : ''}
      ${m.regulamento ? '<p class="aviso" style="padding:0 20px"><button class="link-btn" data-mc="regulamento">Ver o regulamento</button></p>' : ''}`;
  }
  const s = m.saldos || {}, sA = Number(s.assinante || 0), sV = Number(s.avulso || 0), cat = m.categoria || {};
  const principal = m.carteira === 'assinante' ? m.catalogo.assinante : m.catalogo.avulso;
  const saldoP = Number(s[m.carteira] || 0), travado = m.assinante && !m.adimplente;
  const prox = (principal || []).filter(r => !r.esgotado).find(r => r.pontos > saldoP);
  const pres = m.presente;
  return `${topo}
  ${cartao(m, true)}
  ${cat.mensagem ? `<div class="mcc-msg"><i class="bi bi-chat-quote"></i> ${esc(cat.mensagem).replace(/\n/g, '<br>')}</div>` : ''}
  ${travado ? `<p class="mcc-alerta"><i class="bi bi-exclamation-circle"></i> Sua assinatura está com pagamento pendente. Os prêmios exclusivos e os pontos extras voltam assim que o pagamento for confirmado.</p>` : ''}
  ${m.assinante && sV > 0 ? `<div class="mcc-saldos"><div><b>${n0(sA)}</b><span>pontos de assinante</span></div><div><b>${n0(sV)}</b><span>pontos avulsos</span></div></div>
    <p class="aviso" style="padding:0 20px">Os pontos de antes da assinatura ficam num saldo separado e trocam pelo catálogo do Clube Normal.</p>` : ''}
  ${m.vencer ? `<p class="mcc-alerta"><i class="bi bi-hourglass-split"></i> ${n0(m.vencer.pontos)} pontos vencem até ${dia(m.vencer.data)}. Que tal trocar antes?</p>` : ''}
  ${prox ? barra(`Próximo: ${esc(prox.nome)}`, `faltam ${n0(prox.pontos - saldoP)}`, saldoP / prox.pontos * 100)
    : (principal || []).length && !travado ? barra('Você já pode trocar qualquer prêmio!', '', 100) : ''}
  ${pres ? ((pres.disponiveis || []).length
      ? `<div class="mcc-presente"><i class="bi bi-gift-fill"></i><div><b>Seu presente anual chegou: ${esc(pres.disponiveis[0].nome || pres.nome)}</b><span>Retire na barbearia na sua próxima visita.</span></div></div>`
      : barra(`Presente anual: ${esc(pres.nome)}`, `${n0(pres.seguidas)} de ${n0(pres.meses)} mensalidades`, pres.seguidas / pres.meses * 100)
        + `<p class="aviso" style="padding:0 20px">${pres.faltam > 0 ? `Faltam ${n0(pres.faltam)} mensalidade${pres.faltam === 1 ? '' : 's'} seguida${pres.faltam === 1 ? '' : 's'} para ganhar, sem gastar pontos.` : 'Seu presente está sendo preparado.'}</p>`) : ''}
  ${(cat.beneficios || []).length ? `<div class="lista"><h4>Seus benefícios</h4>${cat.beneficios.map(b => `<div class="item"><div class="ic"><i class="bi bi-check2"></i></div><div class="tx"><b style="font-weight:600">${esc(b)}</b></div></div>`).join('')}</div>` : ''}
  ${m.assinante ? `<div class="lista"><h4>Catálogo exclusivo de assinantes</h4>${(m.catalogo.assinante || []).map(r => linhaPremio(r, sA, true, travado)).join('') || '<div class="item"><div class="tx"><span>Em breve.</span></div></div>'}</div>` : ''}
  ${!m.assinante || sV > 0 ? `<div class="lista"><h4>${m.assinante ? 'Catálogo do Clube Normal (pontos avulsos)' : 'Prêmios'}</h4>${(m.catalogo.avulso || []).map(r => linhaPremio(r, sV, true)).join('') || '<div class="item"><div class="tx"><span>A barbearia ainda não cadastrou prêmios.</span></div></div>'}</div>` : ''}
  ${!m.assinante && (m.catalogo.assinante || []).length ? `<div class="lista"><h4>Exclusivos para assinantes</h4>${m.catalogo.assinante.slice(0, 4).map(r => linhaPremio(r, 0, false)).join('')}
    <div class="item"><div class="tx"><span>Assine um plano e entre no Clube Gold para trocar por estes prêmios.</span></div><button class="btn btn-borda" data-aba="planos">Ver planos</button></div></div>` : ''}
  ${(m.resgates || []).length ? `<div class="lista"><h4>Meus prêmios</h4>${m.resgates.map(r => `<div class="item"><div class="ic"><i class="bi bi-ticket-perforated"></i></div>
    <div class="tx"><b>${esc(r.nome)}</b><span>${r.status === 'pendente' ? 'Mostre o código no balcão' : r.status === 'usado' ? 'Entregue em ' + dia(r.usado_em || r.quando) : 'Cancelado, pontos devolvidos'}</span></div>
    ${r.status === 'pendente' ? `<span class="codigo">${esc(r.codigo)}</span>` : ''}</div>`).join('')}</div>` : ''}
  ${(m.extrato || []).length ? `<div class="lista"><h4>Extrato</h4>${m.extrato.slice(0, 30).map(x => `<div class="item"><div class="ic"><i class="bi ${x.pontos > 0 ? 'bi-plus-lg' : 'bi-dash-lg'}"></i></div>
    <div class="tx"><b>${esc(x.descricao || TIPO[x.tipo] || x.tipo)}</b><span>${dia(x.quando)} · ${esc(TIPO[x.tipo] || x.tipo)}${m.assinante ? ' · ' + (x.carteira === 'assinante' ? 'assinante' : 'avulso') : ''}${x.pontos > 0 && x.vence ? ' · vale até ' + dia(x.vence) : ''}</span></div>
    <span class="pts ${x.pontos > 0 ? 'mais' : 'menos'}">${x.pontos > 0 ? '+' : ''}${n0(x.pontos)}</span></div>`).join('')}</div>` : ''}
  <p class="aviso" style="padding:0 20px">Os pontos entram quando o pagamento é confirmado na barbearia e valem por ${n0(m.validade_meses || 18)} meses.
    ${m.regulamento ? '<button class="link-btn" data-mc="regulamento">Ver o regulamento</button>' : ''}</p>`;
}

document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-mc]'); if (!b || !window.TP) return;
  if (b.dataset.mc === 'regulamento') {
    const m = TP.E.mc || {};
    TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
      <h3>Regulamento do ${TP.esc(m.clube_nome || 'Meu Clube')}</h3><div class="mcc-reg">${TP.esc(m.regulamento || '').replace(/\n/g, '<br>')}</div>`);
  }
});

window.MEUCLUBE = {
  ativo: () => !!(window.TP && TP.E.mc && TP.E.mc.ativo),
  html,
  async carregar(token, conta){
    try {
      if (DEMO) { const id = token && String(token).startsWith('demo-') ? token.slice(5) : null; return demo.dados(id, conta && conta.nome); }
      return await TP.API.meuClube(token || null);
    } catch(e){ return null; }
  },
  premio(id){
    const m = window.TP && TP.E.mc; if (!m || !m.catalogo) return null;
    for (const cart of ['assinante', 'avulso']) { const r = (m.catalogo[cart] || []).find(x => x.id === id); if (r) return { ...r, catalogo: cart }; }
    return null;
  },
  demoTrocar: (clienteId, recId) => demo.trocar(clienteId, recId),
};
})();
