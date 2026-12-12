/* ═══════════════════════════════════════════════
   v16-pacote.js · Lista de espera · Sinais e faltas · Eventos e noivos ·
   Vale-presente · Níveis e indicação · Avaliações · Tempo real ·
   Regras da agenda · Meu plano · avisos do painel
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, num, numBR, dataBR, dataLonga, primeiro, rpc, acao, tela, janela, fechar, kpi, wa, vazio, abas } = V15;
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PER = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', qualquer: 'Qualquer horário' };
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const diaIso = iso => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const quando = iso => `${dataLonga(diaIso(iso))} às ${hora(iso)}`;
const estrelas = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
const chip = (t, c) => `<span class="v15-chip ${c || ''}">${t}</span>`;
const v = id => (document.getElementById(id) || {}).value;
const marcado = id => !!(document.getElementById(id) || {}).checked;
const LINK_APP = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'agendar.html';
let S = {};

/* ───────── LISTA DE ESPERA ───────── */
TELAS.espera = () => tela('Lista de espera', () => rpc('espera_painel'), d => {
  S.espera = d;
  const av = d.itens.filter(x => x.status === 'avisado' && !x.preenchida), at = d.itens.filter(x => x.status === 'ativo');
  const dias = [...new Set(d.itens.map(x => x.data))];
  const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const opB = (d.profs || []).map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join('');
  // para cada horário livre já avisado, o botão "Chamar o próximo" aparece uma vez só
  const vagasVistas = new Set();
  return `<div class="section-header"><h2>Lista de espera</h2>
      <button class="btn-topo primario" onclick="PAC.colocarEspera()"><i class="bi bi-person-plus"></i> Colocar na lista</button></div>
  ${d.ativo ? '' : `<div class="section-box v15-explica"><i class="bi bi-info-circle"></i><div>Está desligada no app. Ligue em <a href="#" onclick="event.preventDefault();navegar('regras')">Configurar → Regras da agenda</a>.</div></div>`}
  <div class="v14-kpis">${kpi('Abriu vaga', av.length, av.length ? 'avise ou chame o próximo' : 'nenhuma agora', av.length ? 'destaque' : '')}
    ${kpi('Esperando', at.length, 'quando alguém cancelar, aparece aqui')}</div>

  <div class="section-box"><div class="box-tit"><i class="bi bi-lightning-charge"></i> Surgiu um horário</div>
    <p class="text-sm text-muted" style="margin-bottom:8px">Alguém desmarcou fora do sistema ou vagou um encaixe? Informe o horário livre e chame a fila.</p>
    <div class="campo-row">
      <div class="campo"><label for="esData">Dia</label><input type="date" id="esData" min="${hoje}" value="${hoje}"></div>
      <div class="campo"><label for="esHora">Hora</label><input type="time" id="esHora" value="09:00"></div>
      <div class="campo"><label for="esBarb">Barbeiro</label><select id="esBarb"><option value="">Qualquer</option>${opB}</select></div></div>
    <div class="v15-plano-acoes">
      <button class="btn-topo primario" onclick="PAC.chamar('proximo',this)"><i class="bi bi-person-check"></i> Chamar o próximo</button>
      <button class="btn-topo" onclick="PAC.chamar('todos',this)"><i class="bi bi-megaphone"></i> Avisar todos</button></div></div>

  <div class="section-box"><div class="box-tit"><i class="bi bi-gear"></i> Quando alguém cancelar pelo app</div>
    <label class="v15-check"><input type="radio" name="esModo" ${d.modo !== 'primeiro' ? 'checked' : ''} onchange="PAC.modoEspera('todos')"> Avisar todos de uma vez (quem tocar primeiro leva o horário)</label>
    <label class="v15-check"><input type="radio" name="esModo" ${d.modo === 'primeiro' ? 'checked' : ''} onchange="PAC.modoEspera('primeiro')"> Avisar só o primeiro da fila (depois você chama o próximo)</label></div>

  ${dias.map(dia => `<div class="section-box"><div class="box-tit"><i class="bi bi-calendar-event"></i> ${esc(dataLonga(dia))}</div>
    ${d.itens.filter(x => x.data === dia).map(x => {
      const chave = x.status === 'avisado' ? x.data + '|' + x.vaga + '|' + (x.vaga_barbeiro_id || '') : null;
      const mostraProx = chave && !x.preenchida && !vagasVistas.has(chave) && vagasVistas.add(chave);
      const msg = x.status === 'avisado'
        ? `Oi, ${primeiro(x.cliente)}! Abriu um horário ${dataLonga(x.data)} às ${x.vaga}${x.vaga_barbeiro ? ' com ' + x.vaga_barbeiro : ''}. Quer que eu marque pra você?`
        : `Oi, ${primeiro(x.cliente)}! Você está na nossa lista de espera para ${dataLonga(x.data)}. Assim que abrir um horário eu te aviso.`;
      return `<div class="v15-rank"><div><strong>${esc(x.cliente)} ${wa(x.whatsapp, msg)}</strong>
        <small>${PER[x.periodo]}${x.servico ? ' · ' + esc(x.servico) : ''}${x.barbeiro ? ' · com ' + esc(primeiro(x.barbeiro)) : ''}</small>
        ${x.status === 'avisado' ? (x.preenchida ? '<small><b>Esse horário já foi preenchido</b></small>' : `<small class="verde"><b>Abriu vaga às ${esc(x.vaga)}${x.vaga_barbeiro ? ' com ' + esc(primeiro(x.vaga_barbeiro)) : ''}</b></small>`) : ''}
        ${x.status === 'agendado' ? '<small class="verde">Agendado</small>' : ''}</div>
        <div class="v15-plano-acoes">
          ${mostraProx ? `<button class="btn-topo" onclick="PAC.chamarVaga('${x.data}','${x.vaga}','${x.vaga_barbeiro_id || ''}',this)"><i class="bi bi-person-check"></i> Chamar o próximo</button>` : ''}
          ${x.status !== 'agendado' ? `<button class="btn-topo primario" onclick="PAC.esperaSt('${x.id}','agendado',this)">Agendei</button>` : ''}
          <button class="btn-topo" onclick="PAC.esperaSt('${x.id}','cancelado',this)">Tirar</button></div></div>`; }).join('')}</div>`).join('') || vazio('Ninguém na lista de espera.')}`;
});

/* ───────── SINAIS E FALTAS ───────── */
TELAS.sinais = () => tela('Sinais e faltas', () => rpc('sinais_painel'), d => {
  const inf = d.sinais.filter(s => !s.pago && s.informado), pend = d.sinais.filter(s => !s.pago && !s.informado), pago = d.sinais.filter(s => s.pago);
  const card = s => `<div class="v15-rank"><div><strong>${esc(s.cliente)} ${wa(s.whatsapp, `Oi, ${primeiro(s.cliente)}! Para garantir seu horário de ${quando(s.inicio)}, falta o sinal de ${moeda(s.valor)} pelo Pix. Qualquer dúvida, me chama.`)}</strong>
      <small>${esc(quando(s.inicio))} · ${esc(s.servico)}${s.barbeiro ? ' · ' + esc(primeiro(s.barbeiro)) : ''}</small>
      <small>Sinal <b>${moeda(s.valor)}</b> de ${moeda(s.total)} ${s.pago ? chip('Pago', 'verde') : s.informado ? chip('Cliente disse que pagou', 'ouro') : chip('Aguardando Pix')}</small></div>
    ${s.pago ? '' : `<div class="v15-plano-acoes"><button class="btn-topo primario" onclick="PAC.sinal('${s.id}',true,this)"><i class="bi bi-check2"></i> Recebi o Pix</button>
      <button class="btn-topo" onclick="PAC.sinal('${s.id}',false,this)">Dispensar</button></div>`}</div>`;
  return `<div class="section-header"><h2>Sinais e faltas</h2>${d.admin ? `<button class="btn-topo" onclick="navegar('regras')"><i class="bi bi-sliders"></i> Regras</button>` : ''}</div>
  ${d.ativo ? '' : `<div class="section-box v15-explica"><i class="bi bi-info-circle"></i><div>O sinal está desligado. Em <b>Regras da agenda</b> você escolhe quando cobrar: em todo horário, só no horário nobre ou só de quem já faltou.</div></div>`}
  <div class="v14-kpis">${kpi('Para conferir', inf.length, 'cliente avisou que pagou', inf.length ? 'destaque' : '')}
    ${kpi('Aguardando Pix', pend.length, moeda(pend.reduce((a, s) => a + num(s.valor), 0)))}
    ${kpi('Sinais pagos', pago.length, 'próximos horários')}
    ${kpi('Clientes com faltas', d.faltosos.length, `nos últimos 6 meses · sinal a partir de ${d.faltas_limite}`)}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-qr-code"></i> Sinais</div>${[...inf, ...pend, ...pago].map(card).join('') || vazio('Nenhum sinal por agora.')}
    <p class="text-sm text-muted" style="margin-top:8px">O sinal pago é descontado sozinho quando você fecha o atendimento. Se o cliente faltar, o sinal fica com a barbearia.</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-person-x"></i> Quem mais faltou (6 meses)</div>
    ${d.faltosos.map(f => `<div class="v15-rank"><div><strong>${esc(f.cliente)} ${wa(f.whatsapp, `Oi, ${primeiro(f.cliente)}! Sentimos sua falta no último horário. Tá tudo bem? Quando quiser remarcar, é só chamar.`)}</strong>
      <small>última falta ${esc(dataBR(diaIso(f.ultima)))}</small></div><div class="v15-rank-v"><b class="${f.faltas >= d.faltas_limite ? 'vermelho' : ''}">${f.faltas} falta(s)</b></div></div>`).join('') || vazio('Ninguém faltou nos últimos 6 meses.')}</div>`;
});

/* ───────── EVENTOS E NOIVOS ───────── */
const EV_ST = { novo: ['Novo pedido', 'ouro'], orcado: ['Orçamento enviado', ''], confirmado: ['Confirmado', 'verde'], recusado: ['Recusado', 'vermelho'], cancelado: ['Cancelado', ''], realizado: ['Realizado', 'verde'] };
TELAS.eventos = (p = {}) => tela('Eventos e noivos', () => rpc('eventos_painel'), d => {
  S.ev = d; const aba = p.aba || 'pedidos', abertos = d.pedidos.filter(x => ['novo', 'orcado'].includes(x.status));
  return `<div class="section-header"><h2>Eventos e noivos</h2>
    <label class="v15-check" style="margin:0"><input type="checkbox" ${d.ativo ? 'checked' : ''} onchange="PAC.liga('eventos_ativo',this.checked,'eventos')"> Mostrar no app</label></div>
  ${abas('eventos', aba, [['pedidos', 'Pedidos', abertos.length || ''], ['pacotes', 'Pacotes', d.pacotes.length], ['texto', 'Como funciona (texto do app)']])}
  ${aba === 'texto' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-chat-heart"></i> O que o cliente lê antes de pedir o orçamento</div>
    <p class="text-sm text-muted mb-16">Escreva do seu jeito. Linha que começa com "-" vira item de lista; as outras viram parágrafo. Uma linha curta sozinha vira subtítulo.</p>
    <div class="campo"><textarea id="evTexto" rows="14" maxlength="3000" style="width:100%">${esc(d.texto || '')}</textarea></div>
    <button class="btn-topo primario" onclick="PAC.salvarTexto(this)"><i class="bi bi-check2"></i> Salvar texto</button></div>`
  : aba === 'pacotes' ? `<div class="section-box"><div class="box-tit"><i class="bi bi-box2-heart"></i> Pacotes que aparecem no app
      <button class="btn-topo primario" style="margin-left:auto" onclick="PAC.pacote()"><i class="bi bi-plus-lg"></i> Novo pacote</button></div>
    ${d.pacotes.map(k => `<div class="v15-rank"><div><strong>${esc(k.nome)} ${k.ativo ? '' : chip('Oculto')}</strong><small>${esc(k.descricao || '')}</small>
      <small>${Number(k.preco_pessoa) === 0 ? `Pacote fechado ${moeda(k.preco_noivo)}${k.pessoas_max ? ' · até ' + k.pessoas_max + ' pessoas (com o noivo)' : ''}` : `Noivo ${moeda(k.preco_noivo)} + ${moeda(k.preco_pessoa)} por padrinho`} · ${k.duracao_min} min</small></div>
      <div class="v15-plano-acoes"><button class="btn-topo" onclick="PAC.pacote('${k.id}')"><i class="bi bi-pencil"></i> Editar</button></div></div>`).join('')
      || vazio('Crie o primeiro pacote. Ex.: "Noivo e padrinhos": corte, barba e toalha quente.')}</div>`
  : `<div class="section-box">${d.pedidos.map(x => `<div class="v15-emerg">
      <div class="v15-emerg-quando"><b>${esc(x.hora)}</b><span>${esc(dataBR(x.data))}</span></div>
      <div class="v15-emerg-tx"><span class="v15-assin-tags">${chip(EV_ST[x.status][0], EV_ST[x.status][1])}${chip(x.pessoas + ' pessoa(s)')}${chip(x.local === 'externo' ? 'No local do evento' : 'Na barbearia')}</span>
        <strong>${esc(x.cliente || 'Cliente')} ${wa(x.whatsapp, `Oi, ${primeiro(x.cliente)}! Recebi seu pedido de ${x.pacote} para ${dataLonga(x.data)} às ${x.hora}. `)}</strong>
        <p>${esc(x.pacote || '')} · estimativa ${moeda(x.estimativa)}${x.valor_final ? ` · <b>orçamento ${moeda(x.valor_final)}</b>` : ''}${x.sinal ? ` · sinal ${moeda(x.sinal)}` : ''}</p>
        ${x.endereco ? `<p class="text-muted"><i class="bi bi-geo-alt"></i> ${esc(x.endereco)}</p>` : ''}${x.obs ? `<p class="text-muted">“${esc(x.obs)}”</p>` : ''}
        ${['novo', 'orcado'].includes(x.status) ? `<div class="v15-plano-acoes"><button class="btn-topo" onclick="PAC.evento('${x.id}','orcado')">Enviar orçamento</button>
          <button class="btn-topo primario" onclick="PAC.evento('${x.id}','confirmado')"><i class="bi bi-check2-circle"></i> Confirmar</button>
          <button class="btn-topo" onclick="PAC.eventoSt('${x.id}','recusado',this)">Não dá</button></div>`
        : x.status === 'confirmado' ? `<div class="v15-plano-acoes"><button class="btn-topo" onclick="PAC.eventoSt('${x.id}','realizado',this)">Marcar como realizado</button></div>` : ''}
      </div></div>`).join('') || vazio(d.ativo ? 'Nenhum pedido de evento ainda.' : 'Marque "Mostrar no app" e crie um pacote para receber pedidos.')}</div>`}`;
});

/* ───────── VALE-PRESENTE ───────── */
TELAS.vales = () => tela('Vale-presente', () => rpc('vales_painel'), d => {
  S.vales = d; const conf = d.vales.filter(x => x.status === 'aguardando');
  const st = x => x.status === 'ativo' ? (x.validade && x.validade < new Date().toISOString().slice(0, 10) ? chip('Vencido', 'vermelho') : chip('Ativo', 'verde'))
    : x.status === 'aguardando' ? chip(x.informado ? 'Pix informado: conferir' : 'Aguardando Pix', 'ouro') : chip(x.status === 'usado' ? 'Usado' : 'Cancelado');
  return `<div class="section-header"><h2>Vale-presente</h2><div class="v15-plano-acoes">
    <button class="btn-topo" onclick="PAC.usarVale()"><i class="bi bi-upc-scan"></i> Usar vale</button>
    <button class="btn-topo primario" onclick="PAC.venderVale()"><i class="bi bi-gift"></i> Vender vale</button></div></div>
  <label class="v15-check"><input type="checkbox" ${d.ativo ? 'checked' : ''} onchange="PAC.liga('vale_ativo',this.checked,'vales')"> Cliente pode comprar pelo app (paga no Pix e você confirma aqui)</label>
  <div class="v14-kpis">${kpi('Vendido no mês', moeda(d.resumo.vendido_mes), 'entra no Financeiro', 'destaque')}
    ${kpi('Saldo em aberto', moeda(d.resumo.saldo_aberto), `${d.resumo.ativos} vale(s) ativo(s)`)}
    ${kpi('Para conferir', conf.filter(x => x.informado).length, 'Pix informado pelo cliente')}
    ${kpi('Validade', `${d.meses} meses`, 'a partir do pagamento')}</div>
  <div class="section-box">${d.vales.map(x => `<div class="v15-rank"><div><strong>${esc(x.para || '')} ${x.de ? `<small style="display:inline">de ${esc(x.de)}</small>` : ''}</strong>
      <small>${x.status !== 'aguardando' ? `<b class="v16-codigo">${esc(x.codigo)}</b> · ` : ''}${moeda(x.valor)}${x.status === 'ativo' && num(x.saldo) < num(x.valor) ? ` · saldo ${moeda(x.saldo)}` : ''}${x.validade ? ` · vale até ${esc(dataBR(x.validade))}` : ''}</small>
      <small>${st(x)}${x.mensagem ? ` “${esc(x.mensagem)}”` : ''}</small></div>
    <div class="v15-plano-acoes">${x.status === 'aguardando' ? `<button class="btn-topo primario" onclick="PAC.confVale('${x.id}',this)"><i class="bi bi-check2"></i> Recebi o Pix</button>
      <button class="btn-topo" onclick="PAC.cancVale('${x.id}',this)">Cancelar</button>` : ''}
      ${x.status === 'ativo' ? `${wa(x.whatsapp, msgVale(x))}` : ''}</div></div>`).join('') || vazio('Nenhum vale ainda. Ótimo para Dia dos Pais, Natal e aniversário.')}</div>`;
});
const msgVale = x => `🎁 Vale-presente ${esc(x.para || '')}\nValor: ${moeda(x.valor)}\nCódigo: ${x.codigo}\n${x.mensagem ? '“' + x.mensagem + '”\n' : ''}Use no balcão ou agende em: ${LINK_APP()}?vale=${x.codigo}${x.validade ? '\nVálido até ' + dataBR(x.validade) : ''}`;

/* ───────── NÍVEIS E INDICAÇÃO ───────── */
TELAS.niveis = (p = {}) => tela('Níveis e indicação', () => rpc('niveis_painel'), d => {
  S.niv = d; const aba = p.aba || 'niveis', L = [...d.niveis].sort((a, b) => a.min - b.min);
  const nivelDe = n => { let r = L[0]; L.forEach(x => { if (n >= x.min) r = x; }); return r; };
  const conta = {}; d.clientes.forEach(c => { const k = nivelDe(c.visitas).nome; conta[k] = (conta[k] || 0) + 1; });
  return `<div class="section-header"><h2>Níveis e indicação</h2></div>
  ${abas('niveis', aba, [['niveis', 'Níveis do clube'], ['indica', 'Indique um amigo', d.indica.total || '']])}
  ${aba === 'niveis' ? `
  <div class="v14-kpis">${L.map(x => kpi(x.nome, conta[x.nome] || 0, `${x.min}+ corte(s) em ${d.meses} meses`, '')).join('')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Como funciona</div>
    <label class="v15-check"><input type="checkbox" id="nvAtivo" ${d.ativo ? 'checked' : ''}> Mostrar o nível no app do cliente</label>
    <div class="campo" style="max-width:260px"><label for="nvMeses">Contar os cortes dos últimos (meses)</label><input id="nvMeses" inputmode="numeric" value="${d.meses}"></div>
    <div id="nvLista">${L.map((x, i) => linhaNivel(x, i)).join('')}</div>
    <div class="v15-plano-acoes"><button class="btn-topo" onclick="PAC.addNivel()"><i class="bi bi-plus-lg"></i> Nível</button>
      <button class="btn-topo primario" id="nvSalvar" onclick="PAC.salvarNiveis()"><i class="bi bi-check2"></i> Salvar</button></div>
    <p class="text-sm text-muted" style="margin-top:8px">No app o cliente vê o nível dele, quantos cortes fez e quantos faltam para o próximo.</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-people"></i> Clientes por nível</div>
    ${d.clientes.slice(0, 60).map(c => `<div class="v15-rank"><div><strong>${esc(c.nome)}</strong><small>${c.visitas} corte(s)</small></div>
      <div class="v15-rank-v">${chip(esc(nivelDe(c.visitas).nome), nivelDe(c.visitas) === L[L.length - 1] ? 'ouro' : '')}</div></div>`).join('') || vazio('Ainda sem atendimentos concluídos no período.')}</div>`
  : `<div class="v14-kpis">${kpi('Indicações', d.indica.total, 'amigos que entraram pelo código', 'destaque')}${kpi('Já cortaram', d.indica.premiadas, 'pontos entregues')}
      ${kpi('Quem indica ganha', `${d.indica.pontos} pts`, 'no 1º corte do amigo')}${kpi('O amigo ganha', `${d.indica.bonus} pts`, 'de boas-vindas')}</div>
    <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Regras</div>
      <label class="v15-check"><input type="checkbox" id="inAtivo" ${d.indica.ativo ? 'checked' : ''}> Mostrar "Indique um amigo" no app</label>
      <div class="campo-row"><div class="campo"><label for="inPts">Pontos para quem indica</label><input id="inPts" inputmode="numeric" value="${d.indica.pontos}"></div>
        <div class="campo"><label for="inBonus">Pontos de boas-vindas do amigo</label><input id="inBonus" inputmode="numeric" value="${d.indica.bonus}"></div></div>
      <button class="btn-topo primario" id="inSalvar" onclick="PAC.salvarIndica()"><i class="bi bi-check2"></i> Salvar</button>
      <p class="text-sm text-muted" style="margin-top:8px">Cada cliente tem um código no app. O amigo usa o código ao criar a conta. Os pontos só entram quando o amigo conclui o primeiro corte.</p></div>
    <div class="section-box"><div class="box-tit"><i class="bi bi-trophy"></i> Quem mais indicou</div>
      ${d.indica.ranking.map(r => `<div class="v15-rank"><div><strong>${esc(r.nome)} ${wa(r.whatsapp, `Oi, ${primeiro(r.nome)}! Obrigado por indicar a barbearia. Deus abençoe!`)}</strong><small>${r.premiadas} já cortaram</small></div>
        <div class="v15-rank-v"><b>${r.indicados}</b></div></div>`).join('') || vazio('Ninguém indicou ainda.')}</div>`}`;
});
const linhaNivel = (x, i) => `<div class="v16-nivel" data-i="${i}"><input class="nvNome" maxlength="20" placeholder="Nome" value="${esc(x.nome || '')}">
  <input class="nvMin" inputmode="numeric" maxlength="3" placeholder="cortes" value="${x.min ?? ''}" aria-label="A partir de quantos cortes">
  <input class="nvBen" maxlength="80" placeholder="Benefício (ex.: bebida especial)" value="${esc(x.beneficio || '')}">
  <button class="btn-topo" onclick="this.parentElement.remove()" aria-label="Tirar nível"><i class="bi bi-x-lg"></i></button></div>`;

/* ───────── AVALIAÇÕES ───────── */
TELAS.avaliacoes = () => tela('Avaliações', () => rpc('avaliacoes_painel'), d => {
  const baixas = d.itens.filter(x => x.nota <= 3 && !x.resolvido);
  return `<div class="section-header"><h2>Avaliações</h2></div>
  <div class="v14-kpis">${kpi('Nota média', d.media ? String(d.media).replace('.', ',') + ' ★' : '—', 'últimos 90 dias', 'destaque')}
    ${kpi('Avaliações', d.total, 'últimos 90 dias')}${kpi('Para resolver', baixas.length, 'notas de 1 a 3')}
    ${kpi('Google', d.google_url ? 'Ligado' : 'Falta o link', d.google_url ? `pede no Google a partir de ${d.google_nota_min} ★` : 'cole o link abaixo')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-sliders"></i> Como funciona</div>
    <label class="v15-check"><input type="checkbox" id="avAtivo" ${d.ativo ? 'checked' : ''}> Pedir nota no app depois do atendimento</label>
    <div class="campo"><label for="avGoogle">Link de avaliação do Google</label><input id="avGoogle" inputmode="url" value="${esc(d.google_url || '')}" placeholder="https://g.page/r/.../review"></div>
    <div class="campo" style="max-width:260px"><label for="avMin">Mandar para o Google a partir de</label><select id="avMin">${[5, 4].map(n => `<option value="${n}" ${d.google_nota_min === n ? 'selected' : ''}>${n} estrelas</option>`).join('')}</select></div>
    <button class="btn-topo primario" id="avSalvar" onclick="PAC.salvarAval()"><i class="bi bi-check2"></i> Salvar</button>
    <p class="text-sm text-muted" style="margin-top:8px">Para achar o link: Google Maps → sua barbearia → "Pedir avaliações" (no Perfil da Empresa). Nota baixa não vai para o Google: chega aqui para o Thiago resolver.</p></div>
  ${d.por_barbeiro.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-person-badge"></i> Por barbeiro</div>${d.por_barbeiro.map(b => `<div class="v15-rank"><div><strong>${esc(b.nome)}</strong><small>${b.n} avaliação(ões)</small></div><div class="v15-rank-v"><b>${String(b.media).replace('.', ',')} ★</b></div></div>`).join('')}</div>` : ''}
  <div class="section-box"><div class="box-tit"><i class="bi bi-chat-heart"></i> O que os clientes disseram</div>
    ${d.itens.map(x => `<div class="v15-rank"><div><strong><span class="v16-estrelas ${x.nota <= 3 ? 'baixa' : ''}">${estrelas(x.nota)}</span> ${esc(x.cliente || '')} ${x.nota <= 3 ? wa(x.whatsapp, `Oi, ${primeiro(x.cliente)}! Aqui é da ${CONFIG.BARBEARIA_NOME || 'barbearia'}. Vi sua avaliação e quero entender o que aconteceu para melhorar. Pode me contar?`) : ''}</strong>
      <small>${esc(x.servico || '')}${x.barbeiro ? ' · ' + esc(primeiro(x.barbeiro)) : ''} · ${esc(dataBR(diaIso(x.criado_em)))}</small>${x.comentario ? `<small>“${esc(x.comentario)}”</small>` : ''}</div>
      <div class="v15-plano-acoes">${x.nota <= 3 && !x.resolvido ? `<button class="btn-topo" onclick="PAC.resolver('${x.id}',this)"><i class="bi bi-check2"></i> Resolvido</button>` : x.nota <= 3 ? chip('Resolvido', 'verde') : ''}</div></div>`).join('') || vazio('Ainda sem avaliações.')}</div>`;
});

/* ───────── TEMPO REAL ───────── */
TELAS.temporeal = (p = {}) => {
  const dias = Number(p.dias || 30), ate = new Date().toLocaleDateString('sv-SE'), de = new Date(Date.now() - dias * 864e5).toLocaleDateString('sv-SE');
  return tela('Tempo real', () => rpc('tempo_real', { p_de: de, p_ate: ate }), d => `
  <div class="section-header"><h2>Tempo real de cada serviço</h2>
    <div class="v15-filtros">${[30, 90].map(n => `<button class="${n === dias ? 'ativo' : ''}" onclick="navegar('temporeal',{dias:${n}})">${n} dias</button>`).join('')}</div></div>
  <div class="section-box v15-explica"><i class="bi bi-stopwatch"></i><div>Para medir, o barbeiro toca em <b>Começar atendimento</b> na agenda quando o cliente senta, e em <b>Concluir</b> quando termina.
    Aqui você compara o tempo cadastrado com o tempo de verdade e ajusta a agenda para não atrasar o dia.</div></div>
  <div class="v14-kpis">${kpi('Medidos', d.medidos, `de ${d.concluidos} atendimento(s) concluído(s)`, 'destaque')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-scissors"></i> Por serviço</div>
    ${d.servicos.filter(s => s.real).map(s => { const dif = s.real - s.duracao;
      return `<div class="v15-rank"><div><strong>${esc(s.nome)}</strong><small>Cadastrado ${s.duracao} min · real <b>${s.real} min</b>
        ${Math.abs(dif) >= 5 ? `<span class="${dif > 0 ? 'vermelho' : 'verde'}">(${dif > 0 ? '+' : ''}${dif} min)</span>` : '<span class="verde">(certinho)</span>'}</small></div>
        <div class="v15-plano-acoes">${Math.abs(dif) >= 5 ? `<button class="btn-topo" onclick="PAC.duracao('${s.id}',${Math.ceil(s.real / 5) * 5},this)">Usar ${Math.ceil(s.real / 5) * 5} min</button>` : ''}</div></div>`; }).join('')
      || vazio('Ainda sem atendimentos medidos. Use "Começar atendimento" na agenda.')}</div>
  ${d.linhas.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-person-badge"></i> Por barbeiro</div>
    ${d.linhas.map(l => `<div class="v15-rank"><div><strong>${esc(l.servico)} · ${esc(primeiro(l.barbeiro || ''))}</strong><small>${l.n} medido(s) · planejado ${l.planejado} min · começa em média ${l.atraso} min depois do marcado</small></div>
      <div class="v15-rank-v"><b class="${l.real > l.planejado + 4 ? 'vermelho' : ''}">${l.real} min</b></div></div>`).join('')}</div>` : ''}`);
};

/* ───────── REGRAS DA AGENDA (sinal, falta, horário nobre, espera) ───────── */
TELAS.regras = () => tela('Regras da agenda', () => rpc('regras_painel'), d => {
  S.reg = d; const a = d.ajustes;
  return `<div class="section-header"><h2>Regras da agenda</h2><button class="btn-topo primario" id="rgSalvar" onclick="PAC.salvarRegras()"><i class="bi bi-check2"></i> Salvar</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-qr-code"></i> Sinal por Pix e faltas</div>
    <label class="v15-check"><input type="checkbox" id="rgSinal" ${a.sinal_ativo ? 'checked' : ''}> Cobrar sinal no agendamento pelo app</label>
    <p class="text-sm text-muted" style="margin:4px 0 8px">Cobrar de:</p>
    <label class="v15-check"><input type="checkbox" id="rgTodos" ${a.sinal_todos ? 'checked' : ''}> Todos os agendamentos</label>
    <label class="v15-check"><input type="checkbox" id="rgNobre" ${a.sinal_nobre ? 'checked' : ''}> Só no horário nobre</label>
    <label class="v15-check"><input type="checkbox" id="rgFalt" ${a.sinal_faltosos ? 'checked' : ''}> Quem já faltou <input id="rgLim" class="v16-mini" inputmode="numeric" value="${a.faltas_limite}"> vez(es) nos últimos 6 meses</label>
    <div class="campo-row"><div class="campo"><label for="rgModo">Valor do sinal</label><select id="rgModo"><option value="fixo" ${a.sinal_modo === 'fixo' ? 'selected' : ''}>Valor fixo (R$)</option><option value="pct" ${a.sinal_modo === 'pct' ? 'selected' : ''}>Porcentagem do serviço (%)</option></select></div>
      <div class="campo"><label for="rgVal">Valor</label><input id="rgVal" inputmode="decimal" value="${String(a.sinal_valor).replace('.', ',')}"></div>
      <div class="campo"><label for="rgCanc">Cancelar sem perder o sinal até (horas antes)</label><input id="rgCanc" inputmode="numeric" value="${a.cancelar_horas}"></div></div>
    <div class="campo"><label for="rgPol">Regra que o cliente vê ao agendar</label><textarea id="rgPol" rows="3" class="v15-texto" maxlength="400" placeholder="Ex.: O sinal garante seu horário e é descontado no dia. Faltou sem avisar, o sinal fica com a barbearia.">${esc(a.politica || '')}</textarea></div>
    <p class="text-sm text-muted">Assinante do Clube Gold não paga sinal. Os sinais para conferir ficam em <a href="#" onclick="event.preventDefault();navegar('sinais')">Sinais e faltas</a>.</p></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-gem"></i> Horário nobre (valor diferente)</div>
    <p class="text-sm text-muted mb-16">Ex.: sexta depois das 17h e sábado inteiro com +R$ 10. O app mostra o valor antes de o cliente confirmar.</p>
    <div id="rgNobres">${(a.nobre || []).map(linhaNobre).join('')}</div>
    <button class="btn-topo" onclick="PAC.addNobre()"><i class="bi bi-plus-lg"></i> Horário nobre</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-brightness-high"></i> Mensagem de Deus</div>
    <label class="v15-check"><input type="checkbox" id="rgDeus" ${a.mensagem_deus !== false ? 'checked' : ''}> Mostrar uma palavra de Deus quando o cliente agenda e na mensagem de confirmação</label></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-hourglass-split"></i> Lista de espera</div>
    <label class="v15-check"><input type="checkbox" id="rgEspera" ${a.espera_ativo ? 'checked' : ''}> Cliente pode entrar na lista quando não achar horário</label></div>`;
});
const linhaNobre = (r = {}) => `<div class="v16-nobre"><input class="nbNome" maxlength="30" placeholder="Nome (ex.: Sábado)" value="${esc(r.nome || '')}">
  <div class="v16-dias">${DIAS.map((t, i) => `<label><input type="checkbox" value="${i}" ${(r.dias || []).includes(i) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  <div class="v16-nobre-l"><input type="time" class="nbDe" value="${esc(r.de || '17:00')}" aria-label="Das"><span>às</span><input type="time" class="nbAte" value="${esc(r.ate || '20:00')}" aria-label="Até">
    <select class="nbModo"><option value="fixo" ${r.modo !== 'pct' ? 'selected' : ''}>+ R$</option><option value="pct" ${r.modo === 'pct' ? 'selected' : ''}>+ %</option></select>
    <input class="nbVal" inputmode="decimal" placeholder="10" value="${r.valor != null ? String(r.valor).replace('.', ',') : ''}" aria-label="Valor a mais">
    <button class="btn-topo" onclick="this.closest('.v16-nobre').remove()" aria-label="Tirar"><i class="bi bi-trash"></i></button></div></div>`;

/* ───────── MEU PLANO E FATURA ───────── */
TELAS.meuplano = () => tela('Meu plano', () => rpc('meu_plano'), d => {
  const ST = { teste: ['Período de teste', 'ouro'], ativa: ['Em dia', 'verde'], atrasada: ['Em atraso', 'vermelho'], bloqueada: ['Bloqueada', 'vermelho'], cancelada: ['Cancelada', ''] };
  const FS = { pendente: ['A pagar', 'ouro'], paga: ['Paga', 'verde'], atrasada: ['Atrasada', 'vermelho'], cancelada: ['Cancelada', ''], estornada: ['Estornada', ''] };
  const s = ST[d.situacao] || [d.situacao, ''];
  const rec = d.plano && d.plano.recursos ? (Array.isArray(d.plano.recursos) ? d.plano.recursos : Object.keys(d.plano.recursos).filter(k => d.plano.recursos[k])) : [];
  return `<div class="section-header"><h2>Meu plano DuoTech</h2></div>
  <div class="v14-kpis">${kpi('Plano', d.plano ? esc(d.plano.nome) : '—', chip(s[0], s[1]), 'destaque')}
    ${kpi('Mensalidade', moeda(d.assinatura ? d.assinatura.valor : (d.mensalidade || (d.plano && d.plano.preco))), d.assinatura ? `${d.assinatura.ciclo} · ${d.assinatura.forma}` : '')}
    ${kpi('Próximo vencimento', d.assinatura && d.assinatura.proximo ? dataBR(d.assinatura.proximo) : d.pago_ate ? dataBR(d.pago_ate) : '—', d.situacao === 'teste' && d.teste_ate ? 'teste até ' + dataBR(d.teste_ate) : '')}</div>
  ${rec.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-check2-square"></i> O que está incluído</div><div class="v16-recursos">${rec.map(r => `<span><i class="bi bi-check2"></i> ${esc(String(r).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()))}</span>`).join('')}</div></div>` : ''}
  <div class="section-box"><div class="box-tit"><i class="bi bi-receipt"></i> Faturas</div>
    ${d.faturas.map(f => `<div class="v15-rank"><div><strong>${moeda(f.valor)}</strong><small>vence ${esc(dataBR(f.vencimento))}${f.pago_em ? ' · paga em ' + esc(dataBR(diaIso(f.pago_em))) : ''}</small></div>
      <div class="v15-plano-acoes">${chip((FS[f.status] || [f.status])[0], (FS[f.status] || [])[1])}${f.link && ['pendente', 'atrasada'].includes(f.status) ? `<a class="btn-topo primario" href="${esc(f.link)}" target="_blank" rel="noopener" style="text-decoration:none">Pagar</a>` : ''}</div></div>`).join('')
      || vazio('Nenhuma fatura por enquanto.')}</div>
  <p class="text-sm text-muted">Dúvida sobre o plano ou a fatura? Fale com a DuoTech.</p>`;
});

/* ───────── AÇÕES ───────── */
const PAC = window.PAC = {
  async esperaSt(id, st, btn){ if (await acao('espera_status', { p_id: id, p_status: st }, btn, st === 'agendado' ? 'Marcado como agendado.' : 'Tirado da lista.')) navegar('espera'); },
  async chamar(modo, btn){
    const data = v('esData'), hora = v('esHora');
    if (!data || !hora) { DB.toast('Informe o dia e a hora do horário livre.', 'aviso'); return; }
    return PAC._chamar(data, hora, v('esBarb') || null, modo, btn);
  },
  chamarVaga(data, hora, barb, btn){ return PAC._chamar(data, hora, barb || null, 'proximo', btn); },
  async _chamar(data, hora, barb, modo, btn){
    const r = await acao('espera_chamar', { p_data: data, p_hora: hora, p_barbeiro: barb, p_modo: modo }, btn);
    if (!r) return;
    DB.toast(`${r.chamados} ${r.chamados === 1 ? 'pessoa avisada' : 'pessoas avisadas'}: ${r.nomes || ''}. Mande também pelo WhatsApp.`, 'sucesso', 6000);
    navegar('espera');
  },
  async modoEspera(m){ await acao('espera_modo_salvar', { p_modo: m }, null, m === 'primeiro' ? 'Ao cancelar, avisa só o primeiro da fila.' : 'Ao cancelar, avisa todos de uma vez.'); },
  colocarEspera(){
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const opB = ((S.espera || {}).profs || []).map(b => `<option value="${b.id}">${esc(b.nome)}</option>`).join('');
    janela('<i class="bi bi-person-plus"></i> Colocar na lista de espera', `
      <div class="campo"><label for="ceBusca">Cliente (nome ou WhatsApp)</label><input id="ceBusca" oninput="PAC.buscaEspera(this.value)" autocomplete="off" placeholder="Digite pelo menos 2 letras"></div>
      <div id="ceRes" class="text-sm"></div><input type="hidden" id="ceCli">
      <div class="campo-row"><div class="campo"><label for="ceData">Dia</label><input type="date" id="ceData" min="${hoje}" value="${hoje}"></div>
        <div class="campo"><label for="cePer">Período</label><select id="cePer"><option value="qualquer">Qualquer horário</option><option value="manha">Manhã</option><option value="tarde">Tarde</option><option value="noite">Noite</option></select></div>
        <div class="campo"><label for="ceBarb">Barbeiro</label><select id="ceBarb"><option value="">Qualquer</option>${opB}</select></div></div>
      <button class="btn-modal primario" id="ceOk" onclick="PAC.salvarEspera()"><i class="bi bi-check2"></i> Colocar na lista</button>`);
  },
  _bt: null,
  buscaEspera(q){
    clearTimeout(PAC._bt);
    PAC._bt = setTimeout(async () => {
      const el = document.getElementById('ceRes'); if (!el) return;
      let r = []; try { r = await rpc('espera_buscar_cliente', { p_q: q }); } catch(_){}
      el.innerHTML = (r || []).map(c => `<button type="button" class="btn-topo" style="margin:2px" onclick="PAC.escolheEspera('${c.id}','${esc(c.nome).replace(/'/g, '')}')">${esc(c.nome)}</button>`).join('') || (q.length >= 2 ? 'Ninguém encontrado.' : '');
    }, 250);
  },
  escolheEspera(id, nome){ document.getElementById('ceCli').value = id; document.getElementById('ceBusca').value = nome; document.getElementById('ceRes').innerHTML = `<span class="verde">Selecionado: <b>${nome}</b></span>`; },
  async salvarEspera(){
    if (!v('ceCli')) { DB.toast('Escolha o cliente na busca.', 'aviso'); return; }
    const r = await acao('espera_colocar', { p_cliente: v('ceCli'), p_data: v('ceData'), p_periodo: v('cePer'), p_barbeiro: v('ceBarb') || null }, document.getElementById('ceOk'), 'Cliente colocado na lista.');
    if (r) { fechar(); navegar('espera'); }
  },
  async salvarTexto(btn){ await acao('eventos_texto_salvar', { p_texto: v('evTexto') }, btn, 'Texto salvo. Já aparece no app.'); if (btn) btn.disabled = false; },
  async sinal(id, pago, btn){ if (await acao('sinal_confirmar', { p_ag: id, p_pago: pago }, btn, pago ? 'Sinal confirmado e lançado no Financeiro.' : 'Sinal dispensado.')) navegar('sinais'); },
  async liga(campo, valor, volta){ if (await acao('regras_salvar', { p: { [campo]: valor } }, null, valor ? 'Ligado no app.' : 'Desligado no app.')) navegar(volta); },

  pacote(id){
    const k = id ? S.ev.pacotes.find(x => x.id === id) : { duracao_min: 120, ativo: true };
    janela(`<i class="bi bi-box2-heart"></i> ${id ? 'Editar pacote' : 'Novo pacote'}`, `
      <div class="campo"><label for="pkNome">Nome</label><input id="pkNome" maxlength="60" value="${esc(k.nome || '')}" placeholder="Noivo e padrinhos"></div>
      <div class="campo"><label for="pkDesc">O que inclui</label><input id="pkDesc" maxlength="200" value="${esc(k.descricao || '')}" placeholder="Corte, barba, toalha quente e bebida"></div>
      <div class="campo-row"><div class="campo"><label for="pkNoivo">Preço do noivo</label><input id="pkNoivo" inputmode="decimal" value="${k.preco_noivo != null ? String(k.preco_noivo).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="pkPessoa">Por padrinho</label><input id="pkPessoa" inputmode="decimal" value="${k.preco_pessoa != null ? String(k.preco_pessoa).replace('.', ',') : ''}"></div>
        <div class="campo"><label for="pkDur">Duração (min)</label><input id="pkDur" inputmode="numeric" value="${k.duracao_min}"></div></div>
      ${id ? `<label class="v15-check"><input type="checkbox" id="pkAtivo" ${k.ativo ? 'checked' : ''}> Mostrar no app</label>` : ''}
      <button class="btn-modal primario" id="pkOk" onclick="PAC.salvarPacote(${id ? `'${id}'` : 'null'})"><i class="bi bi-check2"></i> Salvar</button>`);
  },
  async salvarPacote(id){
    const r = await acao('evento_pacote_salvar', { p: { id, nome: v('pkNome'), descricao: v('pkDesc'), preco_noivo: String(numBR(v('pkNoivo') || '0')),
      preco_pessoa: String(numBR(v('pkPessoa') || '0')), duracao: v('pkDur'), ativo: id ? marcado('pkAtivo') : true } }, document.getElementById('pkOk'), 'Pacote salvo.');
    if (r) { fechar(); navegar('eventos', { aba: 'pacotes' }); }
  },
  evento(id, st){
    const x = S.ev.pedidos.find(e => e.id === id), conf = st === 'confirmado';
    janela(`<i class="bi bi-box2-heart"></i> ${conf ? 'Confirmar evento' : 'Enviar orçamento'}`, `
      <p class="text-sm" style="margin-bottom:10px"><b>${esc(x.cliente || '')}</b> · ${esc(x.pacote || '')} · ${x.pessoas} pessoa(s) · ${esc(dataLonga(x.data))} às ${esc(x.hora)}</p>
      <div class="campo-row"><div class="campo"><label for="evVal">Valor total</label><input id="evVal" inputmode="decimal" value="${String(x.valor_final || x.estimativa || '').replace('.', ',')}"></div>
        <div class="campo"><label for="evSinal">Sinal (opcional)</label><input id="evSinal" inputmode="decimal" value="${x.sinal ? String(x.sinal).replace('.', ',') : ''}"></div></div>
      ${conf ? `<div class="campo"><label>Quem vai atender (bloqueia a agenda de cada um)</label>${S.ev.barbeiros.map(b => `<label class="v15-check"><input type="checkbox" class="evBarb" value="${b.id}"> ${esc(b.nome)}</label>`).join('')}</div>` : ''}
      <div class="campo"><label for="evMsg">Recado (opcional)</label><input id="evMsg" maxlength="300" placeholder="Ex.: inclui café e espumante sem álcool"></div>
      <button class="btn-modal primario" id="evOk" onclick="PAC.eventoOk('${id}','${st}')"><i class="bi bi-check2"></i> ${conf ? 'Confirmar e bloquear agenda' : 'Salvar orçamento'}</button>`);
  },
  async eventoOk(id, st){
    const x = S.ev.pedidos.find(e => e.id === id), val = numBR(v('evVal')), sin = v('evSinal') ? numBR(v('evSinal')) : null, msg = v('evMsg');
    const barbs = [...document.querySelectorAll('.evBarb:checked')].map(i => i.value);
    const r = await acao('evento_responder', { p_id: id, p_status: st, p_valor: val, p_sinal: sin, p_resposta: msg || null, p_barbeiros: st === 'confirmado' ? barbs : null },
      document.getElementById('evOk'), st === 'confirmado' ? 'Evento confirmado e agenda bloqueada.' : 'Orçamento salvo.');
    if (!r) return;
    const texto = st === 'confirmado'
      ? `Oi, ${primeiro(x.cliente)}! Seu evento está confirmado ✅\n${x.pacote} · ${x.pessoas} pessoa(s)\n${dataLonga(x.data)} às ${x.hora}\nValor: ${moeda(val)}${sin ? `\nSinal: ${moeda(sin)} pelo Pix` : ''}${msg ? '\n' + msg : ''}`
      : `Oi, ${primeiro(x.cliente)}! Segue o orçamento do seu evento:\n${x.pacote} · ${x.pessoas} pessoa(s)\n${dataLonga(x.data)} às ${x.hora}\nValor: ${moeda(val)}${sin ? `\nSinal para reservar: ${moeda(sin)}` : ''}${msg ? '\n' + msg : ''}\nPosso confirmar?`;
    janela('<i class="bi bi-whatsapp"></i> Avise o cliente', `<p class="text-sm" style="white-space:pre-line;margin-bottom:12px">${esc(texto)}</p>
      ${x.whatsapp ? `<a class="btn-modal primario" style="display:flex;justify-content:center;gap:8px;text-decoration:none" href="${DB.linkWa(texto, x.whatsapp)}" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a>` : ''}
      <button class="btn-modal secundario" style="margin-top:8px" onclick="fecharModal('modal-v15');navegar('eventos')">Fechar</button>`);
  },
  async eventoSt(id, st, btn){ if (await acao('evento_responder', { p_id: id, p_status: st }, btn, 'Salvo.')) navegar('eventos'); },

  venderVale(){
    janela('<i class="bi bi-gift"></i> Vender vale-presente', `
      <div class="v16-valores">${[50, 100, 150, 200].map(n => `<button class="btn-topo" onclick="document.getElementById('vlVal').value='${n}'">${moeda(n)}</button>`).join('')}</div>
      <div class="campo"><label for="vlVal">Valor</label><input id="vlVal" inputmode="decimal"></div>
      <div class="campo-row"><div class="campo"><label for="vlPara">Para quem</label><input id="vlPara" maxlength="60"></div>
        <div class="campo"><label for="vlDe">De quem (opcional)</label><input id="vlDe" maxlength="60"></div></div>
      <div class="campo"><label for="vlWa">WhatsApp de quem recebe (opcional)</label><input id="vlWa" inputmode="tel" maxlength="16"></div>
      <div class="campo"><label for="vlMsg">Mensagem (opcional)</label><input id="vlMsg" maxlength="200" placeholder="Feliz Dia dos Pais!"></div>
      <div class="campo"><label for="vlForma">Pagou com</label><select id="vlForma"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_credito">Cartão de crédito</option><option value="cartao_debito">Cartão de débito</option></select></div>
      <button class="btn-modal primario" id="vlOk" onclick="PAC.venderValeOk()"><i class="bi bi-check2"></i> Vender e gerar código</button>`);
  },
  async venderValeOk(){
    const dados = { valor: String(numBR(v('vlVal'))), para: v('vlPara'), de: v('vlDe'), whatsapp: v('vlWa'), mensagem: v('vlMsg'), forma: v('vlForma') };
    const r = await acao('vale_vender', { p: dados }, document.getElementById('vlOk'), 'Vale criado e lançado no Financeiro.');
    if (!r) return;
    const x = { codigo: r.codigo, para: dados.para, valor: numBR(dados.valor), mensagem: dados.mensagem };
    janela('<i class="bi bi-gift"></i> Vale pronto', `<div class="v16-vale"><small>Vale-presente</small><b>${moeda(x.valor)}</b><span>${esc(x.para)}</span><code>${esc(r.codigo)}</code></div>
      <a class="btn-modal primario" style="display:flex;justify-content:center;gap:8px;text-decoration:none;margin-top:12px" href="${dados.whatsapp ? DB.linkWa(msgVale(x), dados.whatsapp) : 'https://wa.me/?text=' + encodeURIComponent(msgVale(x))}" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a>
      <button class="btn-modal secundario" style="margin-top:8px" onclick="fecharModal('modal-v15');navegar('vales')">Fechar</button>`);
  },
  usarVale(){
    janela('<i class="bi bi-upc-scan"></i> Usar vale-presente', `
      <div class="campo"><label for="usCod">Código do vale</label><input id="usCod" maxlength="10" style="text-transform:uppercase;letter-spacing:.12em" autocomplete="off"></div>
      <div class="campo"><label for="usVal">Valor a usar agora</label><input id="usVal" inputmode="decimal"></div>
      <div class="campo"><label for="usDesc">No quê (opcional)</label><input id="usDesc" maxlength="100" placeholder="Corte + barba"></div>
      <button class="btn-modal primario" id="usOk" onclick="PAC.usarValeOk()"><i class="bi bi-check2"></i> Abater do vale</button>
      <p class="text-sm text-muted" style="margin-top:10px">O valor do vale já entrou no Financeiro quando foi vendido. No fechamento do atendimento, use a forma <b>Cortesia</b> para a parte paga com o vale.</p>`);
  },
  async usarValeOk(){
    const r = await acao('vale_usar', { p_codigo: v('usCod'), p_valor: numBR(v('usVal')), p_descricao: v('usDesc') || null }, document.getElementById('usOk'));
    if (r) { DB.toast(`Abatido. Saldo de ${r.para}: ${moeda(r.saldo)}`, 'sucesso', 6000); fechar(); navegar('vales'); }
  },
  async confVale(id, btn){ if (await acao('vale_confirmar', { p_id: id }, btn, 'Pix confirmado: o cliente já vê o código no app.')) navegar('vales'); },
  async cancVale(id, btn){ if (await acao('vale_cancelar', { p_id: id }, btn, 'Vale cancelado.')) navegar('vales'); },

  addNivel(){ document.getElementById('nvLista').insertAdjacentHTML('beforeend', linhaNivel({}, Date.now())); },
  async salvarNiveis(){
    const niveis = [...document.querySelectorAll('.v16-nivel')].map(l => ({ nome: l.querySelector('.nvNome').value, min: String(parseInt(l.querySelector('.nvMin').value || '0', 10)), beneficio: l.querySelector('.nvBen').value }));
    if (await acao('regras_salvar', { p: { niveis_ativo: marcado('nvAtivo'), niveis_meses: v('nvMeses'), niveis } }, document.getElementById('nvSalvar'), 'Níveis salvos.')) navegar('niveis');
  },
  async salvarIndica(){
    if (await acao('regras_salvar', { p: { indica_ativo: marcado('inAtivo'), indica_pontos: v('inPts'), indica_bonus: v('inBonus') } }, document.getElementById('inSalvar'), 'Indicação salva.')) navegar('niveis', { aba: 'indica' });
  },
  async salvarAval(){
    if (await acao('regras_salvar', { p: { avaliacao_ativo: marcado('avAtivo'), google_url: v('avGoogle'), google_nota_min: v('avMin') } }, document.getElementById('avSalvar'), 'Avaliações salvas.')) navegar('avaliacoes');
  },
  async resolver(id, btn){ if (await acao('avaliacao_resolver', { p_id: id }, btn, 'Marcado como resolvido.')) navegar('avaliacoes'); },
  async duracao(id, min, btn){ if (await acao('servico_duracao_salvar', { p_servico: id, p_min: min }, btn, `Duração ajustada para ${min} min.`)) navegar('temporeal'); },

  addNobre(){ document.getElementById('rgNobres').insertAdjacentHTML('beforeend', linhaNobre({ dias: [6] })); },
  async salvarRegras(){
    const nobre = [...document.querySelectorAll('.v16-nobre')].map(l => ({ nome: l.querySelector('.nbNome').value,
      dias: [...l.querySelectorAll('.v16-dias input:checked')].map(i => Number(i.value)), de: l.querySelector('.nbDe').value, ate: l.querySelector('.nbAte').value,
      modo: l.querySelector('.nbModo').value, valor: String(numBR(l.querySelector('.nbVal').value || '0')) }));
    const p = { sinal_ativo: marcado('rgSinal'), sinal_todos: marcado('rgTodos'), sinal_nobre: marcado('rgNobre'), sinal_faltosos: marcado('rgFalt'),
      faltas_limite: v('rgLim'), sinal_modo: v('rgModo'), sinal_valor: String(numBR(v('rgVal'))), cancelar_horas: v('rgCanc'), politica: v('rgPol'),
      nobre, espera_ativo: marcado('rgEspera') };
    if (p.sinal_ativo && !p.sinal_todos && !p.sinal_nobre && !p.sinal_faltosos) return DB.toast('Escolha de quem cobrar o sinal.', 'aviso');
    if (!(await acao('regras_salvar', { p }, document.getElementById('rgSalvar')))) return;
    if (document.getElementById('rgDeus') && !(await acao('ia_ajustes_salvar', { p: { mensagem_deus: marcado('rgDeus') } }, null))) return;
    DB.toast('Regras salvas. Já valem no app.', 'sucesso'); navegar('regras');
  },
};

Object.assign(TITULOS, { espera: 'Lista de espera', sinais: 'Sinais e faltas', eventos: 'Eventos e noivos', vales: 'Vale-presente', niveis: 'Níveis e indicação',
  avaliacoes: 'Avaliações', temporeal: 'Tempo real', regras: 'Regras da agenda', meuplano: 'Meu plano DuoTech' });

/* ───────── AVISOS NO PAINEL (chegada, atraso, vaga, nota, sinal, vale, evento) ───────── */
if (!CONFIG.MODO_DEMO) {
  const CH = 'tp_avisos16_desde', ICO = { chegou: 'bi-door-open', atraso: 'bi-clock-history', espera: 'bi-hourglass-split', nota: 'bi-star-half', sinal: 'bi-qr-code', vale: 'bi-gift', evento: 'bi-box2-heart', desmarcou: 'bi-calendar-x' };
  const vistos = new Set(); let rodando = false;
  const som = () => { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.frequency.value = 988; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .4); o.start(t); o.stop(t + .45); } catch(_){} };
  async function checar(){
    if (rodando || document.getElementById('login-painel') && !document.getElementById('login-painel').hidden) return; rodando = true;
    try {
      const c = await Equipe.sb(); const { data: s } = await c.auth.getSession(); if (!s || !s.session) return;
      let desde = null; try { desde = localStorage.getItem(CH); } catch(_){}
      const { data, error } = await c.rpc('painel_avisos', { p_desde: desde || new Date().toISOString() });
      if (error || !data) return;
      try { localStorage.setItem(CH, data.agora); } catch(_){}
      const novos = (data.itens || []).filter(x => !vistos.has(x.id)); if (!novos.length) return;
      let box = document.getElementById('v15Avisos');
      if (!box) { box = document.createElement('div'); box.id = 'v15Avisos'; box.className = 'v15-avisos'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
      novos.forEach(x => { vistos.add(x.id);
        const el = document.createElement('div'); el.className = 'v15-aviso';
        el.innerHTML = `<div class="v15-aviso-ic ${x.tipo === 'atraso' || x.tipo === 'nota' ? 'emerg' : ''}"><i class="bi ${ICO[x.tipo] || 'bi-bell'}"></i></div>
          <div class="v15-aviso-tx"><span>${esc(x.titulo)}</span><strong>${esc(x.nome || '')}</strong><p>${esc(x.texto || '')}</p>
          <div class="v15-aviso-bt"><button onclick="this.closest('.v15-aviso').remove();navegar('${x.tela}')">Abrir</button><button onclick="this.closest('.v15-aviso').remove()">Ok</button></div></div>`;
        box.prepend(el); setTimeout(() => el.classList.add('on'), 20);
        if (x.tipo !== 'desmarcou') setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 300); }, 25000);
        if (x.tipo === 'desmarcou' && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
          try { new Notification('Cliente desmarcou o horário', { body: `${x.nome || 'Cliente'} · ${x.texto || ''}`, icon: CONFIG.SIMBOLO || CONFIG.LOGO || '', tag: x.id }); } catch(_){}
        }
        if (x.tipo === 'desmarcou' && window.AVISOS && AVISOS.guardar) AVISOS.guardar(x); });
      if (novos.some(x => x.tipo === 'desmarcou')) {
        if (window._telaAtual === 'agenda' && window.agendaInvalidar) { agendaInvalidar(); navegar('agenda'); }
        else if (['bhoje', 'bagenda', 'visao', 'inicio'].includes(window._telaAtual)) navegar(window._telaAtual);
      }
      const max = window.innerWidth < 700 ? 2 : 4;
      while (box.children.length > max) box.lastChild.remove();
      som();
      if (['espera', 'sinais', 'vales', 'eventos', 'avaliacoes'].includes(window._telaAtual)) navegar(window._telaAtual);
    } catch(_){} finally { rodando = false; }
  }
  setInterval(checar, 30000); setTimeout(checar, 6000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checar(); });
}

/* ───────── "Começar atendimento" na agenda (para o Tempo real) ───────── */
const obs = new MutationObserver(() => {
  document.querySelectorAll('#modal-ag-real [onclick*="AGENDA_REAL.concluir"]').forEach(b => {
    if (b.dataset.v16) return; b.dataset.v16 = '1';
    const id = (b.getAttribute('onclick').match(/'([^']+)'/) || [])[1]; if (!id || !window.AGENDA_REAL) return;
    const it0 = (AGENDA_REAL.itens || []).find(x => x.id === id), it = it0 ? Object.assign({}, it0.raw || {}, { status: it0.status }) : null;
    const notas = [];
    if (it && it.chegou_em) notas.push(`<i class="bi bi-door-open"></i> Chegou às ${hora(it.chegou_em)}`);
    if (it && it.atraso_min) notas.push(`<i class="bi bi-clock-history"></i> Avisou que atrasa ${it.atraso_min} min`);
    if (it && num(it.sinal_valor) > 0) notas.push(`<i class="bi bi-qr-code"></i> Sinal ${moeda(it.sinal_valor)}: ${it.sinal_pago ? 'pago' : it.sinal_informado_em ? 'cliente disse que pagou' : 'não pago'}`);
    if (notas.length) b.insertAdjacentHTML('beforebegin', `<div class="v16-notas">${notas.map(n => `<span>${n}</span>`).join('')}</div>`);
    if (it && it.status === 'em_atendimento') { b.insertAdjacentHTML('beforebegin', `<p class="text-sm verde" style="margin-bottom:8px"><i class="bi bi-stopwatch"></i> Em atendimento: o tempo está sendo medido.</p>`); return; }
    b.insertAdjacentHTML('beforebegin', `<button class="btn-modal secundario" style="margin-bottom:8px" onclick="AGENDA_REAL.status('${id}','em_atendimento')"><i class="bi bi-play-circle"></i> Começar atendimento</button>`);
  });
});
obs.observe(document.body, { childList: true, subtree: true });
})();
