/* ═══════════════════════════════════════════════
   v36-repasse-ia.js · IA ajuda o Thiago a calcular o pagamento dos barbeiros
   Fica no topo de "Equipe e comissões". Pega os números do período na tela, junta com as regras
   que o Thiago escrever e pede para a IA fazer a conta passo a passo, avisando o que faltar.
   A IA só usa os números do sistema e as regras digitadas; não inventa percentuais.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, rpc, janela, fechar, num } = V15;
const CH = 'tp_regras_repasse';
const guardado = () => { try { return localStorage.getItem(CH) || ''; } catch (_) { return ''; } };
const html = t => esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
let ULT = '';

const cartao = () => `<div class="section-box" id="repIA"><div class="box-tit"><i class="bi bi-stars"></i> Calcular o pagamento com a IA</div>
  <p class="text-sm text-muted" style="margin-bottom:8px">Escreva como funciona o pagamento dos barbeiros (percentual do avulso, divisão do Clube Gold, adicionais). A IA pega os números do período abaixo, faz a conta passo a passo e avisa se faltar alguma regra.</p>
  <div class="campo"><label for="repRegras">Regras do Thiago</label>
    <textarea id="repRegras" rows="4" style="width:100%" placeholder="Ex.: cada barbeiro fica com 50% do que fatura no avulso. Os planos entram num pote e é dividido pelo número de atendimentos de cada um.">${esc(guardado())}</textarea></div>
  <button class="btn-topo primario" id="repBtn" onclick="REPIA.calcular(this)"><i class="bi bi-calculator"></i> Calcular com a IA</button></div>`;

function periodoTela(){
  const t = (document.querySelector('.v15-filtros + p') || {}).textContent || '';
  const m = t.match(/(\d{2})\/(\d{2})\/(\d{4})\s*a\s*(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? [`${m[3]}-${m[2]}-${m[1]}`, `${m[6]}-${m[5]}-${m[4]}`] : null;
}

window.REPIA = {
  async calcular(btn){
    const regras = (document.getElementById('repRegras') || {}).value || '';
    try { localStorage.setItem(CH, regras); } catch (_) {}
    const per = periodoTela(); if (!per) { DB.toast('Não consegui ler o período da tela.', 'aviso'); return; }
    btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Calculando…';
    try {
      const d = await rpc('equipe_painel', { p_ini: per[0], p_fim: per[1] });
      if (!d || d.erro) throw new Error((d && d.erro) || 'Não consegui os números do período.');
      const linhas = d.barbeiros.map(b => `- ${b.nome}: ${b.atendimentos} atendimentos (${b.pelo_plano} pelo Clube Gold), faturou ${moeda(b.faturado)} (serviços ${moeda(b.servicos)}, produtos ${moeda(b.produtos)}), comissão já calculada pelo sistema a ${num(b.pct)}%: ${moeda(b.comissao)}, vales ${moeda(b.vales)}, já pago ${moeda(b.pagos)}`).join('\n');
      const dados = `Período: ${dataBR(per[0])} a ${dataBR(per[1])}.\nNúmeros do sistema por profissional:\n${linhas}\n\nRegras de pagamento informadas pelo dono:\n${regras.trim() || '(nenhuma regra escrita)'}`;
      const texto = await IA.pedir({ acao: 'repasse', dados });
      ULT = texto;
      janela('<i class="bi bi-calculator"></i> Pagamento dos barbeiros', `
        <p class="text-sm text-muted" style="margin-bottom:8px">${dataBR(per[0])} a ${dataBR(per[1])}. Confira a conta antes de pagar: a IA ajuda, a decisão é do Thiago.</p>
        <div class="ia-msg ia" style="max-height:55vh;overflow:auto">${html(texto)}</div>
        <button class="btn-modal primario" style="margin-top:10px" onclick="REPIA.copiar()"><i class="bi bi-copy"></i> Copiar</button>`, true);
    } catch (e) { DB.toast(String(e.message || e), 'erro'); }
    btn.disabled = false; btn.innerHTML = '<i class="bi bi-calculator"></i> Calcular com a IA';
  },
  copiar(){ try { navigator.clipboard.writeText(ULT); DB.toast('Copiado.', 'sucesso'); } catch (_) { DB.toast('Não consegui copiar.', 'aviso'); } }
};

const orig = TELAS.comissoes;
if (typeof orig === 'function') {
  TELAS.comissoes = (p) => {
    const r = orig(p);
    const juntar = h => typeof h === 'string' && h.includes('v15-filtros') ? h.replace('<div class="v15-filtros', cartao() + '<div class="v15-filtros') : h;
    return r && typeof r.then === 'function' ? r.then(juntar) : juntar(r);
  };
}

/* atalho no menu: abre a mesma tela e desce até o cartão da IA */
TELAS.repasse = (p) => { const r = TELAS.comissoes(p);
  const rolar = () => setTimeout(() => { const e = document.getElementById('repIA'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 400);
  if (r && r.then) r.then(rolar); else rolar();
  return r; };
})();
