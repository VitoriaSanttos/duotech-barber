/* ═══════════════════════════════════════════════
   v113-backup.js · Configurações → Backup do sistema
   Baixa um arquivo com TODOS os dados da barbearia (clientes, agenda,
   financeiro, planos, clube, estoque...). Só o dono baixa, e a tela
   pede a senha do financeiro. Senhas, tokens e chaves nunca entram.
   Precisa do SQL v113_seguranca_backup.sql no Supabase.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, REAL } = V15;
const n0 = v => Number(v || 0).toLocaleString('pt-BR');
const dataHora = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const $ = id => document.getElementById(id);
let RES = null, RODANDO = false;

function erroBK(e){
  const m = String((e && (e.message || e.error_description)) || e || '');
  if (/Could not find the function|does not exist|schema cache/i.test(m)) return 'Falta rodar o SQL da versão 113 (v113_seguranca_backup.sql) no Supabase.';
  return V15.erro(e);
}
async function rpc(fn, args){ return V15.rpc(fn, args); }

/* ───────── demonstração: usa os dados de exemplo do painel ───────── */
const EX = () => ({ servicos: typeof SERVICOS !== 'undefined' ? SERVICOS : [], planos_cliente: typeof PLANOS !== 'undefined' ? PLANOS : [],
  profissionais: typeof BARBEIROS !== 'undefined' ? BARBEIROS : [], recompensas: typeof RECOMPENSAS !== 'undefined' ? RECOMPENSAS : [] });
function demoResumo(){
  const x = EX(), t = [['empresas', 1], ...Object.entries(x).map(([k, l]) => [k, l.length])];
  return { barbearia: CONFIG.BARBEARIA_NOME || 'Barbearia', slug: CONFIG.BARBEARIA_SLUG || 'demo', gerado_em: new Date().toISOString(),
    tabelas: t.map(([tabela, linhas]) => ({ tabela, linhas })), total_linhas: t.reduce((s, x) => s + x[1], 0), ultimos: [], demo: true };
}
function demoTabela(nome){
  const m = Object.assign({ empresas: [{ nome: CONFIG.BARBEARIA_NOME || 'Barbearia', slug: CONFIG.BARBEARIA_SLUG || 'demo' }] }, EX());
  return { linhas: JSON.parse(JSON.stringify(m[nome] || [])), mais: false };
}

/* ───────── tela ───────── */
TELAS.backup = function(){
  return (async () => {
    try { RES = REAL ? await rpc('backup_tabelas') : demoResumo(); }
    catch (e) { return `<div class="section-box v15-demo"><i class="bi bi-exclamation-triangle"></i> Não foi possível abrir o <b>Backup</b>.<br><small>${esc(erroBK(e))}</small></div>`; }
    const ult = (RES.ultimos || [])[0];
    const dias = ult ? Math.floor((Date.now() - new Date(ult.feito_em)) / 864e5) : null;
    const aviso = !ult ? '<p class="bk-alerta"><i class="bi bi-exclamation-circle"></i> Nenhum backup baixado ainda. Baixe o primeiro agora.</p>'
      : dias > 30 ? `<p class="bk-alerta"><i class="bi bi-exclamation-circle"></i> O último backup foi há ${dias} dias. Baixe um novo.</p>` : '';
    const tabs = (RES.tabelas || []).filter(t => t.linhas > 0);
    return `
<div class="section-header"><div><h2>Backup do sistema</h2>
  <p class="text-sm text-muted">Uma cópia de todos os dados da ${esc(RES.barbearia || 'barbearia')} em um arquivo, para guardar no computador, no Google Drive ou num pendrive.</p></div></div>
${RES.demo ? '<div class="section-box v15-demo"><i class="bi bi-info-circle"></i> Demonstração: o arquivo sai só com os dados de exemplo. Com o login da barbearia ele sai completo.</div>' : ''}
<div class="section-box">
  ${aviso}
  <div class="bk-kpis">
    <div><span>Registros</span><b>${n0(RES.total_linhas)}</b></div>
    <div><span>Tabelas com dados</span><b>${tabs.length}</b></div>
    <div><span>Último backup</span><b>${ult ? dataHora(ult.feito_em) : '—'}</b>${ult && ult.por ? `<small>por ${esc(ult.por)}</small>` : ''}</div>
  </div>
  <div class="bk-botoes">
    <button class="btn-modal primario" id="bkBaixar" onclick="BK.baixar(this)"><i class="bi bi-cloud-arrow-down"></i> Baixar backup completo</button>
    <button class="btn-modal secundario" onclick="BK.clientesCSV(this)"><i class="bi bi-file-earmark-spreadsheet"></i> Clientes em planilha</button>
    <button class="btn-modal secundario" onclick="BK.financeiroCSV(this)"><i class="bi bi-file-earmark-spreadsheet"></i> Financeiro em planilha</button>
  </div>
  <div id="bkProgresso" class="bk-prog" hidden><div class="bk-barra"><i id="bkBarra"></i></div><small id="bkTexto"></small></div>
</div>
<div class="section-box">
  <div class="box-tit"><i class="bi bi-shield-check"></i> O que vai e o que não vai</div>
  <p class="text-sm"><b>Vai:</b> clientes, agenda, comandas, financeiro e caixa, planos e assinantes, Meu Clube e pontos, vales, pacotes, estoque, equipe, CRM, avaliações e configurações.</p>
  <p class="text-sm"><b>Não vai (por segurança):</b> senhas, códigos de acesso, sessões do app, senha do financeiro, chaves do Pix automático e do Asaas, e os avisos de celular. As fotos ficam guardadas no Supabase; o backup leva o endereço delas.</p>
  <p class="text-sm text-muted">Guarde o arquivo em lugar seguro: ele tem telefone e dados dos clientes (LGPD). Para voltar um backup, fale com a DuoTech.</p>
</div>
<div class="section-box">
  <div class="box-tit"><i class="bi bi-search"></i> Conferir um arquivo de backup</div>
  <p class="text-sm text-muted">Escolha um arquivo baixado para ver de quando ele é e quantos registros tem. Nada é enviado: a conferência acontece só neste aparelho.</p>
  <input type="file" id="bkArquivo" accept=".json,application/json" onchange="BK.conferir(this)">
  <div id="bkConferido"></div>
</div>
${tabs.length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-table"></i> Registros por tabela</div>
  <div class="bk-tabelas">${tabs.map(t => `<div><span>${esc(t.tabela)}</span><b>${n0(t.linhas)}</b></div>`).join('')}</div></div>` : ''}
${(RES.ultimos || []).length ? `<div class="section-box"><div class="box-tit"><i class="bi bi-clock-history"></i> Últimos backups</div>
  ${RES.ultimos.map(u => `<div class="v15-rank"><div><strong>${dataHora(u.feito_em)}</strong><small>${esc(u.por || '')}</small></div><div class="v15-rank-v"><b>${n0(u.linhas)}</b></div></div>`).join('')}</div>` : ''}`;
  })();
};

/* ───────── baixar ───────── */
function progresso(feito, total, txt){
  const p = $('bkProgresso'); if (!p) return;
  p.hidden = false;
  $('bkBarra').style.width = Math.min(100, total ? feito / total * 100 : 0).toFixed(0) + '%';
  $('bkTexto').textContent = txt;
}
async function lerTabela(nome, aoAvancar){
  const linhas = [];
  for (let pg = 0; pg < 1000; pg++) {
    const r = REAL ? await rpc('backup_tabela', { p_tabela: nome, p_pagina: pg }) : demoTabela(nome);
    linhas.push(...(r.linhas || []));
    if (aoAvancar) aoAvancar((r.linhas || []).length);
    if (!r.mais) break;
  }
  return linhas;
}
function salvar(nomeArq, texto, tipo){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nomeArq; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const nomeArquivo = (tipo, ext) => `backup-${String((RES && RES.slug) || 'barbearia').replace(/[^a-z0-9-]/gi, '')}-${tipo}-${hoje()}.${ext}`;

window.BK = {
  async baixar(btn){
    if (RODANDO || !RES) return;
    RODANDO = true; btn.disabled = true;
    const total = Math.max(Number(RES.total_linhas) || 0, 1); let feito = 0;
    const saida = { sistema: 'DuoTech Barber', formato: 1, barbearia: RES.barbearia, slug: RES.slug, empresa_id: RES.empresa_id || null,
      gerado_em: new Date().toISOString(), contagem: {}, tabelas: {} };
    try {
      for (const t of RES.tabelas || []) {
        if (!t.linhas) { saida.contagem[t.tabela] = 0; saida.tabelas[t.tabela] = []; continue; }
        progresso(feito, total, `Copiando ${t.tabela}…`);
        const linhas = await lerTabela(t.tabela, n => { feito += n; progresso(feito, total, `Copiando ${t.tabela}… ${n0(feito)} de ${n0(total)}`); });
        saida.tabelas[t.tabela] = linhas; saida.contagem[t.tabela] = linhas.length;
      }
      const soma = Object.values(saida.contagem).reduce((s, n) => s + n, 0);
      salvar(nomeArquivo('completo', 'json'), JSON.stringify(saida), 'application/json');
      progresso(1, 1, `Pronto: ${n0(soma)} registros. O arquivo foi para a pasta de downloads.`);
      if (REAL) { try { await rpc('backup_registrar', { p_tabelas: Object.keys(saida.tabelas).length, p_linhas: soma }); } catch (_) { /* o arquivo já saiu */ } }
      DB.toast('Backup baixado!', 'sucesso');
    } catch (e) {
      progresso(0, 1, 'Não deu certo: ' + erroBK(e));
      DB.toast(erroBK(e), 'erro', 6000);
    }
    RODANDO = false; btn.disabled = false;
  },
  async planilha(tabela, tipo, btn){
    btn.disabled = true;
    try {
      const linhas = await lerTabela(tabela);
      if (!linhas.length) { DB.toast('Nada para exportar.', 'aviso'); btn.disabled = false; return; }
      const cols = [...new Set(linhas.flatMap(l => Object.keys(l)))];
      const cel = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v;
      V15.baixarCSV(nomeArquivo(tipo, 'csv'), [cols, ...linhas.map(l => cols.map(c => cel(l[c])))]);
      DB.toast(`${n0(linhas.length)} linhas exportadas.`, 'sucesso');
    } catch (e) { DB.toast(erroBK(e), 'erro', 6000); }
    btn.disabled = false;
  },
  clientesCSV(btn){ return BK.planilha('clientes', 'clientes', btn); },
  financeiroCSV(btn){ return BK.planilha('financeiro', 'financeiro', btn); },
  conferir(inp){
    const f = inp.files && inp.files[0], out = $('bkConferido'); if (!f || !out) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      try {
        const j = JSON.parse(leitor.result);
        if (!j || j.sistema !== 'DuoTech Barber' || !j.tabelas) throw new Error('formato');
        const cont = Object.entries(j.tabelas).map(([t, l]) => [t, Array.isArray(l) ? l.length : 0]).filter(x => x[1] > 0);
        const soma = cont.reduce((s, x) => s + x[1], 0);
        out.innerHTML = `<p class="text-sm" style="margin-top:10px"><i class="bi bi-check-circle" style="color:var(--verde)"></i>
          Backup da <b>${esc(j.barbearia || '')}</b> de <b>${dataHora(j.gerado_em)}</b>: ${n0(soma)} registros em ${cont.length} tabelas.</p>
          <div class="bk-tabelas">${cont.map(([t, n]) => `<div><span>${esc(t)}</span><b>${n0(n)}</b></div>`).join('')}</div>`;
      } catch (_) { out.innerHTML = '<p class="text-sm" style="margin-top:10px;color:var(--vermelho)">Este arquivo não é um backup do DuoTech Barber, ou está danificado.</p>'; }
    };
    leitor.readAsText(f);
  },
};

Object.assign(TITULOS, { backup: 'Backup do sistema' });

/* estilo */
const css = document.createElement('style');
css.textContent = `
.bk-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}
.bk-kpis>div{background:var(--card2);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-width:0}
.bk-kpis span{display:block;font-size:.72rem;color:var(--muted)}
.bk-kpis b{display:block;font-size:1rem;overflow-wrap:anywhere}
.bk-kpis small{display:block;font-size:.72rem;color:var(--muted)}
.bk-botoes{display:flex;flex-wrap:wrap;gap:8px}
.bk-botoes .btn-modal{width:auto;flex:1 1 200px}
.bk-prog{margin-top:12px}
.bk-barra{height:8px;border-radius:8px;background:var(--line);overflow:hidden}
.bk-barra i{display:block;height:100%;width:0;background:var(--accent,#c8a24a);transition:width .2s}
.bk-prog small{display:block;margin-top:6px;color:var(--muted)}
.bk-alerta{background:var(--accent-m);color:var(--ink);border:1px solid var(--accent);border-radius:10px;padding:8px 12px;font-size:.84rem;margin-bottom:12px}
.bk-tabelas{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;margin-top:8px}
.bk-tabelas>div{border:1px solid var(--line);display:flex;justify-content:space-between;gap:8px;font-size:.8rem;padding:6px 10px;border-radius:8px;background:var(--card2);min-width:0}
.bk-tabelas span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bkArquivo{max-width:100%;font-size:.84rem}
@media (max-width:520px){.bk-kpis{grid-template-columns:1fr}}`;
document.head.appendChild(css);
})();
