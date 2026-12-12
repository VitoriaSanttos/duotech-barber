/* ═══════════════════════════════════════════════
   v18-loja.js · Planos e pacotes (meta de assinantes) · Loja (pedidos da
   vitrine) · Avisos no celular · QR Code de check-in · "Usar pacote" na agenda
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, numBR, dataBR, dataLonga, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio, abas } = V15;
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const diaIso = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const chip = (t, c) => `<span class="v15-chip ${c || ''}">${t}</span>`;
const v = id => (document.getElementById(id) || {}).value;
const marcado = id => !!(document.getElementById(id) || {}).checked;
const BASE = () => location.origin + location.pathname.replace(/[^/]*$/, '');
const FREQ = [['livre', 'Livre (sem limite)'], ['semanal', 'Semanal (1 por semana)'], ['quinzenal', 'Quinzenal (1 a cada 15 dias)'], ['mensal', 'Mensal (1 por mês)']];
let PM = null, VT = null;

/* ───────── PLANOS E PACOTES ───────── */
TELAS.planosmais = (p = {}) => tela('Planos e pacotes', () => rpc('planosmais_painel'), d => {
  PM = d; const aba = p.aba || 'meta', a = d.ajustes;
  const pct = d.clientes_ativos ? Math.round(d.assinantes / d.clientes_ativos * 100) : 0, falta = Math.max(Math.ceil(d.clientes_ativos * a.meta / 100) - d.assinantes, 0);
  const pend = d.pacotes.filter(x => x.status === 'aguardando').length + d.atendimentos_app.length;
  return `<div class="section-header"><h2>Planos e pacotes</h2></div>
  ${abas('planosmais', aba, [['meta', 'Meta de assinantes'], ['pacotes', 'Pacotes pré-pagos', pend || ''], ['ajustes', 'Ligar no app']])}
  ${aba === 'meta' ? `
  <div class="section-box v16-meta"><div><small>Clientes que vieram nos últimos 60 dias e estão no plano</small>
    <b>${pct}%</b><span>${d.assinantes} assinante(s) de ${d.clientes_ativos} cliente(s) ativo(s) · meta ${a.meta}%</span></div>
    <div class="v16-meta-barra"><i style="width:${Math.min(pct, 100)}%"></i><em style="left:${a.meta}%" title="Meta"></em></div>
    <p class="text-sm">${falta ? `Faltam <b>${falta}</b> assinante(s) para a meta. Comece pelos clientes abaixo: eles já vêm com frequência.` : 'Meta batida! Glória a Deus.'}</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-gem"></i> Planos e frequência</div>
    <p class="text-sm text-muted mb-16">A frequência aparece no app ("1 corte a cada 15 dias") e ajusta os cortes por mês. Preço e período de pagamento ficam em Cadastros → Planos.</p>
    ${d.planos.map(x => `<div class="v15-rank"><div><strong>${esc(x.nome)} ${x.ativo ? '' : chip('Oculto')}</strong><small>${moeda(x.preco)}/mês · ${x.assinantes} assinante(s)</small></div>
      <div class="v15-plano-acoes"><select aria-label="Frequência de ${esc(x.nome)}" onchange="LJ.freq('${x.id}',this)">${FREQ.map(([k, t]) => `<option value="${k}" ${x.frequencia === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn-topo" onclick="CAD.abrirPlano('${x.id}')"><i class="bi bi-pencil"></i></button></div></div>`).join('') || vazio('Cadastre os planos em Cadastros → Planos.')}
    <button class="btn-topo" style="margin-top:8px" onclick="CAD.abrirPlano()"><i class="bi bi-plus-lg"></i> Novo plano</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-person-check"></i> Quem já devia estar no plano</div>
    <p class="text-sm text-muted mb-16">Vieram 2 vezes ou mais nos últimos 60 dias e ainda não assinam.</p>
    ${d.candidatos.map(c => { const mes = c.gasto / 2, pl = [...d.planos].filter(x => x.ativo).sort((a, b) => a.preco - b.preco).find(x => x.preco < mes);
      const msg = `Oi, ${primeiro(c.nome)}! Vi que você vem com frequência aqui na barbearia 🙏 No ${pl ? pl.nome + ' você pagaria ' + moeda(pl.preco) + ' por mês' : 'nosso plano você economiza'}${pl ? ' em vez de uns ' + moeda(mes) : ''} e ainda garante seu horário. Quer que eu te explique?`;
      return `<div class="v15-rank"><div><strong>${esc(c.nome)} ${wa(c.whatsapp, msg)}</strong><small>${c.visitas} visita(s) · gastou ${moeda(c.gasto)} em 60 dias${pl ? ` · economizaria ${moeda(mes - pl.preco)}/mês` : ''}</small></div></div>`; }).join('') || vazio('Ninguém por enquanto.')}</div>`
  : aba === 'pacotes' ? `
  <div class="section-header" style="margin-top:0"><span></span><div class="v15-plano-acoes"><button class="btn-topo" onclick="LJ.modelo()"><i class="bi bi-plus-lg"></i> Novo pacote</button>
    <button class="btn-topo primario" onclick="LJ.vender()"><i class="bi bi-cart-check"></i> Vender no balcão</button></div></div>
  ${a.pacotes ? '' : '<div class="section-box v15-explica"><i class="bi bi-info-circle"></i><div>Pacotes estão desligados no app. Ligue na aba "Ligar no app".</div></div>'}
  ${d.atendimentos_app.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-qr-code"></i> Atendimentos pagos no Pix pelo app (conferir)</div>
    ${d.atendimentos_app.map(x => `<div class="v15-rank"><div><strong>${esc(x.cliente || '')}</strong><small>${esc(x.servico)} · ${esc(dataLonga(diaIso(x.inicio)))} ${hora(x.inicio)} · ${moeda(x.valor)}</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="LJ.confirmar('atendimento','${x.id}',this)"><i class="bi bi-check2"></i> Recebi o Pix</button></div></div>`).join('')}</div>` : ''}
  <div class="section-box"><div class="box-tit"><i class="bi bi-ticket-perforated"></i> Pacotes à venda</div>
    ${d.modelos.map(m => `<div class="v15-rank"><div><strong>${esc(m.nome)} ${m.ativo ? '' : chip('Oculto')}</strong><small>${m.quantidade} uso(s) · ${moeda(m.preco)} (${moeda(m.preco / m.quantidade)} cada) · validade ${m.validade_dias} dias</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="LJ.modelo('${m.id}')"><i class="bi bi-pencil"></i> Editar</button></div></div>`).join('') || vazio('Crie o primeiro. Ex.: "5 cortes" por R$ 200, validade de 90 dias.')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Pacotes dos clientes</div>
    ${d.pacotes.map(x => `<div class="v15-rank"><div><strong>${esc(x.cliente)} ${wa(x.whatsapp, `Oi, ${primeiro(x.cliente)}! `)}</strong>
      <small>${esc(x.nome)} · ${moeda(x.valor)} · ${x.status === 'ativo' ? `restam <b>${x.quantidade - x.usados}</b> de ${x.quantidade} · até ${dataBR(x.validade)}` : ''}</small>
      <small>${x.status === 'aguardando' ? chip(x.informado ? 'Pix informado: conferir' : 'Aguardando pagamento', 'ouro') : x.status === 'ativo' ? chip('Ativo', 'verde') : chip({ esgotado: 'Todos usados', vencido: 'Vencido', cancelado: 'Cancelado' }[x.status])}</small></div>
      ${x.status === 'aguardando' ? `<div class="v15-plano-acoes"><button class="btn-topo primario" onclick="LJ.confirmar('pacote','${x.id}',this)"><i class="bi bi-check2"></i> Recebi o Pix</button>
        <button class="btn-topo" onclick="LJ.cancelarPacote('${x.id}',this)">Cancelar</button></div>` : ''}</div>`).join('') || vazio('Nenhum pacote vendido ainda.')}
    <p class="text-sm text-muted" style="margin-top:8px">Para usar: na agenda, abra o horário do cliente e toque em <b>Usar pacote</b>. O atendimento já fica pago.</p></div>`
  : `
  <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> O que aparece no app do cliente</div>
    <label class="v15-check"><input type="checkbox" id="pmPac" ${a.pacotes ? 'checked' : ''}> Pacotes pré-pagos (na aba Planos)</label>
    <label class="v15-check"><input type="checkbox" id="pmVit" ${a.vitrine ? 'checked' : ''}> Loja de produtos (aba Loja, retirada no balcão)</label>
    <label class="v15-check"><input type="checkbox" id="pmApp" ${a.pagar_app ? 'checked' : ''}> Pagar o atendimento pelo app (Pix${a.cartao ? ' ou cartão pelo Asaas' : '; cartão quando o Asaas estiver ligado'})</label>
    <div class="campo" style="max-width:260px;margin-top:10px"><label for="pmMeta">Meta de clientes no plano (%)</label><input id="pmMeta" inputmode="numeric" value="${a.meta}"></div>
    <button class="btn-topo primario" onclick="LJ.salvar(this)"><i class="bi bi-check2"></i> Salvar</button></div>`}`;
});

/* ───────── LOJA (pedidos da vitrine) ───────── */
const ST = { novo: ['Novo: aceitar', 'ouro'], aceito: ['Aceito', ''], separado: ['Separado', ''], saiu: ['Saiu para entrega', 'ouro'], entregue: ['Retirado', 'verde'], cancelado: ['Cancelado', ''] };
TELAS.vitrine = (p = {}) => tela('Loja', () => rpc('vitrine_painel'), d => {
  VT = d; const aba = p.aba || 'pedidos', abertos = d.pedidos.filter(x => ['novo', 'aceito', 'separado', 'saiu'].includes(x.status)), EN = d.entrega || {};
  return `<div class="section-header"><h2>Loja</h2>${d.admin ? `<label class="v15-check" style="margin:0"><input type="checkbox" ${d.ativo ? 'checked' : ''} onchange="LJ.liga('vitrine',this.checked)"> Loja aberta no app</label>` : ''}</div>
  ${abas('vitrine', aba, [['pedidos', 'Pedidos', abertos.length || ''], ['produtos', 'Produtos na vitrine'], ['entrega', 'Entrega e retirada']])}
  ${aba === 'pedidos' ? `<div class="section-box">${d.pedidos.map(x => `<div class="v15-emerg"><div class="v15-emerg-quando"><b>${moeda(x.total).replace('R$', '').trim()}</b><span>${esc(dataBR(diaIso(x.criado_em)))}</span></div>
    <div class="v15-emerg-tx"><span class="v15-assin-tags">${chip(x.status === 'entregue' && x.entrega === 'entrega' ? 'Entregue' : ST[x.status][0], ST[x.status][1])}${chip(x.entrega === 'entrega' ? '🛵 Entrega · ' + esc(x.cidade || '') + (x.dia ? ' · ' + new Date(x.dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '') : '🏪 Retirada', x.entrega === 'entrega' && x.dia && ['novo','aceito','separado'].includes(x.status) ? 'ouro' : '')}${x.pago ? chip('Pago', 'verde') : x.informado ? chip('Pix informado: conferir', 'ouro') : chip(x.pagamento === 'balcao' ? (x.entrega === 'entrega' ? 'Paga na entrega' : 'Paga na retirada') : 'Aguardando pagamento')}</span>
      <strong>${esc(x.cliente || 'Cliente')} ${wa(x.whatsapp, `Oi, ${primeiro(x.cliente)}! Seu pedido está separado. Pode retirar quando quiser 🙏`)}</strong>
      <p>${x.itens.map(i => `${i.qtd}x ${esc(i.nome)}`).join(' · ')}${num(x.taxa) ? ` · entrega ${moeda(x.taxa)}` : ''}</p>${x.obs ? `<p class="text-muted">“${esc(x.obs)}”</p>` : ''}
      ${x.entrega === 'entrega' && x.endereco ? `<p><i class="bi bi-geo-alt"></i> ${esc(x.endereco)} · ${esc(x.cidade || '')} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.endereco + ', ' + (x.cidade || '') + ' - SP')}" target="_blank" rel="noopener">mapa</a></p>` : ''}
      ${['novo', 'aceito', 'separado', 'saiu'].includes(x.status) ? `<div class="v15-plano-acoes">
        ${x.status === 'novo' ? `<button class="btn-topo primario" onclick="LJ.pedido('${x.id}','aceito',this)"><i class="bi bi-hand-thumbs-up"></i> Aceitar pedido</button>` : ''}
        ${x.status === 'aceito' ? `<button class="btn-topo primario" onclick="LJ.pedido('${x.id}','separado',this)"><i class="bi bi-box-seam"></i> ${x.entrega === 'entrega' ? 'Separado' : 'Pronto para retirar'}</button>` : ''}
        ${x.entrega === 'entrega' && ['aceito', 'separado'].includes(x.status) ? `<button class="btn-topo ${x.status === 'separado' ? 'primario' : ''}" onclick="LJ.pedido('${x.id}','saiu',this)"><i class="bi bi-truck"></i> Saiu para entrega</button>` : ''}
        ${!x.pago && x.informado ? `<button class="btn-topo" onclick="LJ.confirmar('pedido','${x.id}',this)"><i class="bi bi-check2"></i> Recebi o Pix</button>` : ''}
        ${x.status !== 'novo' && (x.entrega !== 'entrega' || x.status === 'saiu') ? `<button class="btn-topo primario" onclick="LJ.entregar('${x.id}')"><i class="bi bi-bag-check"></i> ${x.entrega === 'entrega' ? 'Entregue' : 'Retirou'}</button>` : ''}
        <button class="btn-topo" onclick="LJ.pedido('${x.id}','cancelado',this)">Cancelar</button></div>` : ''}</div></div>`).join('') || vazio(d.ativo ? 'Nenhum pedido ainda.' : 'Abra a loja no app para receber pedidos.')}</div>`
  : aba === 'entrega' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-truck"></i> Como o cliente recebe</div>
    <label class="v15-check"><input type="checkbox" id="enRet" ${EN.retirada !== false ? 'checked' : ''}> Retirar na barbearia</label>
    <label class="v15-check"><input type="checkbox" id="enAt" ${EN.ativo ? 'checked' : ''}> Entregar em casa</label>
    <p class="text-sm text-muted" style="margin:8px 0">Cidades, taxa e prazo da entrega (deixe a taxa 0 para entregar de graça):</p>
    <div id="enCids">${(EN.cidades || []).concat([{}]).map(c => `<div class="v20-cidbox"><div class="campo-row v20-cid"><div class="campo"><label>Cidade</label><input class="enC" maxlength="40" value="${esc(c.cidade || '')}" placeholder="nova cidade"></div>
      <div class="campo"><label>Taxa (R$)</label><input class="enT" inputmode="decimal" value="${c.taxa != null ? String(c.taxa).replace('.', ',') : ''}"></div>
      <div class="campo"><label>Observação</label><input class="enP" maxlength="40" value="${esc(c.prazo || '')}" placeholder="ex.: entrega à tarde"></div></div>
      <div class="v20-dias"><span class="text-sm text-muted">Dias de entrega:</span>${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((n, i) => `<label><input type="checkbox" class="enD" value="${i}" ${!c.dias || !c.dias.length ? (c.cidade ? 'checked' : (i ? 'checked' : '')) : c.dias.includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div></div>`).join('')}</div>
    <div class="campo-row"><div class="campo"><label for="enG">Entrega grátis acima de (R$)</label><input id="enG" inputmode="decimal" value="${EN.gratis_acima != null ? String(EN.gratis_acima).replace('.', ',') : ''}" placeholder="vazio = sempre cobra"></div>
      <div class="campo"><label for="enM">Pedido mínimo para entrega (R$)</label><input id="enM" inputmode="decimal" value="${String(num(EN.minimo)).replace('.', ',')}"></div></div>
    <div class="campo" style="max-width:320px"><label for="enCorte">Entrega no mesmo dia só para pedidos até (hora)</label><input id="enCorte" inputmode="numeric" maxlength="2" value="${EN.corte ?? ''}" placeholder="vazio = qualquer hora"><small class="text-muted">Ex.: 15 = pedido depois das 15h vai para o próximo dia de entrega.</small></div>
    <div class="campo"><label for="enA">Aviso para o cliente (opcional)</label><input id="enA" maxlength="200" value="${esc(EN.aviso || '')}" placeholder="Ex.: entregamos de segunda a sábado, das 10h às 18h"></div>
    <button class="btn-modal primario" style="max-width:260px" id="enOk" onclick="LJ.salvarEntrega()"><i class="bi bi-check2"></i> Salvar</button></div>`
  : `<div class="section-box"><p class="text-sm text-muted mb-16">Aparecem no app os produtos ativos com preço de venda. Foto, preço e estoque ficam em Estoque.</p>
    ${d.produtos.map(x => `<div class="v15-rank"><div><strong>${esc(x.nome)}</strong><small>${moeda(x.preco)} · estoque ${num(x.estoque)}${x.foto ? '' : ' · sem foto'}${num(x.preco) > 0 ? '' : ' · sem preço de venda'}</small></div>
      <label class="v15-check" style="margin:0"><input type="checkbox" ${x.vitrine ? 'checked' : ''} ${d.admin ? '' : 'disabled'} onchange="LJ.produto('${x.id}',this.checked)"> Na vitrine</label></div>`).join('') || vazio('Cadastre produtos em Estoque.')}</div>`}`;
});

/* ───────── AVISOS NO CELULAR ───────── */
const funcao = (nome, corpo) => fetch(CONFIG.SUPABASE_URL + '/functions/v1/' + nome, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON }, body: JSON.stringify(corpo) })
  .then(r => r.status === 404 ? { erro: 'nao_publicada' } : r.json()).catch(() => ({ erro: 'sem_conexao' }));
TELAS.avisos = () => tela('Avisos no celular', async () => Object.assign(await rpc('avisos_painel'), { chave: await funcao('avisar', { acao: 'chave' }) }), d => {
  const ok = d.chave && d.chave.chave, pub = d.chave && d.chave.erro === 'nao_publicada';
  const perm = 'Notification' in window ? Notification.permission : 'sem';
  return `<div class="section-header"><h2>Avisos no celular</h2></div>
  <div class="v14-kpis">${kpi('Situação', ok ? 'Ligado' : pub ? 'Falta publicar' : 'Falta configurar', ok ? 'chaves no Supabase' : 'veja os passos abaixo', ok ? 'destaque' : '')}
    ${kpi('Clientes com aviso', d.clientes_com_aviso, 'ativaram no app')}${kpi('Enviados (7 dias)', d.enviados_7d, d.pendentes ? d.pendentes + ' na fila' : 'fila em dia')}
    ${kpi('Equipe com aviso', d.equipe_com_aviso, 'novos agendamentos e chegadas')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-bell"></i> O que o cliente recebe</div>
    <label class="v15-check"><input type="checkbox" id="avL24" ${d.lembrete_24h ? 'checked' : ''} onchange="LJ.lembrete()"> Lembrete 1 dia antes, com o link para confirmar</label>
    <label class="v15-check"><input type="checkbox" id="avL2" ${d.lembrete_2h ? 'checked' : ''} onchange="LJ.lembrete()"> Lembrete 2 horas antes</label>
    <p class="text-sm text-muted">Também: vaga aberta na lista de espera, pagamento confirmado, vale e pacote liberados, pedido da loja separado, orçamento de evento.
      É de graça: não usa WhatsApp. O cliente ativa em Minha conta (no iPhone, depois de instalar o app na tela de início).</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-phone-vibrate"></i> Este aparelho (equipe)</div>
    <p class="text-sm text-muted mb-16">Receba no celular os agendamentos novos, chegadas, desmarcações e Pix para conferir.</p>
    ${perm === 'granted' ? '<p class="text-sm verde mb-16"><i class="bi bi-check2-circle"></i> Notificações permitidas neste aparelho.</p>' : ''}
    <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="LJ.ativarEquipe(this)" ${ok ? '' : 'disabled'}><i class="bi bi-bell"></i> Ativar neste aparelho</button>
      <button class="btn-topo" onclick="LJ.enviarAgora(this)" ${ok ? '' : 'disabled'}><i class="bi bi-send"></i> Enviar a fila agora</button></div></div>
  ${ok ? '' : `<div class="section-box"><div class="box-tit"><i class="bi bi-key"></i> Ligar os avisos (uma vez)</div>
    <ol class="text-sm v16-passos"><li>Toque em <b>Gerar chaves</b>. Aparecem duas chaves: copie e cole direto no Supabase (não mande por WhatsApp).</li>
      <li>Supabase → Edge Functions → Secrets: <code>VAPID_PUBLICA</code>, <code>VAPID_PRIVADA</code> e <code>VAPID_EMAIL</code> (ex.: mailto:seuemail@gmail.com).</li>
      <li>Publique a função <b>avisar</b> com "Verify JWT" desligado.</li>
      <li>Para os lembretes saírem sozinhos 24h por dia: Database → Extensions → ligue <b>pg_cron</b> e <b>pg_net</b> e rode o SQL da versão 18 de novo.</li></ol>
    <button class="btn-topo primario" onclick="LJ.gerarChaves(this)"><i class="bi bi-key"></i> Gerar chaves</button><div id="avChaves"></div></div>`}
  <div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Últimos avisos</div>
    ${d.ultimos.map(x => `<div class="v15-rank"><div><strong>${esc(x.titulo)}</strong><small>${esc(x.texto)}</small></div>
      <div class="v15-rank-v">${x.enviado_em ? chip('Enviado ' + hora(x.enviado_em), 'verde') : x.erro ? chip('Não entregue', 'vermelho') : chip('Na fila', 'ouro')}</div></div>`).join('') || vazio('Nenhum aviso ainda.')}</div>`;
});

/* ───────── QR CODE DE CHECK-IN ───────── */
TELAS.checkin = () => {
  const link = BASE() + 'agendar.html?checkin=1', qr = window.PIX && window.qrcode ? PIX.qrSvg(link) : '';
  const nome = (window.BARBEARIA && window.BARBEARIA.nome) || 'Thiago Prado Barbearia';
  return `<div class="section-header"><h2>QR Code de check-in</h2><button class="btn-topo primario" onclick="LJ.imprimirQR()"><i class="bi bi-printer"></i> Imprimir</button></div>
  <p class="text-sm text-muted mb-16">Coloque na recepção. O cliente aponta a câmera, o app abre e avisa que ele chegou (aparece no painel e no celular do barbeiro).</p>
  <div class="v16-cartaz" id="cartazQR"><small>Chegou?</small><h3>Faça seu check-in</h3><div class="v16-qr">${qr || '<p>QR indisponível</p>'}</div>
    <p>Aponte a câmera do celular</p><b>${esc(nome)}</b></div>
  <p class="text-sm text-muted" style="margin-top:10px">Endereço do QR: <code>${esc(link)}</code></p>`;
};

/* ───────── ações ───────── */
const LJ = window.LJ = {
  async freq(id, sel){ await acao('planosmais_salvar', { p: { frequencia: { plano: id, valor: sel.value } } }, null, 'Frequência salva. Já aparece no app.'); },
  async salvar(btn){ if (await acao('planosmais_salvar', { p: { pacotes: marcado('pmPac'), vitrine: marcado('pmVit'), pagar_app: marcado('pmApp'), meta: v('pmMeta') } }, btn, 'Salvo. Já vale no app.')) navegar('planosmais', { aba: 'ajustes' }); },
  async liga(campo, val){ await acao('planosmais_salvar', { p: { [campo]: val } }, null, val ? 'Loja aberta no app.' : 'Loja fechada no app.'); },
  modelo(id){
    const m = id ? PM.modelos.find(x => x.id === id) : { quantidade: 5, validade_dias: 90, ativo: true, servicos_ids: [] };
    janela(`<i class="bi bi-ticket-perforated"></i> ${id ? 'Editar pacote' : 'Novo pacote'}`, `
      <div class="campo"><label for="pkN">Nome</label><input id="pkN" maxlength="60" value="${esc(m.nome || '')}" placeholder="Ex.: 5 cortes"></div>
      <div class="campo-row"><div class="campo"><label for="pkQ">Quantidade de usos</label><input id="pkQ" inputmode="numeric" value="${m.quantidade}"></div>
        <div class="campo"><label for="pkP">Preço total (R$)</label><input id="pkP" inputmode="decimal" value="${m.preco ? String(m.preco).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="pkV">Validade (dias)</label><input id="pkV" inputmode="numeric" value="${m.validade_dias}"></div></div>
      <div class="campo"><label>Vale para (nenhum marcado = qualquer serviço)</label><div class="v16-servs">${PM.servicos.map(s => `<label class="v15-check"><input type="checkbox" class="pkS" value="${s.id}" ${(m.servicos_ids || []).includes(s.id) ? 'checked' : ''}> ${esc(s.nome)} <small>${moeda(s.preco)}</small></label>`).join('')}</div></div>
      <div class="campo"><label for="pkD">Descrição (opcional)</label><input id="pkD" maxlength="150" value="${esc(m.descricao || '')}"></div>
      ${id ? `<label class="v15-check"><input type="checkbox" id="pkA" ${m.ativo ? 'checked' : ''}> À venda no app</label>` : ''}
      <button class="btn-modal primario" id="pkOk" onclick="LJ.salvarModelo(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarModelo(id){
    const r = await acao('pacote_modelo_salvar', { p: { id, nome: v('pkN'), quantidade: v('pkQ'), preco: String(numBR(v('pkP') || '0')), validade: v('pkV'), descricao: v('pkD'),
      servicos: [...document.querySelectorAll('.pkS:checked')].map(i => i.value), ativo: id ? marcado('pkA') : true } }, document.getElementById('pkOk'), 'Pacote salvo.');
    if (r) { fechar(); navegar('planosmais', { aba: 'pacotes' }); }
  },
  vender(){
    if (!PM.modelos.length) return DB.toast('Crie um pacote primeiro.', 'aviso');
    janela('<i class="bi bi-cart-check"></i> Vender pacote no balcão', `
      <div class="campo"><label for="vdM">Pacote</label><select id="vdM">${PM.modelos.filter(m => m.ativo).map(m => `<option value="${m.id}">${esc(m.nome)} · ${moeda(m.preco)}</option>`).join('')}</select></div>
      <div class="campo-row"><div class="campo"><label for="vdW">WhatsApp do cliente</label><input id="vdW" inputmode="tel" maxlength="16"></div>
        <div class="campo"><label for="vdN">Nome (se for cliente novo)</label><input id="vdN" maxlength="80"></div></div>
      <div class="campo"><label for="vdF">Pagou com</label><select id="vdF"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option></select></div>
      <button class="btn-modal primario" id="vdOk" onclick="LJ.venderOk()"><i class="bi bi-check2"></i> Vender e lançar no Financeiro</button>`);
  },
  async venderOk(){ if (await acao('pacote_vender', { p_modelo: v('vdM'), p_whatsapp: v('vdW'), p_nome: v('vdN'), p_forma: v('vdF') }, document.getElementById('vdOk'), 'Pacote vendido e ativo.')) { fechar(); navegar('planosmais', { aba: 'pacotes' }); } },
  async confirmar(tipo, id, btn){ if (await acao('pagamento_confirmar', { p_tipo: tipo, p_id: id }, btn, 'Pagamento confirmado e lançado no Financeiro.')) navegar(tipo === 'pedido' ? 'vitrine' : 'planosmais', tipo === 'pedido' ? {} : { aba: 'pacotes' }); },
  async cancelarPacote(id, btn){ if (await acao('pacote_cancelar', { p_id: id }, btn, 'Pacote cancelado.')) navegar('planosmais', { aba: 'pacotes' }); },
  async pedido(id, st, btn){ if (await acao('pedido_status', { p_id: id, p_status: st }, btn, st === 'aceito' ? 'Aceito: o cliente vê no app e recebe o aviso.' : st === 'separado' ? 'Separado: o cliente recebe o aviso.' : st === 'saiu' ? 'Saiu para entrega: o cliente recebe o aviso.' : 'Pedido cancelado.')) navegar('vitrine'); },
  async salvarEntrega(){
    const cidades = [...document.querySelectorAll('.v20-cidbox')].map(l => ({ cidade: l.querySelector('.enC').value, taxa: String(numBR(l.querySelector('.enT').value || '0')), prazo: l.querySelector('.enP').value,
      dias: [...l.querySelectorAll('.enD')].filter(c => c.checked).map(c => Number(c.value)) })).filter(c => c.cidade.trim());
    if (cidades.some(c => !c.dias.length)) return DB.toast('Marque pelo menos um dia de entrega em cada cidade.', 'aviso');
    if (await acao('entrega_salvar', { p: { ativo: marcado('enAt'), retirada: marcado('enRet'), cidades, gratis_acima: document.getElementById('enG').value ? String(numBR(document.getElementById('enG').value)) : '',
      minimo: String(numBR(document.getElementById('enM').value || '0')), corte: document.getElementById('enCorte').value.replace(/\D/g, ''), aviso: document.getElementById('enA').value } }, document.getElementById('enOk'), 'Entrega salva.')) navegar('vitrine', { aba: 'entrega' });
  },
  entregar(id){
    const x = VT.pedidos.find(p => p.id === id);
    if (x.pago) return LJ.entregue(id, null);
    janela('<i class="bi bi-bag-check"></i> Retirada', `<p class="text-sm" style="margin-bottom:10px">${esc(x.cliente || '')} · ${moeda(x.total)}</p>
      <div class="campo"><label for="etF">Como pagou</label><select id="etF"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option></select></div>
      <button class="btn-modal primario" id="etOk" onclick="LJ.entregue('${id}',document.getElementById('etF').value)"><i class="bi bi-check2"></i> Confirmar retirada</button>`);
  },
  async entregue(id, forma){ if (await acao('pedido_status', { p_id: id, p_status: 'entregue', p_forma: forma }, document.getElementById('etOk'), 'Pronto: baixou do estoque e entrou no Financeiro.')) { fechar(); navegar('vitrine'); } },
  async produto(id, val){ await acao('produto_vitrine', { p_id: id, p_vitrine: val }, null, val ? 'Na vitrine.' : 'Saiu da vitrine.'); },
  async lembrete(){ await acao('planosmais_salvar', { p: { lembrete_24h: marcado('avL24'), lembrete_2h: marcado('avL2') } }, null, 'Salvo.'); },
  async gerarChaves(btn){
    btn.disabled = true;
    const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64(await crypto.subtle.exportKey('raw', par.publicKey)), priv = (await crypto.subtle.exportKey('jwk', par.privateKey)).d;
    document.getElementById('avChaves').innerHTML = `<div class="v16-chaves"><p class="text-sm"><b>Copie cada uma e cole no Supabase agora.</b> Elas não ficam salvas aqui; se fechar, é só gerar de novo.</p>
      <label>VAPID_PUBLICA</label><div><code id="kPub">${pub}</code><button class="btn-topo" onclick="navigator.clipboard.writeText(document.getElementById('kPub').textContent).then(()=>DB.toast('Copiada','sucesso'))"><i class="bi bi-copy"></i></button></div>
      <label>VAPID_PRIVADA</label><div><code id="kPriv">${priv}</code><button class="btn-topo" onclick="navigator.clipboard.writeText(document.getElementById('kPriv').textContent).then(()=>DB.toast('Copiada','sucesso'))"><i class="bi bi-copy"></i></button></div></div>`;
  },
  async ativarEquipe(btn){
    try {
      btn.disabled = true;
      const k = await funcao('avisar', { acao: 'chave' }); if (!k.chave) throw new Error('Configure as chaves primeiro.');
      if (await Notification.requestPermission() !== 'granted') throw new Error('Permita as notificações no navegador.');
      const reg = await navigator.serviceWorker.register('sw-avisos.js'); await navigator.serviceWorker.ready;
      const raw = atob((k.chave + '='.repeat((4 - k.chave.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
      const sub = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from([...raw].map(c => c.charCodeAt(0))) })).toJSON();
      if (await acao('painel_push_inscrever', { p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth }, null, 'Pronto! Este aparelho vai receber os avisos.')) { await funcao('avisar', { acao: 'enviar' }); navegar('avisos'); }
    } catch(e){ DB.toast(e.message, 'erro', 6000); btn.disabled = false; }
  },
  async enviarAgora(btn){ btn.disabled = true; const r = await funcao('avisar', { acao: 'enviar' }); DB.toast(r.erro ? 'Não deu: ' + r.erro : `Enviados: ${r.enviados || 0}`, r.erro ? 'erro' : 'sucesso'); navegar('avisos'); },
  imprimirQR(){
    const w = window.open('', '_blank'); if (!w) return DB.toast('Libere as janelas para imprimir.', 'aviso');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Check-in</title><style>
      body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:95vh;margin:0}
      .c{text-align:center;border:3px solid #111;border-radius:24px;padding:40px 48px;max-width:420px}
      small{letter-spacing:.2em;text-transform:uppercase;color:#8a6d1f;font-weight:700}h3{font-size:34px;margin:8px 0 18px}
      svg{width:300px;height:300px}p{font-size:18px}b{font-size:16px;letter-spacing:.1em;text-transform:uppercase}</style></head>
      <body><div class="c">${document.getElementById('cartazQR').innerHTML}</div><script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  },
};

/* ───────── "Usar pacote" no horário da agenda ───────── */
new MutationObserver(() => {
  document.querySelectorAll('#modal-ag-real [onclick*="AGENDA_REAL.concluir"]').forEach(async b => {
    if (b.dataset.v18) return; b.dataset.v18 = '1';
    const id = (b.getAttribute('onclick').match(/'([^']+)'/) || [])[1]; if (!id) return;
    try {
      const r = await rpc('pacote_do_horario', { p_ag: id });
      if (r && r.pacote) b.insertAdjacentHTML('beforebegin', `<button class="btn-modal secundario" style="margin-bottom:8px;border-color:var(--accent)" onclick="LJ.usarPacote('${id}',this)"><i class="bi bi-ticket-perforated"></i> Usar pacote ${esc(r.pacote.nome)} (restam ${r.pacote.restam})</button>`);
    } catch(_){}
  });
}).observe(document.body, { childList: true, subtree: true });
LJ.usarPacote = async (id, btn) => {
  const r = await acao('pacote_usar', { p_ag: id }, btn);
  if (r) { DB.toast(`Pacote usado. Restam ${r.restam}. O atendimento já está pago.`, 'sucesso', 6000); fecharModal('modal-ag-real'); if (window.agendaInvalidar) agendaInvalidar(); navegar('agenda'); }
};

/* envia os avisos da fila enquanto o painel estiver aberto (além do agendamento automático) */
if (!CONFIG.MODO_DEMO) setInterval(() => { if (!document.hidden) funcao('avisar', { acao: 'enviar' }); }, 120000);

Object.assign(TITULOS, { planosmais: 'Planos e pacotes', vitrine: 'Loja', avisos: 'Avisos no celular', checkin: 'QR de check-in' });
})();
