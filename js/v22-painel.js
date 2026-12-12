/* ═══════════════════════════════════════════════
   v22-painel.js · Privacidade e termos (LGPD): dados da empresa que aparecem
   nos Termos de uso e na Política de privacidade, aceites e exclusões.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, dataBR, rpc, acao, tela, kpi, vazio } = V15;
const v = id => (document.getElementById(id) || {}).value || '';

TELAS.lgpd = () => tela('Privacidade e termos', () => rpc('lgpd_painel'), d => {
  const falta = !d.razao || !d.cnpj || !d.email;
  return `<div class="section-header"><h2>Privacidade e termos (LGPD)</h2><a class="btn-topo" style="text-decoration:none" href="termos.html" target="_blank" rel="noopener"><i class="bi bi-eye"></i> Ver a página</a></div>
  <div class="v14-kpis">${kpi('Aceitaram os termos', d.aceites, `de ${d.clientes_app} com conta no app`, 'destaque')}${kpi('Contas excluídas', d.exclusoes.length, 'pelo próprio cliente')}
    ${kpi('Dados da empresa', falta ? 'Incompleto' : 'Completo', falta ? 'preencha abaixo' : 'aparecem nos termos')}</div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-building"></i> Quem é a responsável pelos dados</div>
    <p class="text-sm text-muted mb-16">Aparece na página de Termos e Privacidade (link no rodapé do app, do site e da Academia e na hora de criar a conta).</p>
    <div class="campo-row"><div class="campo"><label for="lgR">Razão social</label><input id="lgR" maxlength="120" value="${esc(d.razao || '')}"></div>
      <div class="campo"><label for="lgC">CNPJ</label><input id="lgC" maxlength="20" inputmode="numeric" value="${esc(d.cnpj || '')}"></div></div>
    <div class="campo-row"><div class="campo"><label for="lgE">E-mail para assuntos de privacidade</label><input id="lgE" type="email" maxlength="120" value="${esc(d.email || '')}"></div>
      <div class="campo"><label for="lgD">Encarregado (DPO)</label><input id="lgD" maxlength="120" value="${esc(d.encarregado || '')}" placeholder="Ex.: Thiago Prado"></div></div>
    <div class="campo"><label for="lgX">Regra extra nos termos (opcional)</label><textarea id="lgX" rows="3" class="v15-texto" maxlength="3000">${esc(d.extra || '')}</textarea></div>
    <button class="btn-modal primario" style="max-width:240px" id="lgOk" onclick="V22.salvar()"><i class="bi bi-check2"></i> Salvar</button></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-shield-check"></i> Como o cliente exerce os direitos</div>
    <ul class="v15-passos">
      <li><b>Ver e baixar os dados:</b> no app, Minha conta → Baixar meus dados.</li>
      <li><b>Excluir a conta:</b> Minha conta → Excluir minha conta. Apaga nome, WhatsApp, e-mail, aniversário, endereço e senha. O histórico de pagamentos fica sem o nome (obrigação legal). A equipe recebe um aviso.</li>
      <li><b>Corrigir dados:</b> pela equipe, em Clientes.</li>
      <li><b>Pedido pelo WhatsApp:</b> responda em até 15 dias.</li>
    </ul></div>
  <div class="section-box"><div class="box-tit"><i class="bi bi-person-x"></i> Exclusões feitas</div>
    ${d.exclusoes.map(x => `<div class="v15-rank"><div><strong>Conta excluída</strong><small>${dataBR(String(x.em).slice(0, 10))}</small></div></div>`).join('') || vazio('Nenhuma conta excluída.')}</div>`;
});
const V22 = window.V22 = {
  async salvar(){
    if (await acao('lgpd_salvar', { p: { razao: v('lgR'), cnpj: v('lgC'), email: v('lgE'), encarregado: v('lgD'), extra: v('lgX') } }, document.getElementById('lgOk'), 'Salvo: já aparece nos termos.')) navegar('lgpd');
  },
};
Object.assign(TITULOS, { lgpd: 'Privacidade e termos' });
})();
