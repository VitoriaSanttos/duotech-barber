/* ═══════════════════════════════════════════════
   v89-importar.js · Financeiro → Importar do CashBarber (conferir as contas)
   1) Baixe a planilha no CashBarber (Transações financeiras ou Relatórios) em CSV ou Excel.
   2) Em Financeiro toque em "Importar do CashBarber" e escolha o arquivo.
   3) O sistema mostra mês a mês: quanto o CashBarber diz que entrou, as taxas, o líquido,
      quanto o sistema tem, e a lista do que está lá e falta aqui. Você escolhe o que lançar.
   Nada é lançado sem você confirmar. Saques não contam como entrada.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, dataBR, rpc, acao, janela, fechar, kpi, vazio, FORMAS } = V15;
let ARQ = null;   // { cab: [...], linhas: [[...]], nome }
let RES = null, RESUMO_AVISO = false;

/* ── leitura do arquivo ── */
const carregarSheetJS = () => window.XLSX ? Promise.resolve() : new Promise((ok, erro) => {
  const s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  s.onload = ok; s.onerror = () => erro(new Error('Não consegui abrir o leitor de Excel. Salve a planilha como CSV e tente de novo.'));
  document.head.appendChild(s);
});
function lerCSV(txt){
  const l1 = txt.split(/\r?\n/).find(x => x.trim()) || '';
  const sep = (l1.match(/;/g) || []).length >= (l1.match(/,/g) || []).length ? ';' : (l1.includes('\t') ? '\t' : ',');
  const rows = []; let row = [], cel = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cel); cel = ''; }
    else if (c === '\n') { row.push(cel); rows.push(row); row = []; cel = ''; }
    else if (c !== '\r') cel += c;
  }
  if (cel || row.length) { row.push(cel); rows.push(row); }
  return rows;
}
async function lerArquivo(f){
  const nome = f.name.toLowerCase();
  if (/\.(xlsx|xls)$/.test(nome)) {
    await carregarSheetJS();
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  }
  const buf = await f.arrayBuffer();
  let txt = new TextDecoder('utf-8').decode(buf);
  if (txt.includes('�')) txt = new TextDecoder('windows-1252').decode(buf);
  return lerCSV(txt.replace(/^﻿/, ''));
}

/* ── interpretar datas e valores ── */
function data(v){
  if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);   // número de série do Excel
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (m) { const a = m[3].length === 2 ? '20' + m[3] : m[3]; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
function valor(v){
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[R$\s ]/g, '');
  if (!s) return null;
  const neg = /^-|\(.*\)|-$/.test(s); s = s.replace(/[()\-+]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = parseFloat(s); return isNaN(n) ? null : (neg ? -n : n);
}
const sem = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function forma(v){
  const s = sem(v);
  if (/pix/.test(s)) return 'pix';
  if (/debito/.test(s)) return 'cartao_debito';
  if (/credito|cartao|cashpag|card/.test(s)) return 'cartao_credito';
  if (/dinheiro|especie/.test(s)) return 'dinheiro';
  if (/boleto/.test(s)) return 'boleto';
  return s ? s.slice(0, 30) : null;
}

/* ── colunas ── */
const CAMPOS = [
  ['data', 'Data', /^data|^dia|pagamento em|pago em|recebid|criad|competencia/],
  ['valor', 'Valor (bruto)', /bruto|^valor$|valor total|^total|valor pago|valor da/],
  ['taxa', 'Taxa', /taxa|tarifa|desconto|fee/],
  ['liquido', 'Líquido', /liquid/],
  ['descricao', 'Cliente / descrição', /cliente|descri|nome|servic|produto|plano|historico/],
  ['forma', 'Forma de pagamento', /forma|metodo|meio|bandeira|pagamento$/],
  ['tipo', 'Tipo (entrada/saída/saque)', /^tipo|natureza|operac|movimenta|status/],
];
function acharCabecalho(rows){
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const r = rows[i].map(x => String(x).trim());
    if (r.filter(x => x && valor(x) == null && !data(x)).length >= 3) return i;
  }
  return 0;
}
function mapear(cab){
  const m = {}, usadas = new Set(), c = cab.map(sem);
  CAMPOS.forEach(([k, , re]) => { const i = c.findIndex((h, j) => !usadas.has(j) && re.test(h)); if (i >= 0) { m[k] = i; usadas.add(i); } });
  return m;
}

/* ── telas ── */
const FIN = window.FIN;
FIN.importar = function(){
  ARQ = null; RES = null;
  janela('<i class="bi bi-upload"></i> Importar do CashBarber', `
    <p class="text-sm" style="margin-bottom:8px">Para conferir as contas com o CashBarber:</p>
    <ol class="text-sm" style="margin:0 0 12px 18px;line-height:1.6">
      <li>No CashBarber, abra <b>Transações financeiras</b> (ou <b>Relatórios → Financeiro</b>), escolha o período e baixe em <b>Excel</b> ou <b>CSV</b>.</li>
      <li>Escolha o arquivo aqui embaixo.</li>
      <li>Confira as colunas e toque em <b>Conferir</b>. Nada é lançado sem você confirmar.</li></ol>
    <div class="campo"><label for="impArq">Planilha do CashBarber</label><input type="file" id="impArq" accept=".csv,.xlsx,.xls,.txt" onchange="FIN.impLer(this.files[0])"></div>
    <div id="impMapa"></div>`);
};
FIN.impLer = async function(f){
  const box = document.getElementById('impMapa'); if (!f) return;
  box.innerHTML = '<p class="text-sm text-muted"><i class="bi bi-hourglass-split"></i> Lendo a planilha…</p>';
  try {
    const rows = (await lerArquivo(f)).filter(r => r.some(x => String(x).trim()));
    const h = acharCabecalho(rows), cab = rows[h].map((x, i) => String(x).trim() || `Coluna ${i + 1}`), linhas = rows.slice(h + 1);
    if (!linhas.length) throw new Error('A planilha está vazia.');
    ARQ = { cab, linhas, nome: f.name };
    const m = mapear(cab);
    const op = k => `<option value="">— não tem —</option>${cab.map((c, i) => `<option value="${i}" ${m[k] === i ? 'selected' : ''}>${esc(c)}</option>`).join('')}`;
    box.innerHTML = `<p class="text-sm" style="margin:6px 0"><b>${linhas.length}</b> linha(s) em <b>${esc(f.name)}</b>. Confira qual coluna é cada coisa:</p>
      <div class="campo-row" style="flex-wrap:wrap">${CAMPOS.map(([k, t]) => `<div class="campo" style="min-width:150px"><label for="impC_${k}">${t}</label><select id="impC_${k}">${op(k)}</select></div>`).join('')}</div>
      <div style="overflow:auto;max-height:180px;margin:8px 0;border:1px solid var(--borda,#ddd);border-radius:8px"><table class="text-sm" style="border-collapse:collapse;width:100%">
        <tr>${cab.map(c => `<th style="text-align:left;padding:4px 6px;white-space:nowrap">${esc(c)}</th>`).join('')}</tr>
        ${linhas.slice(0, 5).map(r => `<tr>${cab.map((_, i) => `<td style="padding:4px 6px;white-space:nowrap;border-top:1px solid var(--borda,#eee)">${esc(r[i] instanceof Date ? dataBR(data(r[i])) : r[i])}</td>`).join('')}</tr>`).join('')}</table></div>
      <button class="btn-modal primario" id="impOk" onclick="FIN.impConferir()"><i class="bi bi-check2-square"></i> Conferir</button>`;
  } catch (e) { box.innerHTML = `<p class="text-sm vermelho">${esc(e.message || e)}</p>`; }
};
FIN.impConferir = async function(){
  if (!ARQ) return; RESUMO_AVISO = false;
  const col = {}; CAMPOS.forEach(([k]) => { const v = document.getElementById('impC_' + k).value; col[k] = v === '' ? null : Number(v); });
  if (col.data == null || (col.valor == null && col.liquido == null)) return DB.toast('Escolha pelo menos a coluna da data e a do valor.', 'aviso');
  const pega = (r, k) => col[k] == null ? '' : r[col[k]];
  const itens = [], saques = []; let ignoradas = 0;
  ARQ.linhas.forEach(r => {
    const d = data(pega(r, 'data')); let bruto = valor(pega(r, 'valor')), liq = valor(pega(r, 'liquido')), tx = valor(pega(r, 'taxa'));
    if (bruto == null) bruto = liq; if (!d || bruto == null || bruto === 0) { ignoradas++; return; }
    const tipoTxt = sem(pega(r, 'tipo')), desc = String(pega(r, 'descricao') || '').trim();
    if (/cancel|estorn|recus|falh|negad|pendente|aguard/.test(tipoTxt)) { ignoradas++; return; }
    const it = { data: d, valor: Math.abs(bruto), taxa: tx != null ? Math.abs(tx) : (liq != null && bruto != null ? Math.max(Math.abs(bruto) - Math.abs(liq), 0) : 0),
      liquido: liq != null ? Math.abs(liq) : null, descricao: desc, forma: forma(pega(r, 'forma')),
      tipo: (bruto < 0 || /saida|despesa|pagamento de conta|retirada/.test(tipoTxt) || /^taxa|^tarifa|aluguel|fornecedor|comissao|vale |salario|despesa/.test(sem(desc))) ? 'saida' : 'entrada' };
    if (it.tipo === 'saida' && /^taxa|^tarifa/.test(sem(desc))) { it.categoria = 'Taxas CashPag'; it.taxa = 0; }
    if (/saque|transferencia|retirada|resgate/.test(tipoTxt + ' ' + sem(desc))) saques.push(it); else itens.push(it);
  });
  if (!itens.length && !saques.length) return DB.toast('Não achei datas e valores nessas colunas. Confira a escolha das colunas.', 'aviso');
  const ds = itens.concat(saques).map(x => x.data).sort(), ini = ds[0], fim = ds[ds.length - 1];
  const btn = document.getElementById('impOk'); if (btn) btn.disabled = true;
  let sis; try { sis = await rpc('financeiro_conferir', { p_ini: ini, p_fim: fim }); } catch (e) { if (btn) btn.disabled = false; return DB.toast(V15.erro(e), 'erro'); }
  if (sis && sis.erro) { if (btn) btn.disabled = false; return DB.toast(sis.erro, 'aviso'); }
  // casar: mesmo tipo, mesmo valor (bruto ou líquido) e até 2 dias de diferença
  const livres = (sis.itens || []).map(x => ({ ...x, valor: Number(x.valor), usado: false }));
  const dia = s => new Date(s + 'T12:00:00').getTime() / 864e5;
  // dias que já têm o resumo diário do CashBarber (importado antes): tudo daquele dia já está no sistema
  const resumo = new Set(livres.filter(s => s.origem === 'cashbarber' || s.origem === 'cashbarber_estimado').map(s => String(s.data).slice(0, 10)));
  const jaImport = livres.filter(s => s.origem === 'cashbarber_import');
  itens.forEach(it => {
    if (resumo.has(it.data)) { it.casou = { resumo: true }; return; }
    const alvo = [it.valor, it.liquido].filter(v => v != null);
    const c = livres.find(s => !s.usado && s.tipo === it.tipo && alvo.some(v => Math.abs(s.valor - v) < 0.011) && Math.abs(dia(s.data) - dia(it.data)) <= 2);
    if (c) { c.usado = true; it.casou = c; }
  });
  const meses = {};
  const M = k => meses[k] = meses[k] || { cb: 0, taxa: 0, liq: 0, sis: 0, falta: 0, nfalta: 0, saque: 0 };
  itens.filter(x => x.tipo === 'entrada' && x.casou && x.casou.resumo).length && (RESUMO_AVISO = true);
  itens.filter(x => x.tipo === 'entrada').forEach(x => { const m = M(x.data.slice(0, 7)); m.cb += x.valor; m.taxa += x.taxa; m.liq += x.liquido != null ? x.liquido : x.valor - x.taxa; if (!x.casou) { m.falta += x.valor; m.nfalta++; } });
  saques.forEach(x => { M(x.data.slice(0, 7)).saque += x.valor; });
  livres.filter(s => s.tipo === 'entrada').forEach(s => { M(String(s.data).slice(0, 7)).sis += s.valor; });
  RES = { itens, saques, faltam: itens.filter(x => !x.casou), meses, ini, fim, ignoradas };
  mostrar();
};
function mostrar(){
  const R = RES, faltam = R.faltam, tot = k => Object.values(R.meses).reduce((t, m) => t + m[k], 0);
  const nomeMes = k => V15.nomeMes ? V15.nomeMes(k) : k;
  janela('<i class="bi bi-check2-square"></i> Conferência com o CashBarber', `
    <p class="text-sm text-muted" style="margin-bottom:8px">${esc(ARQ.nome)} · de ${dataBR(R.ini)} a ${dataBR(R.fim)}${R.ignoradas ? ` · ${R.ignoradas} linha(s) sem valor, canceladas ou recusadas foram ignoradas` : ''}</p>
    <div class="v14-kpis">${kpi('CashBarber (bruto)', moeda(tot('cb')), `líquido ${moeda(tot('liq'))}`, 'destaque')}${kpi('Taxas', moeda(tot('taxa')), tot('cb') ? V15.pct(tot('taxa') / tot('cb') * 100) + ' do bruto' : '')}
      ${kpi('Saques', moeda(tot('saque')), R.saques.length + ' saque(s)')}${kpi('Falta no sistema', `<span class="${faltam.length ? 'vermelho' : 'verde'}">${moeda(tot('falta'))}</span>`, faltam.length + ' lançamento(s)')}</div>
    <div style="overflow:auto"><table class="text-sm" style="width:100%;border-collapse:collapse;margin:6px 0 12px">
      <tr>${['Mês', 'CashBarber', 'Taxas', 'Líquido', 'Saques', 'No sistema*', 'Falta lançar'].map(t => `<th style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--borda,#ddd)">${t}</th>`).join('')}</tr>
      ${Object.keys(R.meses).sort().map(k => { const m = R.meses[k]; return `<tr>${[nomeMes(k), moeda(m.cb), moeda(m.taxa), moeda(m.liq), moeda(m.saque), moeda(m.sis), m.nfalta ? `<b class="vermelho">${moeda(m.falta)} (${m.nfalta})</b>` : '<span class="verde">ok</span>']
        .map(v => `<td style="padding:5px 6px;border-bottom:1px solid var(--borda,#eee)">${v}</td>`).join('')}</tr>`; }).join('')}</table></div>
    ${RESUMO_AVISO ? '<p class="text-sm" style="margin-bottom:6px"><i class="bi bi-info-circle"></i> Dias que já têm o resumo diário do CashBarber no sistema contam como "ok", para não lançar duas vezes.</p>' : ''}
    <p class="text-sm text-muted" style="margin-bottom:10px">*No sistema entra tudo (atendimentos, caixa, Clube Gold, Pix). Por isso pode ser maior que o CashBarber.</p>
    ${R.saques.length ? `<div class="box-tit"><i class="bi bi-bank"></i> Saques</div>${R.saques.map(x => `<div class="v14-linha"><div><strong>${dataBR(x.data)}</strong><span>${esc(x.descricao || 'Saque')}</span></div><b>${moeda(x.valor)}</b></div>`).join('')}` : ''}
    <div class="box-tit" style="margin-top:10px"><i class="bi bi-exclamation-circle"></i> Está no CashBarber e falta no sistema · ${faltam.length}
      ${faltam.length ? `<span class="v15-filtros"><button onclick="FIN.impMarcar(true)">Marcar todos</button><button onclick="FIN.impMarcar(false)">Desmarcar</button></span>` : ''}</div>
    ${faltam.length ? `<div style="max-height:260px;overflow:auto">${faltam.map((x, i) => `<label class="v14-linha" style="cursor:pointer"><div style="display:flex;gap:8px;align-items:flex-start">
        <input type="checkbox" class="impFalta" data-i="${i}" checked style="margin-top:3px"><div><strong>${esc(x.descricao || 'Sem descrição')}</strong>
        <span>${dataBR(x.data)}${x.forma ? ' · ' + esc(FORMAS[x.forma] || x.forma) : ''}${x.taxa ? ' · taxa ' + moeda(x.taxa) : ''}</span></div></div>
        <b class="${x.tipo === 'entrada' ? 'verde' : 'vermelho'}">${x.tipo === 'entrada' ? '+' : '−'} ${moeda(x.valor)}</b></label>`).join('')}</div>
      <label class="text-sm" style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="impTaxas" ${tot('taxa') ? 'checked' : ''}> Lançar também as taxas como saída ("Taxas CashPag")</label>
      <button class="btn-modal primario" id="impLancar" onclick="FIN.impLancar()"><i class="bi bi-plus-lg"></i> Lançar os marcados no Financeiro</button>
      <p class="text-sm text-muted" style="margin-top:6px">Os importados ficam com a categoria "CashBarber" e podem ser apagados no Financeiro se precisar.</p>`
      : vazio('Tudo que está no CashBarber já está no sistema. As contas batem!')}`);
}
FIN.impMarcar = v => document.querySelectorAll('.impFalta').forEach(c => { c.checked = v; });
FIN.impLancar = async function(){
  const sel = [...document.querySelectorAll('.impFalta')].filter(c => c.checked).map(c => RES.faltam[Number(c.dataset.i)]);
  if (!sel.length) return DB.toast('Marque pelo menos um lançamento.', 'aviso');
  const taxas = document.getElementById('impTaxas') && document.getElementById('impTaxas').checked;
  const lista = [];
  sel.forEach(x => {
    lista.push({ tipo: x.tipo, data: x.data, valor: x.valor, descricao: (x.descricao || 'Importado do CashBarber').slice(0, 150), forma: x.forma, categoria: x.categoria || (x.tipo === 'entrada' ? 'CashBarber' : 'Outros') });
    if (taxas && x.tipo === 'entrada' && x.taxa > 0) lista.push({ tipo: 'saida', data: x.data, valor: x.taxa, descricao: 'Taxa CashPag · ' + (x.descricao || '').slice(0, 120), forma: x.forma, categoria: 'Taxas CashPag' });
  });
  const btn = document.getElementById('impLancar'); let ok = 0, rep = 0;
  for (let i = 0; i < lista.length; i += 400) {
    const r = await acao('financeiro_importar', { p_itens: lista.slice(i, i + 400) }, btn);
    if (!r) return;
    ok += r.lancados || 0; rep += r.repetidos || 0;
  }
  DB.toast(`${ok} lançamento(s) importado(s)${rep ? ` · ${rep} já estavam lá` : ''}.`, 'sucesso', 6000);
  fechar(); navegar('financeiro');
};
})();
