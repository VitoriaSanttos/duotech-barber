/* ═══════════════════════════════════════════════
   v36-cobranca.js · Cobrança dos planos
   Lista quem já venceu, vence hoje, em 3 dias e em 7 dias.
   Cada cliente tem um botão de WhatsApp com a mensagem pronta (pede o comprovante)
   e um botão "Recebi" que dá baixa no plano, no financeiro e no caixa.
   Quando a API oficial do WhatsApp estiver ligada, o envio automático usa estas mesmas mensagens.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, primeiro, rpc, tela, janela, fechar, kpi, vazio, abas } = V15;
const chip = (t, c) =>`<span class="v15-chip ${c || ''}">${t}</span>`;
let D = null;

const PIX_PADRAO_ = () => (window.BARBEARIA && BARBEARIA.pix_chave) || (CONFIG.EH_THIAGO ? '16982244363' : '(peça a chave Pix)');
const chavePix = () => { try { return (typeof P !== 'undefined' && P && P.pix_chave) ? P.pix_chave : PIX_PADRAO_(); } catch (_) { return PIX_PADRAO_(); } };
const NEG = { toString: () => (window.BARBEARIA && BARBEARIA.nome) || CONFIG.BARBEARIA_NOME || 'barbearia' };   // v75: nome da barbearia do login

/* v80: link do app + bloco de acesso (para quem ainda não entrou) */
const linkConta = () => CONFIG.linkPagina('agendar.html') + (CONFIG.linkPagina('agendar.html').includes('?') ? '&' : '?') + 'aba=conta';
const foneBR = w => { const d = String(w || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d; };
function blocoApp(x){
  if (x.senha && !x.entrou)
    return `\n\n*Novidade:* agora você paga a mensalidade direto pelo nosso app, no Pix ou no cartão (o cartão fica automático todo mês).\n\n*Seu acesso:*\nLink: ${linkConta()}\nLogin: seu WhatsApp ${foneBR(x.whatsapp)}\nSenha provisória: ${x.senha}\n\nNo primeiro acesso o app pede para você criar a sua senha. Depois é só ir em *Minha conta → Meu plano* e pagar.`;
  return `\n\nVocê também pode pagar direto pelo app, no Pix ou no cartão: ${linkConta()} (em *Minha conta → Meu plano*).`;
}
/* Mensagens: mudam conforme a situação do cliente */
function mensagem(x){
  return mensagemBase(x).replace(/\n\nAgradecemos/, blocoApp(x) + '\n\nAgradecemos');
}
function mensagemBase(x){
  const nome = primeiro(x.cliente), pl = String(x.plano || '').replace(/^plano\s+/i, ''), dt = dataBR(x.vence), pix = chavePix();
  if (x.dias < 0)
    return`Olá, ${nome}, tudo bem?\n\nPassando para informar que consta um débito em aberto em seu cadastro aqui na ${NEG}, referente ao plano ${pl} (${moeda(x.valor)}), com vencimento em ${dt}.\n\nPedimos, por gentileza, que regularize essa pendência para manter seu plano ativo e continuar aproveitando nossos serviços.\n\n*Chave Pix:* ${pix}\n\nCaso já tenha realizado o pagamento, por favor, nos envie o comprovante para darmos baixa.\n\nAgradecemos pela compreensão e confiança!\n\n${NEG}`;
  return`Olá, ${nome}, tudo bem?\n\nPassando para lembrar que a mensalidade do seu plano ${pl} (${moeda(x.valor)}) ${x.dias === 0 ? 'vence hoje' : 'vence no dia ' + dt}.\n\nPara manter seu plano ativo, o pagamento pode ser feito pelo Pix:\n\n*Chave Pix:* ${pix}\n\nApós o pagamento, por favor, nos envie o comprovante para darmos baixa.\n\nAgradecemos pela confiança!\n\n${NEG}`;
}

const situacao = x => x.dias < 0 ? 'vencidos' : x.dias === 0 ? 'hoje' : x.dias <= 3 ? 'tres' : 'sete';
const quando = x => x.dias < 0 ?`venceu há ${-x.dias} dia${x.dias === -1 ? '' : 's'}` : x.dias === 0 ? 'vence hoje' : x.dias === 1 ? 'vence amanhã' :`vence em ${x.dias} dias`;
const hojeAviso = x => x.aviso && String(x.aviso).slice(0, 10) === D.hoje;
const soma = l => l.reduce((s, x) => s + Number(x.valor || 0), 0);

TELAS.cobranca = (p = {}) => tela('Cobrança', async () => { const d = await rpc('cobranca_lista'); d.trocas = await rpc('trocas_pendentes').catch(() => []); return d; }, d => {
  D = d; _listaAba = null;
  const it = d.itens || [], por = k => it.filter(x => situacao(x) === k);
  const aba = p.aba || (por('vencidos').length ? 'vencidos' : por('hoje').length ? 'hoje' : 'tres');
  const lista = aba === 'todos' ? it : por(aba);
  const informou = it.filter(x => x.informado).length;
  return`<div class="section-header"><h2>Cobrança dos planos</h2></div>
  ${(d.trocas || []).length ?`<div class="section-box"><div class="box-tit"><i class="bi bi-arrow-up-circle"></i> Pedidos de mudança de plano · ${d.trocas.length}</div>${d.trocas.map(trocaLinha).join('')}</div>` : ''}
  <div class="section-box v15-explica"><i class="bi bi-info-circle" style="color:var(--ouro)"></i><div>Toque no WhatsApp para mandar o lembrete já com o pedido de comprovante. Quem ainda não entrou no app recebe junto o <b>acesso</b> (login e senha provisória) e o aviso de que agora pode <b>pagar direto pelo app</b>, no Pix ou no cartão. Quando o cliente mandar o comprovante, toque em <b>Recebi</b> para liberar o plano e lançar no financeiro. Clientes com cartão automático no Asaas não aparecem aqui, só se o cartão falhar.</div></div>
  <div class="v14-kpis">${kpi('Vencidos', por('vencidos').length, moeda(soma(por('vencidos'))), por('vencidos').length ? 'destaque' : '')}
    ${kpi('Vencem hoje', por('hoje').length, moeda(soma(por('hoje'))))}
    ${kpi('Em até 3 dias', por('tres').length, moeda(soma(por('tres'))))}
    ${kpi('Avisaram que pagaram', informou, informou ? 'confira o comprovante' : 'ninguém ainda', informou ? 'destaque' : '')}</div>
  ${abas('cobranca', aba, [['vencidos', 'Vencidos', por('vencidos').length || ''], ['hoje', 'Hoje', por('hoje').length || ''], ['tres', 'Até 3 dias', por('tres').length || ''], ['sete', '4 a 7 dias', por('sete').length || ''], ['todos', 'Todos']])}
  <div class="cob-busca"><i class="bi bi-search"></i>
    <input id="cobBusca" type="search" placeholder="Pesquisar cliente pelo nome ou WhatsApp" aria-label="Pesquisar cliente" autocomplete="off" oninput="COB.buscar(this.value)"></div>
  <p class="text-sm text-muted" id="cobBuscaInfo" hidden></p>
  <div class="section-box" id="cobLista">${lista.map(linha).join('') || vazio('Ninguém nesta lista.')}</div>`;
});

/* v100: pesquisa pelo nome (procura em todas as abas) */
const normal = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let _listaAba = null;
function buscar(q){
  const box = document.getElementById('cobLista'), info = document.getElementById('cobBuscaInfo');
  if (!box || !D) return;
  if (_listaAba === null) _listaAba = box.innerHTML;
  const t = normal(q).trim(), dig = String(q || '').replace(/\D/g, '');
  if (!t) { box.innerHTML = _listaAba; _listaAba = null; info.hidden = true; return; }
  const achou = (D.itens || []).filter(x => normal(x.cliente).includes(t) || (dig.length >= 4 && String(x.whatsapp || '').replace(/\D/g, '').includes(dig)));
  box.innerHTML = achou.map(linha).join('') || vazio('Nenhum cliente com esse nome na cobrança.');
  info.hidden = false;
  info.textContent = achou.length + (achou.length === 1 ? ' cliente encontrado' : ' clientes encontrados') + ' em todas as abas.';
}

function linha(x){
  const stat = [
    x.informado ? chip('Disse que pagou · confira', 'ouro') : '',
    hojeAviso(x) ? chip('Aviso enviado hoje', 'verde') : '',
    x.cobranca === 'balcao' ? chip('Balcão / Pix') : '',
    x.senha && !x.entrou ? chip(x.acesso_enviado ? 'Acesso já enviado · ainda não entrou' : 'Ainda não recebeu o acesso do app', 'ouro') : x.entrou ? chip('Já usa o app', 'verde') : ''
  ].join(' ');
  const zap = x.whatsapp
    ?`<a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="${DB.linkWa(mensagem(x), x.whatsapp)}" onclick="COB.aviso('${x.id}'${x.senha && !x.entrou ? `,'${x.cliente_id}'` : ''})"><i class="bi bi-whatsapp"></i> ${x.dias < 0 ? 'Cobrar' : 'Lembrar'}${x.senha && !x.entrou ? ' + acesso' : ''}</a>`
    :`<span class="text-sm text-muted">Sem WhatsApp</span>`;
  return`<div class="v15-rank"><div><strong>${esc(x.cliente)}</strong>
    <small>${esc(x.plano)} · ${moeda(x.valor)} · ${quando(x)} (${dataBR(x.vence)})</small>${stat ?`<small>${stat}</small>` : ''}</div>
    <div class="v15-plano-acoes">${zap}
      <button class="btn-topo" onclick="COB.recebi('${x.id}')"><i class="bi bi-check2"></i> Recebi</button></div></div>`;
}

function trocaLinha(x){
  const msg =`Oi, ${primeiro(x.cliente)}! Aprovamos a mudança do seu plano para ${String(x.para).replace(/^plano\s+/i, '')}. O novo valor (${moeda(x.valor_para)}) passa a valer na sua próxima mensalidade. Deus abençoe!`;
  return`<div class="v15-rank"><div><strong>${esc(x.cliente)}</strong>
    <small>${esc(x.de)} (${moeda(x.valor_de)}) → <b>${esc(x.para)}</b> (${moeda(x.valor_para)})</small>
    <small>Diferença: + ${moeda(Number(x.valor_para) - Number(x.valor_de))} por mês${x.asaas ? ' · tem cobrança no Asaas, ajuste o valor lá também' : ''}</small></div>
    <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="COB.troca('${x.id}',true,'${esc(x.whatsapp || '')}',this.dataset.m)" data-m="${esc(msg)}"><i class="bi bi-check2"></i> Aprovar</button>
    <button class="btn-topo" onclick="COB.troca('${x.id}',false)">Recusar</button></div></div>`;
}

window.COB = {
  buscar,
  async troca(id, ok, wpp, msg){
    try {
      const r = await rpc('troca_resolver', { p_id: id, p_aprovar: ok });
      if (r && r.erro) { DB.toast(r.erro, 'aviso'); return; }
      DB.toast(ok ? 'Mudança aprovada.' : 'Pedido recusado.', 'sucesso');
      if (ok && wpp && msg) window.open(DB.linkWa(msg, wpp), '_blank', 'noopener');
      navegar('cobranca', { aba: 'vencidos' });
    } catch (e) { DB.toast(String(e.message || e), 'erro'); }
  },
  aviso(id, cliente){ rpc('cobranca_aviso', { p_id: id }).catch(() => {}); if (cliente) rpc('crm_acesso_enviado', { p_cliente: cliente, p_feito: true }).catch(() => {}); },
  recebi(id){
    const x = D.itens.find(i => i.id === id);
    janela('<i class="bi bi-cash-coin"></i> Dar baixa no pagamento',`
      <p class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente)}</b> · ${esc(x.plano)} · ${moeda(x.valor)}</p>
      <div class="campo"><label for="cbForma">Como o cliente pagou</label>
        <select id="cbForma"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option><option value="asaas">Asaas · pagou pelo app (cartão/Pix do Asaas)</option><option value="cashpag">CashPag · cartão no CashBarber</option></select>
        <small class="text-muted">O plano é renovado por mais um período a partir de hoje e o valor entra no financeiro (e no caixa, se estiver aberto).</small></div>
      <button class="btn-modal primario" id="cbOk" onclick="COB.confirmar('${id}')"><i class="bi bi-check2"></i> Confirmar pagamento</button>`);
  },
  async confirmar(id){
    const b = document.getElementById('cbOk'); if (b) b.disabled = true;
    try {
      const r = await rpc('cobranca_baixa', { p_id: id, p_forma: document.getElementById('cbForma').value });
      if (r && r.erro) { DB.toast(r.erro, 'aviso'); if (b) b.disabled = false; return; }
      fechar(); DB.toast('Pagamento registrado. Novo vencimento: ' + dataBR(r.proximo_vencimento), 'sucesso');
      navegar('cobranca', { aba: 'vencidos' });
    } catch (e) { if (b) b.disabled = false; DB.toast(String(e.message || e), 'erro'); }
  }
};
Object.assign(TITULOS, { cobranca: 'Cobrança dos planos' });
})();
