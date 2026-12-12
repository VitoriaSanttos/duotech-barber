/* ═══════════════════════════════════════════════
   plano-info.js · versão 20 no app do cliente
   "Como funciona o plano": o que está incluso, o desconto de assinante
   nos outros serviços e nos produtos (com exemplos em reais), como agendar
   e como pagar. Tudo vem do painel (Clube Gold → Benefícios do assinante).
═══════════════════════════════════════════════ */
(function(){
'use strict';
if (!window.TP) return;
const { E, API, esc, moeda } = TP;
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const FREQ = { semanal: '1 vez por semana', quinzenal: 'a cada 15 dias', mensal: '1 vez por mês' };
let INFO = null;

function diasTxt(d){
  if (!d || !d.length || d.length === 7) return 'todos os dias que a barbearia abre';
  const s = [...d].sort((a, b) => a - b);
  const seguidos = s.every((x, i) => !i || x === s[i - 1] + 1);
  if (seguidos && s.length > 2) return `de ${DIAS[s[0]]} a ${DIAS[s[s.length - 1]]}`;
  return s.map(x => DIAS[x]).join(', ').replace(/, ([^,]*)$/, ' e $1');
}
const incluso = (I, nome) => [...(I.vantagens || []), ...((I.servicos || []).map(x => x.nome))].some(v => {
  const a = String(v).toLowerCase(), b = String(nome).toLowerCase();
  return a.includes(b) || b.split(' ').every(w => w.length > 3 && a.includes(w));
});
function exemplos(I){
  const S = ((E.dados && E.dados.servicos) || []).filter(s => Number(s.preco) > 0 && !incluso(I, s.nome) && !/pr[oó]tese/i.test(s.nome));
  return S.sort((a, b) => b.preco - a.preco).filter((_, i) => i % 2 === 0).slice(0, 3).sort((a, b) => a.preco - b.preco);
}
function tag(p){
  const I = INFO && INFO[p]; if (!I) return '';
  const t = [Number(I.desc_servicos) ? `${Number(I.desc_servicos)}% off nos outros serviços` : '', Number(I.desc_produtos) ? `${Number(I.desc_produtos)}% nos produtos` : ''].filter(Boolean);
  return `${t.length ? `<div class="pi-tag"><i class="bi bi-tag"></i> ${t.join(' · ')}</div>` : ''}
    <button class="pi-btn" data-pi="${esc(p)}"><i class="bi bi-info-circle"></i> Como funciona este plano</button>`;
}
function folha(id){
  const p = (E.dados.planos || []).find(x => x.id === id), I = (INFO && INFO[id]) || {};
  if (!p) return;
  const ds = Number(I.desc_servicos) || 0, dp = Number(I.desc_produtos) || 0, ex = exemplos(I);
  const inc = [...(I.vantagens || p.vantagens || [])];
  if (Number(I.cortes_mes) > 0 && !inc.some(v => /\d/.test(v))) inc.unshift(`${I.cortes_mes} corte(s) por mês`);
  const L = window.LOJA_DADOS || {}, prod = (L.vitrine || []).slice().sort((a, b) => a.preco - b.preco)[Math.floor(((L.vitrine || []).length) / 2)];
  TP.abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${esc(p.nome)}</h3>
    <p class="pi-preco"><b>${moeda(p.preco)}</b> por mês</p>
    ${I.como_funciona ? `<p class="pi-livre">${esc(I.como_funciona)}</p>` : ''}
    <div class="pi-sec"><h4><i class="bi bi-check2-circle"></i> O que está incluso</h4>
      <ul>${inc.map(v => `<li>${esc(v)}</li>`).join('') || '<li>Veja com a barbearia</li>'}</ul>
      <p>Vale ${diasTxt(I.dias)}${I.frequencia && FREQ[I.frequencia] ? `, ${FREQ[I.frequencia]}` : ''}.</p></div>
    ${ds || dp ? `<div class="pi-sec"><h4><i class="bi bi-tag"></i> Desconto de assinante</h4>
      ${ds ? `<p><b>${ds}% de desconto</b> em todos os serviços que não estão no plano.</p>
        ${ex.length ? `<div class="pi-ex">${ex.map(s => `<div><span>${esc(s.nome)}</span><s>${moeda(s.preco)}</s><b>${moeda(Math.round(s.preco * (100 - ds)) / 100)}</b></div>`).join('')}</div>` : ''}` : ''}
      ${dp ? `<p style="margin-top:8px"><b>${dp}% de desconto</b> nos produtos da loja${prod ? ` (ex.: ${esc(prod.nome)} de ${moeda(prod.preco)} por ${moeda(Math.round(prod.preco * (100 - dp)) / 100)})` : ''}. No app o preço já aparece com o desconto.</p>` : ''}</div>` : ''}
    <div class="pi-sec"><h4><i class="bi bi-calendar-check"></i> Como agendar</h4>
      <p>Pelo app, igual a qualquer horário: escolha o barbeiro, o serviço e a hora. O plano é reconhecido sozinho.</p>
      ${I.antecedencia || I.simultaneos ? `<ul>${I.antecedencia ? `<li>Você pode marcar com até <b>${I.antecedencia} dias</b> de antecedência.</li>` : ''}${I.simultaneos ? `<li>Pode ter até <b>${I.simultaneos} horários</b> marcados ao mesmo tempo.</li>` : ''}</ul>` : ''}</div>
    <div class="pi-sec"><h4><i class="bi bi-credit-card"></i> Pagamento</h4>
      <p>Uma vez por mês${E.cartao ? ': no Pix ou no cartão, que cobra sozinho e você não precisa lembrar' : ', no Pix'}. Vigência: ${esc(p.vigencia || 'indeterminada')}.${p.termos_url ? ` <a href="${esc(p.termos_url)}" target="_blank" rel="noopener">Ver os termos</a>.` : ''}</p></div>
    <button class="btn btn-ouro btn-largo" style="margin-top:6px" data-plano="${esc(p.id)}" data-fechar-antes><i class="bi bi-gem"></i> Quero este plano</button>`);
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-pi]'); if (el) { ev.preventDefault(); folha(el.dataset.pi); return; }
  const q = ev.target.closest('[data-fechar-antes]'); if (q) TP.fecharFolha();
}, true);

(function esperar(n){
  if (window.LOJA && E.P && API.chamar) {
    const f0 = LOJA.freq; LOJA.freq = id => f0(id) + tag(id);
    API.chamar('link_planos_info', {}).then(r => { INFO = r || {}; if (E.aba === 'planos') TP.desenhar(); }).catch(() => { INFO = {}; });
    return;
  }
  if (n < 80) setTimeout(() => esperar(n + 1), 250);
})(0);
window.PLANO_INFO = { abrir: folha };
})();
