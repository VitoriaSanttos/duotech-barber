/* ═══════════════════════════════════════════════
   pacote-cliente.js · versão 16 no app do cliente
   Cheguei / Vou atrasar · Nível no clube · Nota do atendimento (e Google) ·
   Lista de espera · Sinal por Pix · Horário nobre · Vale-presente ·
   Noivo e padrinhos · Indique um amigo
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc, moeda } = TP;
const $ = s => document.querySelector(s);
const FUSO = 'America/Sao_Paulo';
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const diaTxt = iso => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone: FUSO }).replace('.', '');
const dataTxt = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '');
const PER = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', qualquer: 'Qualquer horário' };
let R = {}, X = null, TOK = null, carregando = false;
const chamar = (n, a) => API.chamar ? API.chamar(n, Object.assign(n.startsWith('cliente_') ? { p_token: E.conta && E.conta.token } : {}, a)).catch(e => ({ erro: e.message })) : Promise.resolve(null);
const linkApp = () => location.origin + location.pathname;

/* guarda o código de indicação e o vale que vieram no link */
const QS = new URLSearchParams(location.search);
try { if (QS.get('ind')) localStorage.setItem('tp_ind', QS.get('ind').toUpperCase()); } catch(_){}

/* ───────── indicação (versão 20): o que cada um ganha, do jeito que a barbearia escolheu ───────── */
function premioTxt(I){
  if (!I) return '';
  const quando = { visita: 'quando ele cortar aqui pela primeira vez', assinatura: 'quando ele assinar um plano', qualquer: 'quando ele cortar ou assinar um plano' }[I.gatilho || 'visita'];
  const pts = (I.premio || 'pontos') !== 'desconto' && Number(I.pontos) ? `<b>${I.pontos} pontos</b> no clube` : '';
  const desc = (I.premio === 'desconto' || I.premio === 'ambos') && Number(I.desc_pct) ? `<b>${Number(I.desc_pct)}% de desconto</b> na sua mensalidade enquanto ele for assinante${Number(I.desc_max) ? ` (pode somar até ${Number(I.desc_max)}%)` : ''}` : '';
  return `Você ganha ${[pts, desc].filter(Boolean).join(' + ') || 'um presente da casa'} ${quando}.`;
}
const premioCurto = I => !I ? '' : (I.premio === 'desconto' || I.premio === 'ambos') && Number(I.desc_pct)
  ? `Ganhe ${Number(I.desc_pct)}% na mensalidade${I.premio === 'ambos' && Number(I.pontos) ? ` + ${I.pontos} pontos` : ''} por amigo assinante.`
  : `Ganhe ${I.pontos} pontos ${I.gatilho === 'assinatura' ? 'quando ele assinar' : 'quando ele cortar aqui'}.`;
let INFO = null, INFO_TOK = null;
async function carregarInfo(){ const r = await chamar('cliente_indicacao_info', {}); INFO = (r && !r.erro && !r.sair) ? r : {}; if (E.aba === 'conta') TP.desenhar(); }

/* ───────── horário nobre ───────── */
function nobre(iso){
  const d = new Date(iso), dow = Number(new Date(d.toLocaleString('en-US', { timeZone: FUSO })).getDay()), h = hora(iso);
  return (R.nobre || []).find(r => (r.dias || []).includes(dow) && h >= r.de && h < r.ate) || null;
}
const extraNobre = (r, preco) => !r ? 0 : r.modo === 'pct' ? Math.round(preco * r.valor) / 100 : Number(r.valor);
const servico = () => E.dados.servicos.find(x => x.id === E.servico);
function sinalPrevisto(iso){
  const s = R.sinal || {}, sv = servico(); if (!s.ativo || !sv || !iso) return 0;
  if (E.painel && E.painel.plano && E.painel.plano.status === 'ativo') return 0;
  const nb = nobre(iso); if (!(s.todos || (s.nobre && nb))) return 0;
  const total = sv.preco + extraNobre(nb, sv.preco);
  return Math.min(total, s.modo === 'pct' ? Math.round(total * s.valor) / 100 : Number(s.valor));
}
function tagHora(iso){ const r = nobre(iso), s = servico(); if (!r || !s) return ''; return `<small class="tag-nobre">+${moeda(extraNobre(r, s.preco))}</small>`; }
function precoBarra(s, iso, txt){ const r = iso && nobre(iso); return r ? `${moeda(s.preco + extraNobre(r, s.preco))} <small class="nobre-txt">${esc(r.nome || 'horário nobre')}</small>` : txt; }
function depoisHoras(){
  let h = '';
  const sn = sinalPrevisto(E.hora);
  if (sn > 0) h += `<p class="pac-politica"><i class="bi bi-shield-check"></i> Este horário pede um sinal de <b>${moeda(sn)}</b> pelo Pix. ${R.sinal.politica ? esc(R.sinal.politica) : 'Ele é descontado no dia.'}</p>`;
  else if ((R.sinal || {}).ativo && R.sinal.politica && (R.sinal.todos)) h += `<p class="pac-politica"><i class="bi bi-shield-check"></i> ${esc(R.sinal.politica)}</p>`;
  if (R.espera && E.dia) h += `<button class="pac-link" data-pac="espera"><i class="bi bi-hourglass-split"></i> ${(() => { const b = E.barbeiro && (E.dados.barbeiros || []).find(x => x.id === E.barbeiro); return b ? `Quer mesmo com ${esc(b.nome.split(' ')[0])}? <b>Avise-me se abrir vaga</b>` : 'Não achou o horário que queria? <b>Entrar na lista de espera</b>'; })()}</button>`;
  return h;
}

/* ───────── topo: hoje, sinal, nota, vaga aberta, nível ───────── */
function htmlTopo(){
  if (!E.conta) { TOK = null; X = null; return ''; }
  if (E.conta.token !== TOK) { TOK = E.conta.token; X = null; carregarExtras(); return ''; }
  if (!X) return '';
  let h = '';
  X.hoje.forEach(a => {
    h += `<div class="pac-faixa"><i class="bi bi-calendar-check"></i><span><b>Hoje às ${hora(a.inicio)}</b>${esc(a.servico)}${a.barbeiro ? ' com ' + esc(a.barbeiro.split(' ')[0]) : ''}
      ${a.chegou ? '<small class="ok">A barbearia já sabe que você chegou ✓</small>' : a.atraso ? `<small>Avisamos que você atrasa ${a.atraso} min</small>` : ''}</span>
      ${a.chegou ? '' : `<div class="pac-bts"><button class="btn btn-ouro" data-pac="cheguei" data-pv="${a.id}">Cheguei</button>
        <button class="btn btn-borda" data-pac="atraso" data-pv="${a.id}">Vou atrasar</button></div>`}</div>`;
  });
  X.sinais.filter(s => !s.informado).forEach(s => {
    h += `<button class="pac-faixa pac-clica" data-pac="pix-sinal" data-pv="${s.id}"><i class="bi bi-qr-code"></i><span><b>Falta o sinal de ${moeda(s.valor)}</b>${esc(s.servico)} · ${esc(diaTxt(s.inicio))} ${hora(s.inicio)}</span><i class="bi bi-chevron-right"></i></button>`;
  });
  X.espera.filter(w => w.status === 'avisado').forEach(w => {
    h += `<button class="pac-faixa pac-clica destaque" data-pac="vaga" data-pv="${w.id}"><i class="bi bi-bell"></i><span><b>Abriu um horário!</b>${esc(dataTxt(w.data))}${w.vaga ? ' às ' + esc(w.vaga) : ''}. Toque para agendar.</span><i class="bi bi-chevron-right"></i></button>`;
  });
  if (X.avaliar) h += `<button class="pac-faixa pac-clica" data-pac="avaliar"><i class="bi bi-star"></i><span><b>Como foi seu ${esc(X.avaliar.servico.toLowerCase())}?</b>${X.avaliar.barbeiro ? 'com ' + esc(X.avaliar.barbeiro.split(' ')[0]) + ' · ' : ''}toque para dar sua nota</span><i class="bi bi-chevron-right"></i></button>`;
  if (X.nivel && X.nivel.nome) h += `<button class="pac-nivel" data-pac="nivel"><i class="bi bi-award-fill"></i><span>Nível <b>${esc(X.nivel.nome)}</b> · ${X.nivel.visitas} corte(s) em ${X.nivel.meses} meses${X.nivel.proximo ? ` · faltam ${X.nivel.faltam} para ${esc(X.nivel.proximo)}` : ''}</span><i class="bi bi-chevron-right"></i></button>`;
  return h;
}

/* ───────── fim da aba Agendar: presentes e eventos ───────── */
function htmlAgendarFim(){
  const cards = [];
  if (R.eventos && R.eventos.length) cards.push(['evento', 'bi-box2-heart', 'Noivo e padrinhos', 'Uma experiência de fé para o noivo e os padrinhos: oração, louvor e a presença de Deus. Peça um orçamento.']);
  if (R.vale) cards.push(['vale', 'bi-gift', 'Vale-presente', 'Presenteie alguém com um corte. Pague no Pix e mande pelo WhatsApp.']);
  if (R.indica) cards.push(['indica', 'bi-people', 'Indique um amigo', premioCurto(R.indica)]);
  if (!cards.length) return '';
  return `<section class="secao"><div class="pac-cards">${cards.map(([k, i, t, d]) => `<button class="pac-card" data-pac="${k}"><i class="bi ${i}"></i><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div></section>`;
}

/* ───────── Minha conta ───────── */
function htmlConta(){
  if (!X) return '';
  let h = '';
  if (X.nivel && X.nivel.nome) h += `<div class="lista"><h4>Meu nível</h4><button class="item pac-item" data-pac="nivel"><div class="ic"><i class="bi bi-award-fill"></i></div>
    <div class="tx"><b>${esc(X.nivel.nome)}${X.nivel.beneficio ? ' · ' + esc(X.nivel.beneficio) : ''}</b><span>${X.nivel.criterio === 'gasto' ? `${moeda(X.nivel.visitas)} em atendimentos` : `${X.nivel.visitas} corte(s)`} nos últimos ${X.nivel.meses} meses${X.nivel.proximo ? ` · faltam ${X.nivel.criterio === 'gasto' ? moeda(X.nivel.faltam) : X.nivel.faltam} para ${esc(X.nivel.proximo)}` : ' · você está no nível mais alto'}</span>
    ${X.nivel.proximo ? `<div class="pac-barra"><i style="width:${Math.min(100, Math.round(X.nivel.visitas / (X.nivel.visitas + X.nivel.faltam) * 100))}%"></i></div>` : ''}</div></button></div>`;
  if (X.indicacao) {
    const ind = X.indicacao;
    if (E.conta && INFO_TOK !== E.conta.token) { INFO_TOK = E.conta.token; INFO = null; carregarInfo(); }
    const I = INFO || {};
    h += `<div class="lista"><h4>Indique um amigo</h4>
      ${I.quem_me_indicou ? `<div class="item"><div class="ic"><i class="bi bi-hand-thumbs-up"></i></div><div class="tx"><b>Você chegou por indicação de ${esc(I.quem_me_indicou)}</b><span>Bem-vindo à casa!</span></div></div>` : ''}
      <div class="item"><div class="ic"><i class="bi bi-people"></i></div>
      <div class="tx"><b>${ind.indicados} indicado(s)${ind.pontos ? ` · ${ind.pontos} pontos ganhos` : ''}${Number(I.meu_desconto) ? ` · ${Number(I.meu_desconto)}% de desconto no plano` : ''}</b><span>${premioTxt(R.indica)}</span></div>
      <button class="btn btn-ouro" data-pac="indica">Convidar</button></div>
      ${(I.amigos || []).length ? `<div class="item"><div class="tx"><span>${I.amigos.map(a => `${esc(a.nome)} ${a.situacao === 'assinante' ? '✅ assinante' : a.situacao === 'cliente' ? '✂️ já cortou' : '⏳ ainda não veio'}`).join(' · ')}</span></div></div>` : ''}
      ${Number(I.meu_desconto) && !I.tenho_plano ? `<div class="item"><div class="tx"><span>Assine um plano para usar o seu desconto de ${Number(I.meu_desconto)}%.</span></div></div>` : ''}
      ${ind.pode_usar ? `<div class="item"><div class="tx"><span>Alguém te indicou?</span></div><button class="btn btn-borda" data-pac="usar-codigo">Tenho um código</button></div>` : ''}</div>`;
  }
  if (X.espera.length) h += `<div class="lista"><h4>Lista de espera</h4>${X.espera.map(w => `<div class="item"><div class="ic"><i class="bi bi-hourglass-split"></i></div>
    <div class="tx"><b>${esc(dataTxt(w.data))} · ${PER[w.periodo]}</b><span>${w.status === 'avisado' ? `Abriu horário${w.vaga ? ' às ' + esc(w.vaga) : ''}!` : 'Te avisamos se abrir um horário'}${w.servico ? ' · ' + esc(w.servico) : ''}</span></div>
    ${w.status === 'avisado' ? `<button class="btn btn-ouro" data-pac="vaga" data-pv="${w.id}">Agendar</button>` : `<button class="btn btn-borda" data-pac="sair-espera" data-pv="${w.id}">Sair</button>`}</div>`).join('')}</div>`;
  if (X.vales.length) h += `<div class="lista"><h4>Vales-presente</h4>${X.vales.map(v => `<div class="item"><div class="ic"><i class="bi bi-gift"></i></div>
    <div class="tx"><b>${moeda(v.valor)} para ${esc(v.para || '')}</b><span>${v.status === 'ativo' ? `Código <b>${esc(v.codigo)}</b>${Number(v.saldo) < Number(v.valor) ? ' · saldo ' + moeda(v.saldo) : ''}` : v.status === 'aguardando' ? (v.informado ? 'Pix enviado · a barbearia vai confirmar' : 'Aguardando o Pix') : v.status === 'usado' ? 'Já usado' : 'Cancelado'}</span></div>
    ${v.status === 'ativo' ? `<button class="btn btn-ouro" data-pac="enviar-vale" data-pv="${v.id}">Enviar</button>` : v.status === 'aguardando' && !v.informado ? `<button class="btn btn-borda" data-pac="pix-vale" data-pv="${v.id}">Pagar</button>` : ''}</div>`).join('')}</div>`;
  if (X.eventos.length) h += `<div class="lista"><h4>Eventos</h4>${X.eventos.map(ev => `<div class="item"><div class="ic"><i class="bi bi-box2-heart"></i></div>
    <div class="tx"><b>${esc(ev.pacote || 'Evento')} · ${esc(dataTxt(ev.data))} ${esc(ev.hora)}</b><span>${ev.pessoas} pessoa(s) · ${{ novo: 'Aguardando orçamento', orcado: 'Orçamento: ' + moeda(ev.valor), confirmado: 'Confirmado · ' + moeda(ev.valor), recusado: 'Não foi possível', realizado: 'Realizado' }[ev.status] || ev.status}${ev.resposta ? ` · “${esc(ev.resposta)}”` : ''}</span></div></div>`).join('')}</div>`;
  return h;
}

/* ───────── carregar ───────── */
async function carregarExtras(){
  if (!E.conta || carregando) return; carregando = true;
  const r = await chamar('cliente_extras', {}); carregando = false;
  if (!r || r.erro || r.sair) return;
  X = r;
  // código de indicação guardado do link
  let cod = null; try { cod = localStorage.getItem('tp_ind'); } catch(_){}
  if (cod && X.indicacao && X.indicacao.pode_usar) {
    const u = await chamar('cliente_indicacao_usar', { p_codigo: cod });
    try { localStorage.removeItem('tp_ind'); } catch(_){}
    if (u && u.ok) { TP.toast(`Indicação de ${u.quem} registrada! Você ganha ${u.bonus} pontos no primeiro corte.`); X.indicacao.pode_usar = false; }
  }
  if (E.P) TP.desenhar();
}
const recarregar = async () => { X = null; TOK = null; TP.desenhar(); };

/* ───────── folhas ───────── */
function folhaPix(titulo, valor, ref, tipo, id, texto){
  const e = E.dados.empresa;
  if (!(e.pix_chave && e.pix_tipo)) { TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>${titulo}</h3><p>Pague ${moeda(valor)} direto na barbearia ou fale com ela pelo WhatsApp.</p>`); return; }
  const cod = PIX.payload({ tipo: e.pix_tipo, chave: e.pix_chave, nome: e.pix_nome || e.nome, cidade: e.pix_cidade || 'BRASIL', valor,
    txid: tipo.toUpperCase() + String(ref || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 14), descricao: titulo.slice(0, 30) });
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${titulo}</h3>${texto ? `<p style="margin-bottom:10px">${texto}</p>` : ''}
    <div class="pix-valor">${moeda(valor)}</div>
    <div class="pix-qr">${PIX.qrSvg(cod)}</div>
    <div class="pix-cola"><code id="pacPixCod">${esc(cod)}</code></div>
    <button class="btn btn-ouro btn-largo" data-pac="copiar"><i class="bi bi-copy"></i> Copiar código Pix</button>
    <button class="btn btn-preto btn-largo" style="margin-top:10px" data-pac="paguei-${tipo}" data-pv="${id}"><i class="bi bi-check2-circle"></i> Já paguei</button>
    ${tipo === 'sinal' && PALAVRA ? MENSAGEM_DEUS.html(PALAVRA, esc) : ''}`);
}
let DEUS = true, PALAVRA = null;
async function posAgendar(r){
  PALAVRA = DEUS && window.MENSAGEM_DEUS ? MENSAGEM_DEUS.sortear() : null;
  const suc = document.querySelector('#folha .sucesso');
  if (PALAVRA && suc) { const p = suc.querySelector('p'); (p || suc.firstElementChild).insertAdjacentHTML('afterend', MENSAGEM_DEUS.html(PALAVRA, esc)); }
  const s = await chamar('link_sinal', { p_ag: r.id });
  if (!s || !(Number(s.valor) > 0) || s.pago) return;
  folhaPix('Garanta seu horário', Number(s.valor), r.id, 'sinal', r.id,
    `<b>${esc(r.servico)}</b> · ${esc(diaTxt(r.inicio))} às ${hora(r.inicio)}${s.nobre ? ` · inclui ${moeda(s.nobre)} do horário nobre` : ''}.<br>${s.politica ? esc(s.politica) : 'O sinal é descontado no dia.'}${s.prazo_min ? ` <b>Pague em até ${s.prazo_min} min para não perder o horário.</b>` : ''}${s.cancelar_horas ? ` Cancelando até ${s.cancelar_horas}h antes, ele volta para você.` : ''}`);
}
function folhaAvaliar(){
  const a = X.avaliar;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Sua nota</h3><p>${esc(a.servico)}${a.barbeiro ? ' com ' + esc(a.barbeiro) : ''} · ${esc(diaTxt(a.inicio))}</p>
    <div class="pac-estrelas" role="radiogroup" aria-label="Nota de 1 a 5">${[1, 2, 3, 4, 5].map(n => `<button data-pac="nota" data-pv="${n}" role="radio" aria-checked="false" aria-label="${n} estrela(s)"><i class="bi bi-star"></i></button>`).join('')}</div>
    <div class="campo"><label for="pacCom">Quer contar algo? (opcional)</label><input id="pacCom" maxlength="300"></div>
    <button class="btn btn-ouro btn-largo" data-pac="enviar-nota" disabled id="pacNotaOk">Enviar nota</button>`);
}
function folhaNivel(){
  const n = X.nivel;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3><i class="bi bi-award-fill" style="color:var(--ouro)"></i> Nível ${esc(n.nome)}</h3>
    <p style="margin-bottom:12px">Você fez <b>${n.visitas} corte(s)</b> nos últimos ${n.meses} meses.${n.proximo ? ` Faltam <b>${n.faltam}</b> para chegar no ${esc(n.proximo)}.` : ' Você está no nível mais alto. Obrigado pela confiança!'}</p>
    <div class="pac-niveis">${(n.lista || []).map(l => `<div class="${l.nome === n.nome ? 'atual' : ''}"><b>${esc(l.nome)}</b><small>a partir de ${l.min} corte(s)</small>${l.beneficio ? `<span>${esc(l.beneficio)}</span>` : ''}</div>`).join('')}</div>
    <p class="aviso">O nível conta os atendimentos concluídos nos últimos ${n.meses} meses.</p>`);
}
function folhaEspera(){
  if (!E.conta) { TP.abrirLogin('Entre para entrar na lista de espera.', folhaEspera); return; }
  const s = servico(), b = E.dados.barbeiros.find(x => x.id === E.barbeiro);
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Lista de espera</h3><p style="margin-bottom:12px">${esc(dataTxt(E.dia))}${s ? ' · ' + esc(s.nome) : ''}${b ? ' com ' + esc(b.nome.split(' ')[0]) : ''}. Se alguém cancelar, a barbearia te avisa.</p>
    <div class="opcs-pag">${Object.entries(PER).map(([k, t], i) => `<label class="opc-pag"><input type="radio" name="pacPer" value="${k}" ${i === 3 ? 'checked' : ''}><span><b>${t}</b></span></label>`).join('')}</div>
    <button class="btn btn-ouro btn-largo" style="margin-top:14px" data-pac="espera-ok">Entrar na lista</button>`);
}
function folhaVale(){
  if (!E.conta) { TP.abrirLogin('Entre para comprar um vale-presente.', folhaVale); return; }
  const vals = (R.vale.valores || [50, 100, 150]);
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3><i class="bi bi-gift" style="color:var(--ouro)"></i> Vale-presente</h3><p style="margin-bottom:12px">Vale por ${R.vale.meses} meses depois do pagamento.</p>
    <div class="chips">${vals.map(v => `<button class="chip" data-pac="vale-valor" data-pv="${v}">${moeda(v)}</button>`).join('')}</div>
    <div class="campo"><label for="pacVal">Valor</label><input id="pacVal" inputmode="decimal" placeholder="Ex.: 100"></div>
    <div class="campo"><label for="pacPara">Para quem</label><input id="pacPara" maxlength="60" placeholder="Nome de quem vai ganhar"></div>
    <div class="campo"><label for="pacMsg">Mensagem (opcional)</label><input id="pacMsg" maxlength="200" placeholder="Feliz aniversário!"></div>
    <button class="btn btn-ouro btn-largo" data-pac="vale-ok">Continuar para o Pix</button>`);
}
function textoEvento(){
  const t = (R.eventos_texto || '').trim();
  if (!t) return '<p style="margin-bottom:12px">Peça um orçamento. A barbearia responde e confirma com você.</p>';
  let h = '<div class="pac-exp">', lista = false;
  t.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
    if (l.startsWith('-')) { if (!lista) { h += '<ul>'; lista = true; } h += '<li>' + esc(l.replace(/^-\s*/, '')) + '</li>'; return; }
    if (lista) { h += '</ul>'; lista = false; }
    h += l.length <= 40 && !/[.!?]$/.test(l) ? '<h4>' + esc(l) + '</h4>' : '<p>' + esc(l) + '</p>';
  });
  return h + (lista ? '</ul>' : '') + '</div>';
}
function folhaEvento(){
  if (!E.conta) { TP.abrirLogin('Entre para pedir um orçamento.', folhaEvento); return; }
  const P = R.eventos, amanha = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE');
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3><i class="bi bi-box2-heart" style="color:var(--ouro)"></i> Noivo e padrinhos</h3>${textoEvento()}
    <div class="opcs-pag">${P.map((p, i) => `<label class="opc-pag"><input type="radio" name="pacPac" value="${p.id}" ${i === 0 ? 'checked' : ''} data-pac-calc><span><b>${esc(p.nome)}</b><small>${esc(p.descricao || '')}</small><small>${Number(p.preco_pessoa) === 0 ? `<b>${moeda(p.preco_noivo)}</b> · pacote fechado${p.pessoas_max ? ` para o noivo + ${p.pessoas_max - 1} padrinho${p.pessoas_max - 1 === 1 ? '' : 's'}` : ''}` : `Noivo ${moeda(p.preco_noivo)} + ${moeda(p.preco_pessoa)} por padrinho`}</small></span></label>`).join('')}</div>
    <div class="campo-row2"><div class="campo"><label for="pacData">Data</label><input id="pacData" type="date" min="${amanha}"></div>
      <div class="campo"><label for="pacHora">Horário de início</label><input id="pacHora" type="time" value="08:00"></div></div>
    <div class="campo"><label for="pacPes">Quantas pessoas (com o noivo)</label><input id="pacPes" type="number" min="1" max="30" value="${(P[0] && P[0].pessoas_max) || 4}" data-pac-calc></div>
    <div class="opcs-pag"><label class="opc-pag"><input type="radio" name="pacLoc" value="barbearia" checked data-pac-calc><span><b>Na barbearia</b></span></label>
      <label class="opc-pag"><input type="radio" name="pacLoc" value="externo" data-pac-calc><span><b>No local do evento</b><small>o valor final pode mudar</small></span></label></div>
    <div class="campo" id="pacEndC" hidden style="margin-top:10px"><label for="pacEnd">Endereço</label><input id="pacEnd" maxlength="200"></div>
    <div class="campo"><label for="pacObs">Recado (opcional)</label><input id="pacObs" maxlength="300" placeholder="Ex.: casamento às 16h"></div>
    <div class="emerg-total"><span>Estimativa</span><b id="pacEst">—</b></div>
    <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-pac="evento-ok">Pedir orçamento</button>`);
  calcEvento();
}
function calcEvento(){
  const id = (document.querySelector('input[name=pacPac]:checked') || {}).value, p = (R.eventos || []).find(x => x.id === id);
  if (p && p.pessoas_max && $('#pacPes') && $('#pacPes').dataset.pk !== id) { $('#pacPes').value = p.pessoas_max; }
  const n = Math.max(1, Number(($('#pacPes') || {}).value) || 1);
  const ext = (document.querySelector('input[name=pacLoc]:checked') || {}).value === 'externo';
  if ($('#pacEndC')) $('#pacEndC').hidden = !ext;
  if (p && p.pessoas_max && $('#pacPes')) { $('#pacPes').max = p.pessoas_max; if (Number($('#pacPes').value) > p.pessoas_max || $('#pacPes').dataset.pk !== id) { $('#pacPes').value = p.pessoas_max; } $('#pacPes').dataset.pk = id; }
  if ($('#pacEst') && p) $('#pacEst').textContent = moeda(Number(p.preco_noivo) + Number(p.preco_pessoa) * (n - 1)) + (ext ? ' + deslocamento' : '');
}
async function folhaIndica(){
  if (!E.conta) { TP.abrirLogin('Entre para pegar seu código de indicação.', folhaIndica); return; }
  const r = await chamar('cliente_codigo_indicacao', {}); if (!r || !r.codigo) { TP.toast((r && r.erro) || 'Não deu certo.'); return; }
  const link = `${linkApp()}?ind=${r.codigo}`, msg = `Bora cortar na ${E.P.nome} ${E.P.tipo}! Cria sua conta pelo link e usa meu código ${r.codigo}: ${link}`;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3><i class="bi bi-people" style="color:var(--ouro)"></i> Indique um amigo</h3>
    <p>Seu amigo cria a conta pelo seu link. ${premioTxt(R.indica)}${R.indica.bonus ? ` Ele ganha ${R.indica.bonus} pontos de boas-vindas.` : ''}</p>
    <p class="miudo" style="margin-top:6px">Quando ele chegar, a barbearia já vê que foi você quem indicou.</p>
    <div class="pac-codigo">${esc(r.codigo)}</div>
    <a class="btn btn-wa btn-largo" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}"><i class="bi bi-whatsapp"></i> Mandar no WhatsApp</a>`);
}

/* ───────── cliques ───────── */
let nota = 0;
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-pac]'); if (!el) return;
  const a = el.dataset.pac, pv = el.dataset.pv;
  if (a === 'cheguei') { el.disabled = true; const r = await chamar('cliente_chegada', { p_ag: pv, p_tipo: 'cheguei' });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; } TP.toast('Pronto! Avisamos que você chegou.'); recarregar(); }
  if (a === 'atraso') TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Vai atrasar quanto?</h3>
    <p style="margin-bottom:12px">A barbearia fica sabendo na hora.</p><div class="pac-bts grade">${[5, 10, 15, 20].map(m => `<button class="btn btn-borda" data-pac="atraso-ok" data-pv="${pv}|${m}">${m} min</button>`).join('')}</div>`);
  if (a === 'atraso-ok') { const [id, m] = pv.split('|'); const r = await chamar('cliente_chegada', { p_ag: id, p_tipo: 'atraso', p_min: Number(m) });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); return; } TP.fecharFolha(); TP.toast(`Avisado: você chega uns ${m} min depois.`); recarregar(); }
  if (a === 'pix-sinal') { const s = X.sinais.find(x => x.id === pv); folhaPix('Sinal do seu horário', Number(s.valor), s.id, 'sinal', s.id, `${esc(s.servico)} · ${esc(diaTxt(s.inicio))} às ${hora(s.inicio)}`); }
  if (a === 'copiar') { const t = $('#pacPixCod').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { el.innerHTML = '<i class="bi bi-check2"></i> Código copiado!'; }, () => TP.toast('Segure e copie o código')); }
  if (a === 'paguei-sinal') { el.disabled = true; await chamar('link_sinal_informar', { p_ag: pv }); TP.fecharFolha(); TP.toast('Obrigado! A barbearia vai conferir o Pix.'); recarregar(); }
  if (a === 'paguei-vale') { el.disabled = true; await chamar('cliente_vale_informar', { p_id: pv }); TP.fecharFolha(); TP.toast('Obrigado! Quando a barbearia confirmar, o código aparece em Minha conta.'); recarregar(); }
  if (a === 'avaliar') { nota = 0; folhaAvaliar(); }
  if (a === 'nota') { nota = Number(pv); document.querySelectorAll('.pac-estrelas button').forEach((b, i) => { b.classList.toggle('on', i < nota); b.setAttribute('aria-checked', i === nota - 1); b.innerHTML = `<i class="bi bi-star${i < nota ? '-fill' : ''}"></i>`; }); $('#pacNotaOk').disabled = false; }
  if (a === 'enviar-nota') { el.disabled = true; const r = await chamar('cliente_avaliar', { p_ag: X.avaliar.id, p_nota: nota, p_comentario: $('#pacCom').value });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-heart-fill"></i></div><h3>Obrigado!</h3>
      ${r.google ? `<p>Que bom que gostou! Pode deixar essa nota no Google também? Ajuda muito a barbearia.</p>
        <a class="btn btn-ouro btn-largo" style="margin-top:12px" href="${esc(r.google)}" target="_blank" rel="noopener"><i class="bi bi-google"></i> Avaliar no Google</a>`
      : nota <= 3 ? '<p>Sentimos muito. O Thiago vai ver sua mensagem e falar com você.</p>' : '<p>Sua nota ajuda a gente a melhorar sempre.</p>'}
      <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Fechar</button></div>`);
    X.avaliar = null; TP.desenhar(); }
  if (a === 'nivel') folhaNivel();
  if (a === 'espera') folhaEspera();
  if (a === 'espera-ok') { el.disabled = true; const r = await chamar('cliente_espera_entrar', { p_servico: E.servico, p_barbeiro: E.barbeiro, p_data: E.dia, p_periodo: (document.querySelector('input[name=pacPer]:checked') || {}).value });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; } TP.fecharFolha(); TP.toast('Pronto! Te avisamos se abrir um horário.'); recarregar(); }
  if (a === 'sair-espera') { await chamar('cliente_espera_sair', { p_id: pv }); TP.toast('Você saiu da lista.'); recarregar(); }
  if (a === 'vaga') { const w = X.espera.find(x => x.id === pv); E.servico = w.servico_id || E.servico; E.barbeiro = w.barbeiro_id || null; E.dia = w.data; E.aba = 'agendar'; TP.desenhar();
    TP.carregarHoras(); setTimeout(() => { const s = $('#secDia'); if (s) s.scrollIntoView({ behavior: 'smooth' }); }, 300); }
  if (a === 'vale') folhaVale();
  if (a === 'vale-valor') { $('#pacVal').value = pv; document.querySelectorAll('[data-pac="vale-valor"]').forEach(b => b.classList.toggle('sel', b === el)); }
  if (a === 'vale-ok') { el.disabled = true; const valor = Number(String($('#pacVal').value).replace(/\./g, '').replace(',', '.'));
    const r = await chamar('cliente_vale_comprar', { p_valor: valor, p_para: $('#pacPara').value, p_mensagem: $('#pacMsg').value });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    folhaPix('Vale-presente', r.valor, r.id, 'vale', r.id, `Para <b>${esc($('#pacPara') ? $('#pacPara').value : '')}</b>. Depois que a barbearia confirmar o Pix, o código aparece em Minha conta para você mandar.`); MEUS(); }
  if (a === 'pix-vale') { const v = X.vales.find(x => x.id === pv); folhaPix('Vale-presente', Number(v.valor), v.id, 'vale', v.id, `Para <b>${esc(v.para || '')}</b>.`); }
  if (a === 'enviar-vale') { const v = X.vales.find(x => x.id === pv);
    const msg = `🎁 Vale-presente para ${v.para}\nValor: ${moeda(v.saldo)}\nCódigo: ${v.codigo}\n${v.mensagem ? '“' + v.mensagem + '”\n' : ''}Agende em ${linkApp()}?vale=${v.codigo}`;
    window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }
  if (a === 'evento') folhaEvento();
  if (a === 'evento-ok') { el.disabled = true;
    const r = await chamar('cliente_evento_pedir', { p_pacote: (document.querySelector('input[name=pacPac]:checked') || {}).value, p_data: $('#pacData').value || null,
      p_hora: $('#pacHora').value, p_pessoas: Number($('#pacPes').value), p_local: (document.querySelector('input[name=pacLoc]:checked') || {}).value,
      p_endereco: $('#pacEnd').value || null, p_obs: $('#pacObs').value || null });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-box2-heart"></i></div><h3>Pedido enviado!</h3><p>Estimativa: <b>${moeda(r.estimativa)}</b>. A barbearia manda o orçamento pelo WhatsApp e você acompanha em Minha conta.</p>
      <button class="btn btn-borda btn-largo" style="margin-top:10px" data-ir="conta">Ver em Minha conta</button></div>`); MEUS(); }
  if (a === 'indica') folhaIndica();
  if (a === 'usar-codigo') TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Código de indicação</h3>
    <div class="campo"><label for="pacCod">Código de quem te indicou</label><input id="pacCod" maxlength="12" style="text-transform:uppercase"></div>
    <button class="btn btn-ouro btn-largo" data-pac="codigo-ok">Usar código</button>`);
  if (a === 'codigo-ok') { const r = await chamar('cliente_indicacao_usar', { p_codigo: $('#pacCod').value });
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); return; } TP.fecharFolha(); TP.toast(`Indicação de ${r.quem} registrada!`); INFO_TOK = null; recarregar(); }
});
document.addEventListener('change', ev => { if (ev.target.matches('[data-pac-calc]')) calcEvento(); });
document.addEventListener('input', ev => { if (ev.target.id === 'pacPes') calcEvento(); });
const MEUS = () => { X = null; TOK = null; };

/* vale recebido pelo link (?vale=CÓDIGO) */
async function valeDoLink(){
  const cod = QS.get('vale'); if (!cod) return;
  const r = await chamar('link_vale_consultar', { p_codigo: cod });
  if (!r || r.erro) return;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <div class="pac-vale"><small>Vale-presente</small><b>${moeda(r.saldo)}</b><span>para ${esc(r.para || '')}${r.de ? ' · de ' + esc(r.de) : ''}</span>${r.mensagem ? `<em>“${esc(r.mensagem)}”</em>` : ''}<code>${esc(cod.toUpperCase())}</code></div>
    <p class="aviso">${r.vencido ? 'Este vale venceu.' : `Mostre o código no balcão${r.validade ? '. Vale até ' + new Date(r.validade + 'T12:00:00').toLocaleDateString('pt-BR') : ''}.`}</p>
    <button class="btn btn-ouro btn-largo" style="margin-top:10px" data-fechar>Agendar meu horário</button>`);
}

/* sinal pelo link do WhatsApp (?sinal=ID) */
async function sinalDoLink(){
  const id = QS.get('sinal'); if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const r = await chamar('link_confirmacao', { p_ag: id });
  if (!r || r.erro) { TP.toast((r && r.erro) || 'Horário não encontrado.'); return; }
  const s = await chamar('link_sinal', { p_ag: id });
  if (!s || !(Number(s.valor) > 0)) { TP.toast('Esse horário não precisa de sinal.'); return; }
  if (s.pago) { TP.toast('O sinal desse horário já está pago. Obrigado!'); return; }
  folhaPix('Garanta seu horário', Number(s.valor), id, 'sinal', id,
    `<b>${esc(r.servico)}</b> · ${esc(diaTxt(r.inicio))} às ${hora(r.inicio)}${s.nobre ? ` · inclui ${moeda(s.nobre)} do horário nobre` : ''}.<br>${s.politica ? esc(s.politica) : 'O sinal é descontado no dia.'}${s.prazo_min ? ` <b>Pague em até ${s.prazo_min} min para não perder o horário.</b>` : ''}`);
}
/* confirmação pelo link (?confirmar=ID) */
async function confirmarDoLink(){
  const id = QS.get('confirmar'); if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const r = await chamar('link_confirmacao', { p_ag: id });
  if (!r || r.erro) { TP.toast((r && r.erro) || 'Horário não encontrado.'); return; }
  const m = r.mensagem_deus && window.MENSAGEM_DEUS ? MENSAGEM_DEUS.sortear(id) : null;
  const info = `<p style="margin-bottom:12px"><b>${esc(r.servico)}</b>${r.barbeiro ? ' com ' + esc(r.barbeiro.split(' ')[0]) : ''}<br>${esc(diaTxt(r.inicio))} às ${hora(r.inicio)} · ${moeda(r.valor)}</p>`;
  const fim = r.status === 'cancelado' ? '<p class="aviso">Este horário foi desmarcado.</p>' : r.passou ? '<p class="aviso">Este horário já passou.</p>'
    : r.confirmou ? '<p class="aviso" style="color:var(--verde)"><i class="bi bi-check2-circle"></i> Você já confirmou. Te esperamos!</p>'
    : `<button class="btn btn-ouro btn-largo" data-pac="conf-sim" data-pv="${id}"><i class="bi bi-check2-circle"></i> Confirmar presença</button>
       ${r.pode_cancelar ? `<button class="btn btn-borda btn-largo" style="margin-top:8px" data-pac="conf-nao" data-pv="${id}">Não vou poder ir</button>`
         : `<p class="aviso">Para desmarcar com menos de ${r.cancelar_horas}h, fale com a barbearia pelo WhatsApp.</p>`}`;
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${r.cliente ? 'Oi, ' + esc(r.cliente) + '!' : 'Seu horário'}</h3>${info}${fim}${m ? MENSAGEM_DEUS.html(m, esc) : ''}`);
}
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-pac="conf-sim"],[data-pac="conf-nao"]'); if (!el) return;
  const sim = el.dataset.pac === 'conf-sim';
  if (!sim && !el.dataset.ok) { el.dataset.ok = '1'; el.textContent = 'Toque de novo para desmarcar'; return; }
  el.disabled = true;
  const r = await chamar('link_confirmar', { p_ag: el.dataset.pv, p_acao: sim ? 'confirmar' : 'cancelar' });
  if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
  TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-${sim ? 'check-circle-fill' : 'calendar-x'}"></i></div>
    <h3>${sim ? 'Confirmado!' : 'Horário desmarcado'}</h3><p>${sim ? 'Obrigado! Te esperamos.' : 'Quando quiser, é só agendar de novo pelo app.'}</p>
    <button class="btn btn-borda btn-largo" style="margin-top:12px" data-fechar>${sim ? 'Fechar' : 'Ver horários'}</button></div>`);
  try { history.replaceState(null, '', location.pathname); } catch(_){}
  if (TP.atualizarPainel) TP.atualizarPainel().catch(() => {});
});

window.PACC = { htmlTopo, tagHora, precoBarra, depoisHoras, posAgendar, htmlAgendarFim, htmlConta };
(async () => {
  R = (await chamar('link_regras', {})) || {};
  const d = await chamar('link_mensagem_deus', {}); DEUS = d !== false;
  if (E.P) TP.desenhar(); else setTimeout(() => { if (E.P) TP.desenhar(); }, 1200);
  setTimeout(valeDoLink, 1500);
  setTimeout(confirmarDoLink, 1500);
  setTimeout(sinalDoLink, 1500);
})();
})();
