/* ═══════════════════════════════════════════════
   emergencia.js · Corte emergência no app do cliente
   Para quem precisa antes de abrir, no almoço, depois de fechar ou em dia
   fechado. O cliente manda o pedido com o valor a mais; o barbeiro aceita
   ou recusa e a resposta aparece em "Minha conta".
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc, moeda } = TP;
const $ = s => document.querySelector(s);
const FAIXAS = { antes: ['Antes de abrir', 'bi-sunrise'], almoco: ['Horário de almoço', 'bi-cup-hot'],
                 depois: ['Depois de fechar', 'bi-moon-stars'], fechado: ['Dia fechado', 'bi-calendar-x'] };
const ST = { pendente: ['Aguardando a barbearia', 'esp'], aceito: ['Aceito', 'ok'], recusado: ['Não deu', 'nao'], cancelado: ['Cancelado', ''], expirado: ['Sem resposta', ''] };
let CFG = { ativo: false }, MEUS = null, S = {}, TOK = null;

const min = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const hm = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaDe = s => new Date(s + 'T12:00:00');
const dataTxt = s => diaDe(s).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '');
const expediente = dia => (E.dados.empresa.horarios || {})[String(diaDe(dia).getDay())] || [];

/* faixa de um horário (igual ao banco): null = barbearia aberta */
function faixa(dia, hora){
  const ex = expediente(dia), h = min(hora);
  if (!ex.length) return 'fechado';
  if (ex.some(([a, b]) => h >= min(a) && h < min(b))) return null;
  if (h < Math.min(...ex.map(i => min(i[0])))) return 'antes';
  if (h >= Math.max(...ex.map(i => min(i[1])))) return 'depois';
  return 'almoco';
}
window.EMERG_FAIXA = faixa;

/* horários que dá para pedir em cada faixa do dia (de 15 em 15 min) */
function janelas(dia){
  const ex = expediente(dia), out = {};
  const faixaHoras = (k, de, ate) => { const l = []; for (let t = de; t <= ate; t += 15) l.push(hm(t)); if (l.length) out[k] = l; };
  if (!ex.length) { faixaHoras('fechado', 8 * 60, 20 * 60); return out; }
  const ini = Math.min(...ex.map(i => min(i[0]))), fim = Math.max(...ex.map(i => min(i[1])));
  faixaHoras('antes', Math.max(6 * 60, ini - 180), ini - 15);
  const ord = [...ex].sort((a, b) => min(a[0]) - min(b[0])), alm = [];
  for (let i = 0; i < ord.length - 1; i++) for (let t = min(ord[i][1]); t < min(ord[i + 1][0]); t += 15) alm.push(hm(t));
  if (alm.length) out.almoco = alm;
  faixaHoras('depois', fim, Math.min(23 * 60, fim + 180));
  return out;
}
function taxa(k, preco){
  const v = (CFG.valores || {})[k]; if (v == null) return null;
  return CFG.modo === 'pct' ? Math.round(preco * v) / 100 : Number(v);
}
const servico = () => E.dados.servicos.find(x => x.id === E.servico);
const agoraMais30 = () => Date.now() + 30 * 60000;
const valeHora = (dia, h) => new Date(`${dia}T${h}:00-03:00`).getTime() >= agoraMais30();

/* ───────── cartão na aba Agendar ───────── */
function htmlCard(){
  if (!CFG.ativo || !servico()) return '';
  const s = servico(), ks = Object.keys(FAIXAS).filter(k => taxa(k, s.preco) != null);
  if (!ks.length) return '';
  return `<button class="emerg-card" data-emerg="abrir">
    <span class="emerg-ic"><i class="bi bi-lightning-charge-fill"></i></span>
    <span class="emerg-tx"><b>Precisa fora do horário?</b>
      <small>Corte emergência: ${ks.map(k => FAIXAS[k][0].toLowerCase()).join(', ')}. O barbeiro confirma.</small></span>
    <i class="bi bi-chevron-right"></i></button>`;
}

function abrir(){
  if (!E.conta) { TP.abrirLogin('Entre para pedir um corte emergência.', abrir); return; }
  const s = servico(); if (!s) { TP.toast('Escolha o serviço primeiro.'); return; }
  S = { dia: S.dia || null, faixa: null, hora: null };
  desenharFolha();
}
function diasLista(){
  const out = [], h = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i), di = iso(d), j = janelas(di), s = servico();
    const ok = Object.entries(j).some(([k, hs]) => taxa(k, s.preco) != null && hs.some(x => valeHora(di, x)));
    out.push(`<button class="dia ${S.dia === di ? 'sel' : ''} ${ok ? '' : 'fechado'}" data-emerg="dia" data-v="${di}" ${ok ? '' : 'disabled'}>
      <div class="sem">${i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : esc(d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))}</div><div class="num">${d.getDate()}</div></button>`);
  }
  return out.join('');
}
function desenharFolha(){
  const s = servico(), b = E.dados.barbeiros.find(x => x.id === E.barbeiro);
  let corpo = '<p class="aviso" style="text-align:left">Escolha o dia.</p>';
  if (S.dia) {
    const j = janelas(S.dia), ks = Object.keys(j).filter(k => taxa(k, s.preco) != null && j[k].some(h => valeHora(S.dia, h)));
    corpo = `<div class="emerg-faixas">${ks.map(k => { const t = taxa(k, s.preco), hs = j[k].filter(h => valeHora(S.dia, h));
      return `<label class="opc-pag ${S.faixa === k ? 'sel' : ''}"><input type="radio" name="emFx" value="${k}" ${S.faixa === k ? 'checked' : ''} data-emerg-fx="${k}">
        <i class="bi ${FAIXAS[k][1]}"></i><span><b>${FAIXAS[k][0]}</b><small>${hs[0]} às ${hs[hs.length - 1]} · ${moeda(s.preco)} + ${moeda(t)}</small></span>
        <strong>${moeda(s.preco + t)}</strong></label>`; }).join('')}</div>
      ${S.faixa ? `<div class="campo" style="margin-top:12px"><label for="emHora">Que horas você precisa?</label>
        <select id="emHora" class="emerg-sel">${j[S.faixa].filter(h => valeHora(S.dia, h)).map(h => `<option ${S.hora === h ? 'selected' : ''}>${h}</option>`).join('')}</select></div>
      <div class="campo"><label for="emObs">Recado (opcional)</label><input id="emObs" maxlength="200" placeholder="Ex.: tenho entrevista às 9h"></div>
      <div class="emerg-total"><span>Total</span><b>${moeda(s.preco + taxa(S.faixa, s.preco))}</b></div>
      ${CFG.regras ? `<p class="aviso" style="text-align:left">${esc(CFG.regras)}</p>` : ''}
      <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-emerg="enviar"><i class="bi bi-send"></i> Enviar pedido</button>
      <p class="aviso">Não é horário marcado ainda: o barbeiro confirma e a resposta aparece em Minha conta.${Number(CFG.sinal_pct) ? ` Se ele aceitar, você paga <b>${Number(CFG.sinal_pct)}% (${moeda((s.preco + taxa(S.faixa, s.preco)) * Number(CFG.sinal_pct) / 100)})</b> pelo app para reservar.` : ''}</p>` : ''}`;
  }
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3><i class="bi bi-lightning-charge-fill" style="color:var(--ouro)"></i> Corte emergência</h3>
    <p style="margin-bottom:12px">${esc(s.nome)}${b ? ' com ' + esc(b.nome.split(' ')[0]) : ' · quem puder atender'}. Para quando você precisa antes de abrir, no almoço, depois de fechar ou em dia fechado.</p>
    <div class="dias" style="margin-bottom:12px">${diasLista()}</div>
    <div id="emCorpo">${corpo}</div>`);
}
async function enviar(btn){
  const s = servico(), hora = $('#emHora').value;
  btn.disabled = true;
  const r = await API.emergPedir(E.conta.token, { servico: s.id, barbeiro: E.barbeiro, data: S.dia, hora, obs: $('#emObs').value.trim() }).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (r && r.sair) { TP.fecharFolha(); TP.abrirLogin('Entre de novo para pedir.', abrir); return; }
  if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); return; }
  MEUS = null;
  TP.abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-lightning-charge-fill"></i></div>
    <h3>Pedido enviado!</h3>
    <p><b>${esc(r.servico)}</b> · ${esc(r.faixa_nome)}<br>${esc(dataTxt(S.dia))} às ${esc(hora)} · ${moeda(r.total)}</p>
    <p class="aviso">A barbearia vai responder. Você vê a resposta em <b>Minha conta</b>.${Number(CFG.sinal_pct) ? ` Se aceitar, pague o sinal de ${Number(CFG.sinal_pct)}% para garantir o horário.` : ''}</p>
    ${TP.E.P.whatsapp ? `<a class="btn btn-wa btn-largo" style="margin-top:10px" target="_blank" rel="noopener" href="${DB.linkWa(`Oi! Mandei um pedido de corte emergência pelo app: ${r.servico}, ${dataTxt(S.dia)} às ${hora} (${r.faixa_nome}). Nome: ${E.conta.nome}`, TP.E.P.whatsapp)}"><i class="bi bi-whatsapp"></i> Avisar no WhatsApp</a>` : ''}
    <button class="btn btn-borda btn-largo" style="margin-top:8px" data-ir="conta">Ver meus pedidos</button></div>`);
}

/* ───────── Minha conta ───────── */
function htmlConta(){
  if ((E.conta && E.conta.token) !== TOK) { TOK = E.conta && E.conta.token; MEUS = null; }
  if (!CFG.ativo && !(MEUS && MEUS.length)) return '';
  if (MEUS === null) { carregarMeus(); return '<div class="lista" id="emMeus"><h4>Corte emergência</h4><div class="item"><div class="tx"><span>Carregando…</span></div></div></div>'; }
  if (!MEUS.length) return '';
  return `<div class="lista" id="emMeus"><h4>Corte emergência</h4>${MEUS.map(p => { const st = ST[p.status] || [p.status, ''];
    return `<div class="item"><div class="ic"><i class="bi bi-lightning-charge"></i></div>
      <div class="tx"><b>${esc(p.servico)} · ${esc(dataTxt(p.data))} ${esc(p.hora)}</b>
        <span>${esc(p.faixa)} · ${moeda(p.total)}${p.barbeiro && p.status === 'aceito' ? ' · com ' + esc(p.barbeiro) : ''}${p.resposta ? ` · “${esc(p.resposta)}”` : ''}</span>
        <em class="emerg-st ${st[1]}">${sinalTxt(p) || st[0]}</em></div>
      ${p.status === 'pendente' ? `<button class="btn btn-borda" data-emerg="cancelar" data-v="${esc(p.id)}">Cancelar</button>` : ''}
      ${precisaSinal(p) ? `<button class="btn btn-ouro" data-emerg="sinal" data-v="${esc(p.id)}">Pagar ${moeda(p.sinal_valor)}</button>` : ''}</div>`; }).join('')}</div>`;
}
const horaTxt = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
const precisaSinal = p => p.status === 'aceito' && Number(p.sinal_valor) > 0 && !p.sinal_pago && !p.sinal_informado;
function sinalTxt(p){
  if (p.status === 'expirado' && Number(p.sinal_valor)) return 'Reserva liberada (sinal não pago)';
  if (p.status !== 'aceito' || !Number(p.sinal_valor)) return '';
  if (p.sinal_pago) return 'Aceito · sinal pago ✅';
  if (p.sinal_informado) return 'Aceito · Pix enviado, a barbearia confere';
  return `Aceito · pague ${moeda(p.sinal_valor)} até ${p.sinal_ate ? horaTxt(p.sinal_ate) : 'logo'} para garantir`;
}
async function carregarMeus(){
  if (!E.conta) return;
  MEUS = await API.emergMeus(E.conta.token) || [];
  if (E.aba === 'conta') TP.desenhar();
}

document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-emerg]'); if (!el) return;
  const a = el.dataset.emerg;
  if (a === 'abrir') abrir();
  if (a === 'dia') { S.dia = el.dataset.v; S.faixa = null; desenharFolha(); }
  if (a === 'enviar') enviar(el);
  if (a === 'cancelar') { el.disabled = true; const r = await API.emergCancelar(E.conta.token, el.dataset.v).catch(e => ({ erro: e.message }));
    if (!r || r.erro) { TP.toast(r ? r.erro : 'Não deu certo.'); el.disabled = false; return; }
    TP.toast('Pedido cancelado.'); MEUS = null; TP.desenhar(); }
  if (a === 'sinal') { const p = (MEUS || []).find(x => x.id === el.dataset.v); if (!p || !window.LOJA || !LOJA.pagar) return;
    MEUS = null; LOJA.pagar('sinal', p.agendamento_id, p.sinal_valor, `Sinal do corte emergência · ${dataTxt(p.data)} ${p.hora}`); }
});
document.addEventListener('change', ev => {
  if (ev.target.dataset && ev.target.dataset.emergFx) { S.faixa = ev.target.value; S.hora = null; desenharFolha(); }
  if (ev.target.id === 'emHora') S.hora = ev.target.value;
});

window.EMERG = { htmlCard, htmlConta, abrir };
(async () => {
  CFG = await API.emergInfo() || { ativo: false };
  if (CFG.ativo && E.P && (E.aba === 'agendar' || E.aba === 'conta')) TP.desenhar();
})();
})();
