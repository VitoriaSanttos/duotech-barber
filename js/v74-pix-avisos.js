/* ═══════════════════════════════════════════════
   v74 · Avisos de Pix no painel
   Quando o cliente toca "Já paguei · enviar comprovante" no app, aparece aqui
   (sino + faixa no topo + aviso do navegador). A barbearia confere o comprovante
   no WhatsApp e dá baixa com um toque: entra no Financeiro e renova o plano.
═══════════════════════════════════════════════ */
(function(){
const { esc, moeda, dataBR, rpc, acao, janela, fechar } = V15;
let LISTA = [], VISTOS = null, MINIMIZADO = false, PRIMEIRA = true;
try { VISTOS = new Set(JSON.parse(localStorage.getItem('pixAvisosVistos') || '[]')); } catch(_) { VISTOS = new Set(); }
const chave = a => a.id + '|' + a.informado_em;
const quando = t => { const m = Math.round((Date.now() - new Date(t)) / 60000);
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString('pt-BR'); };
const fone = w => { const d = String(w || '').replace(/\D/g, ''); return d.length <= 11 ? '55' + d : d; };

function estilo(){
  if (document.getElementById('pixAvisosCss')) return;
  const st = document.createElement('style'); st.id = 'pixAvisosCss';
  st.textContent = `
  #pixAvisos{position:fixed;right:16px;bottom:16px;z-index:900;width:min(380px,calc(100vw - 32px));font-size:14px}
  #pixAvisos .pa-caixa{background:var(--card,#fff);color:inherit;border:2px solid var(--ouro,#C9A84C);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);overflow:hidden}
  #pixAvisos .pa-topo{display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--ouro,#C9A84C);color:#1a1a1a;font-weight:700;cursor:pointer}
  #pixAvisos .pa-topo span{flex:1}
  #pixAvisos .pa-lista{max-height:50vh;overflow:auto}
  #pixAvisos .pa-item{padding:10px 12px;border-top:1px solid rgba(127,127,127,.2)}
  #pixAvisos .pa-item b{display:block}
  #pixAvisos .pa-item small{opacity:.75}
  #pixAvisos .pa-bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
  #pixAvisos .pa-bt button,#pixAvisos .pa-bt a{font-size:12.5px;padding:6px 10px;border-radius:8px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer;text-decoration:none;display:inline-flex;gap:5px;align-items:center}
  #pixAvisos .pa-bt .ok{background:#2e7d4a;border-color:#2e7d4a;color:#fff}
  #pixAvisos .pa-bt .wa{background:#25D366;border-color:#25D366;color:#fff}
  #pixAvisos.min .pa-lista{display:none}
  .pa-sino{position:relative}.pa-sino .pa-n{position:absolute;top:-6px;right:-8px;background:#d33;color:#fff;border-radius:10px;font-size:11px;padding:0 5px;font-weight:700}`;
  document.head.appendChild(st);
}

function desenhar(){
  estilo();
  let el = document.getElementById('pixAvisos');
  if (!LISTA.length) { if (el) el.remove(); atualizarTitulo(0); return; }
  if (!el) { el = document.createElement('div'); el.id = 'pixAvisos'; document.body.appendChild(el); }
  el.classList.toggle('min', MINIMIZADO);
  el.innerHTML = `<div class="pa-caixa">
    <div class="pa-topo" onclick="PIXAVISOS.minimizar()"><i class="bi bi-bell-fill"></i>
      <span>${LISTA.length === 1 ? '1 cliente avisou que pagou no Pix' : LISTA.length + ' clientes avisaram que pagaram no Pix'}</span>
      <i class="bi bi-chevron-${MINIMIZADO ? 'up' : 'down'}"></i></div>
    <div class="pa-lista">${LISTA.map(a => `<div class="pa-item">
      <b>${esc(a.cliente)} · ${moeda(a.valor)}</b>
      <small>${esc(a.plano)} · ${a.primeira ? '1ª mensalidade' : 'venc. ' + dataBR(a.vencimento)} · avisou ${quando(a.informado_em)}</small>
      <div style="font-size:12.5px;margin-top:4px"><i class="bi bi-receipt"></i> Confira o <b>comprovante no WhatsApp</b> e o Pix no banco antes de dar baixa.</div>
      <div class="pa-bt">
        ${a.whatsapp ? `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${fone(a.whatsapp)}?text=${encodeURIComponent(`Oi, ${String(a.cliente).split(' ')[0]}! Recebemos seu aviso de pagamento do Pix. Pode mandar o comprovante aqui, por favor?`)}"><i class="bi bi-whatsapp"></i> WhatsApp</a>` : ''}
        <button class="ok" onclick="PIXAVISOS.baixa('${a.id}')"><i class="bi bi-check2-circle"></i> Recebi · dar baixa</button>
        <button onclick="PIXAVISOS.naoCaiu('${a.id}', this)"><i class="bi bi-x-circle"></i> Não caiu</button>
      </div></div>`).join('')}</div></div>`;
  atualizarTitulo(LISTA.length);
}
function atualizarTitulo(n){
  const base = document.title.replace(/^\(\d+\)\s*/, '');
  document.title = n ? `(${n}) ${base}` : base;
}

async function buscar(){
  if (document.hidden && LISTA.length) return;
  let l; try { l = await rpc('pix_avisos'); } catch(_) { return; }   // barbeiro sem acesso: não mostra nada
  if (!Array.isArray(l)) return;
  const novos = l.filter(a => !VISTOS.has(chave(a)));
  LISTA = l; desenhar();
  if (novos.length) {
    if (!PRIMEIRA) {   // na abertura do painel só mostra a caixa; o alerta é para os que chegam depois
      novos.forEach(a => {
        DB.toast(`💰 ${a.cliente} avisou que pagou ${moeda(a.valor)} no Pix. Confira o comprovante.`, 'sucesso', 8000);
        try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Pix para conferir', { body: `${a.cliente} · ${moeda(a.valor)} · confira o comprovante no WhatsApp` }); } catch(_) {}
      });
      MINIMIZADO = false; desenhar();
    }
    novos.forEach(a => VISTOS.add(chave(a)));
    try { localStorage.setItem('pixAvisosVistos', JSON.stringify([...VISTOS].slice(-200))); } catch(_) {}
  }
  PRIMEIRA = false;
}

window.PIXAVISOS = {
  minimizar(){ MINIMIZADO = !MINIMIZADO; desenhar();
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch(_) {} },
  baixa(id){
    const a = LISTA.find(x => x.id === id); if (!a) return;
    janela('<i class="bi bi-cash-coin" style="color:var(--verde)"></i> Dar baixa no Pix', `
      <p style="margin-bottom:10px"><b>${esc(a.cliente)}</b> · ${esc(a.plano)} · <b>${moeda(a.valor)}</b></p>
      <p class="v14-alerta"><i class="bi bi-receipt"></i> Antes de confirmar: veja o <b>comprovante</b> que o cliente mandou no WhatsApp e confira se o Pix caiu na conta.</p>
      <div class="campo"><label for="paForma">Como pagou</label><select id="paForma"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao_debito">Cartão de débito</option><option value="cartao_credito">Cartão de crédito</option><option value="asaas">Asaas · pagou pelo app (cartão/Pix do Asaas)</option><option value="cashpag">CashPag · cartão no CashBarber</option></select></div>
      <p class="text-sm text-muted" style="margin-bottom:10px">Ao confirmar, a mensalidade entra no Financeiro e o plano é renovado.</p>
      <button class="btn-modal primario" id="paOk" onclick="PIXAVISOS.confirmar('${id}')"><i class="bi bi-check2"></i> Vi o comprovante · confirmar</button>`);
  },
  async confirmar(id){
    const r = await acao('clube_receber', { p_assinatura: id, p_forma: document.getElementById('paForma').value }, document.getElementById('paOk'));
    if (r) { DB.toast(`Baixa feita. Plano liberado até ${dataBR(r.proximo_vencimento)} e lançado no Financeiro.`, 'sucesso'); fechar(); LISTA = LISTA.filter(x => x.id !== id); desenhar(); }
  },
  async naoCaiu(id, btn){
    const a = LISTA.find(x => x.id === id); if (!a) return;
    if (!confirm(`O Pix de ${a.cliente} não caiu? O aviso some e o cliente volta a ver o botão de pagar.`)) return;
    const r = await acao('pix_nao_caiu', { p_assinatura: id }, btn, 'Aviso removido.');
    if (r) { LISTA = LISTA.filter(x => x.id !== id); desenhar(); }
  },
  atualizar: buscar,
};

setTimeout(buscar, 2500);
setInterval(buscar, 30000);
window.addEventListener('focus', buscar);
})();
