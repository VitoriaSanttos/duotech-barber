/* ═══════════════════════════════════════════════
   v36-acessos.js · Controle: quem já entrou no link/app do cliente e quem confirmou o horário
   Dados: rpc('acessos_painel') (recepção e admin).
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, kpi, vazio, tela, rpc, REAL, janela, acao } = V15;
const dh = iso => { if (!iso) return '—'; const d = new Date(iso);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const atras = iso => { if (!iso) return ''; const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 60 ? `há ${Math.max(m, 1)} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const wa = (x, msg) => x.whatsapp ? `https://wa.me/55${String(x.whatsapp).replace(/\D/g, '').replace(/^55/, '')}?text=${encodeURIComponent(msg)}` : '';
const LINK = () => CONFIG.linkPagina('agendar.html');
let D = null, ABA = 'entraram', BUSCA = '';

const sit = x => x.primeiro ? '<span class="ac-pill ok">Já entrou</span>' : x.tem_conta ? '<span class="ac-pill med">Criou conta, não entrou</span>' : '<span class="ac-pill nao">Nunca entrou</span>';

const hojeK = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const maisDias = n => new Date(Date.now() - 3 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const vencTxt = x => { if (!x.venc) return ''; const v = x.venc, h = hojeK(), d = v.split('-').reverse().slice(0, 2).join('/');
  return v < h ? ` · <b style="color:var(--vermelho)">venceu ${d}</b>` : v <= maisDias(7) ? ` · <b style="color:#b36b00">vence ${d}</b>` : ` · pago até ${d}`; };
const semAc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let LIM = 200;
function lista(){
  let it = D.clientes;
  const q = semAc(BUSCA.trim());
  // com busca: procura em TODOS os clientes cadastrados, seja qual for a aba
  if (q) it = it.filter(x => semAc(x.nome).includes(q) || (q.replace(/\D/g, '').length >= 3 && String(x.whatsapp || '').replace(/\D/g, '').includes(q.replace(/\D/g, ''))));
  else if (ABA === 'entraram') it = it.filter(x => x.primeiro);
  else if (ABA === 'pendentes') it = it.filter(x => !x.primeiro && x.plano);
  else if (ABA === 'vencidos') it = it.filter(x => x.venc && x.venc < hojeK()).sort((a, b) => a.venc < b.venc ? -1 : 1);
  else if (ABA === 'avencer') it = it.filter(x => x.venc && x.venc >= hojeK() && x.venc <= maisDias(7)).sort((a, b) => a.venc < b.venc ? -1 : 1);
  else if (ABA === 'todos') it = [...it].sort((a, b) => semAc(a.nome).localeCompare(semAc(b.nome)));
  else if (ABA === 'nunca') it = it.filter(x => !x.primeiro).sort((a, b) => semAc(a.nome).localeCompare(semAc(b.nome)));
  if (!it.length) return vazio(ABA === 'vencidos' && !q ? 'Nenhum assinante com plano vencido.' : ABA === 'avencer' && !q ? 'Ninguém vence nos próximos 7 dias.' : q ? 'Nenhum cliente com esse nome ou WhatsApp.' : ABA === 'pendentes' ? 'Todos os assinantes já entraram.' : ABA === 'nunca' ? 'Todos os clientes já entraram no app.' : 'Ninguém por aqui ainda.');
  const total = it.length;
  return `${!q && ABA === 'nunca' ? `<p class="text-sm text-muted" style="margin-bottom:6px">${total} cliente${total === 1 ? '' : 's'} com cadastro que ainda não entraram no app. Toque em Convidar para mandar o link pelo WhatsApp.</p>` : ''}${q || ABA === 'todos' ? `<p class="text-sm text-muted" style="margin-bottom:6px">${total} cliente${total === 1 ? '' : 's'}${q ? ' encontrado' + (total === 1 ? '' : 's') : ' cadastrados, em ordem alfabética'}</p>` : ''}
  <div class="section-box">${it.slice(0, LIM).map(x => `<div class="v15-rank"><div>
      <strong>${esc(x.nome)}</strong>
      <small>${sit(x)}${x.plano ? ' · ' + esc(x.plano) + vencTxt(x) : ''}${x.agend_link ? ` · ${x.agend_link} agendamento(s) pelo link` : ''}</small>
      <small>${x.primeiro ? `Primeiro acesso ${dh(x.primeiro)} · último ${dh(x.ultimo)} (${atras(x.ultimo)}) · ${x.acessos} entrada(s)` : 'Ainda não acessou o link'}</small></div>
      <div class="v15-plano-acoes">${x.whatsapp ? `<button class="btn-topo" onclick="ACESSOS.senha('${x.id}')"><i class="bi bi-key"></i> Nova senha</button>` : ''}${x.venc && x.venc <= maisDias(7) && x.whatsapp ? `<a class="btn-topo" style="text-decoration:none" target="_blank" rel="noopener" href="${wa(x, `Oi, ${(x.nome || '').split(' ')[0]}! Seu plano ${x.plano} ${x.venc < hojeK() ? 'venceu' : 'vence'} em ${x.venc.split('-').reverse().join('/')}. O plano é pago no começo do mês para você continuar usando sem parar. Posso te mandar o Pix?`)}"><i class="bi bi-whatsapp"></i> Cobrar</a>` : ''}</div>
      ${!x.primeiro && x.whatsapp ? `<div class="v15-plano-acoes"><a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="${wa(x, `Oi, ${(x.nome || '').split(' ')[0]}! Agora você pode agendar${x.plano ? ' e ver seu plano' : ''} pelo nosso link: ${LINK()}`)}"><i class="bi bi-whatsapp"></i> Convidar</a></div>` : ''}</div>`).join('')}</div>${total > LIM ? `<button class="btn-topo" style="margin-top:8px" onclick="ACESSOS.mais()">Mostrar mais (${total - LIM})</button>` : ''}`;
}
function agend(){
  if (!D.agendamentos.length) return vazio('Nenhum agendamento pelo link nos últimos 60 dias.');
  return `<div class="section-box">${D.agendamentos.map(a => {
    const st = a.desmarcou ? '<span class="ac-pill nao">Desmarcou pelo link</span>'
      : a.confirmou ? `<span class="ac-pill ok"><i class="bi bi-check2-circle"></i> Confirmou pelo link · ${dh(a.confirmou)}</span>`
      : a.status === 'concluido' ? '<span class="ac-pill ok">Atendido</span>' : a.status === 'faltou' ? '<span class="ac-pill nao">Faltou</span>'
      : a.status === 'cancelado' ? '<span class="ac-pill nao">Cancelado</span>'
      : new Date(a.inicio) < new Date() ? '<span class="ac-pill med">Passou sem confirmar</span>' : '<span class="ac-pill med">Aguardando confirmação</span>';
    return `<div class="v15-rank"><div><strong>${dh(a.inicio)} · ${esc(a.cliente)}</strong>
      <small>${esc(a.servico || '')}${a.barbeiro ? ' · ' + esc(a.barbeiro.split(' ')[0]) : ''} · marcado ${dh(a.criado_em)}</small><small>${st}</small></div>
      ${!a.confirmou && !a.desmarcou && a.status === 'agendado' && new Date(a.inicio) > new Date() && a.whatsapp
        ? `<div class="v15-plano-acoes"><a class="btn-topo" style="text-decoration:none" target="_blank" rel="noopener" href="${wa(a, `Oi, ${(a.cliente || '').split(' ')[0]}! Passando para confirmar seu horário (${dh(a.inicio)}). Toque no link para confirmar: ${LINK()}?confirmar=${a.id}`)}"><i class="bi bi-whatsapp"></i> Pedir confirmação</a></div>` : ''}</div>`; }).join('')}</div>`;
}
// v111 · painel do aplicativo: quantos clientes já agendam pelo app e quanto da agenda vem de lá
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
async function carregarApp(){
  try {
    const sb = await Equipe.sb(), eid = await Equipe.eid();
    const agora = new Date(Date.now() - 3 * 36e5), meses = [];
    for (let i = 5; i >= 0; i--) {
      const ini = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, 1, 3));
      const fim = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i + 1, 1, 3));
      meses.push({ rot: MESES[ini.getUTCMonth()], ini: ini.toISOString(), fim: fim.toISOString() });
    }
    const conta = (m, app) => { let q = sb.from('agendamentos').select('id', { count: 'exact', head: true })
      .eq('empresa_id', eid).gte('inicio', m.ini).lt('inicio', m.fim).neq('status', 'cancelado');
      if (app) q = q.eq('origem', 'link'); return q; };
    const res = await Promise.all(meses.flatMap(m => [conta(m, true), conta(m, false)]));
    meses.forEach((m, i) => { m.app = res[2 * i].count || 0; m.total = res[2 * i + 1].count || 0; });
    const tot = await sb.from('agendamentos').select('id', { count: 'exact', head: true }).eq('empresa_id', eid).eq('origem', 'link').neq('status', 'cancelado');
    return { meses, appTotal: tot.count || 0 };
  } catch (e) { console.warn('painel do app', e); return null; }
}
function blocoApp(){
  const cl = D.clientes || [], A = D._app;
  const agendam = cl.filter(x => x.agend_link > 0).length, entraram = cl.filter(x => x.primeiro).length, nunca = cl.length - entraram;
  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  const m = A && A.meses[A.meses.length - 1];
  const max = A ? Math.max(1, ...A.meses.map(x => x.total)) : 1;
  return `<div class="section-box" style="margin-bottom:14px"><h3 style="margin:0 0 4px"><i class="bi bi-phone"></i> Aplicativo</h3>
  <p class="text-sm text-muted" style="margin:0 0 10px">Quanto da agenda já vem pelo app e quantos clientes cadastrados ainda faltam entrar.</p>
  <div class="v14-kpis">${kpi('Clientes que agendam pelo app', agendam, `${pct(agendam, cl.length)}% dos ${cl.length} cadastrados`, 'destaque')}
    ${m ? kpi('Agendamentos pelo app no mês', m.app, `${pct(m.app, m.total)}% dos ${m.total} do mês`) : ''}
    ${A ? kpi('Agendamentos pelo app (total)', A.appTotal, 'desde o começo') : ''}
    ${kpi('Ainda não entraram', nunca, `${pct(nunca, cl.length)}% dos cadastrados`)}</div>
  ${A ? `<div style="margin-top:10px">${A.meses.map(x => `<div style="display:flex;align-items:center;gap:8px;margin:4px 0;font-size:.85rem">
      <span style="width:34px">${x.rot}</span>
      <div style="flex:1;height:14px;border-radius:7px;background:rgba(255,255,255,.08);overflow:hidden;display:flex">
        <div title="Pelo app" style="width:${x.app * 100 / max}%;background:var(--dourado,#d4a64a)"></div>
        <div title="No balcão" style="width:${(x.total - x.app) * 100 / max}%;background:rgba(255,255,255,.25)"></div></div>
      <span style="width:96px;text-align:right">${x.app} de ${x.total} · ${pct(x.app, x.total)}%</span></div>`).join('')}
    <p class="text-sm text-muted" style="margin:6px 0 0"><span style="color:var(--dourado,#d4a64a)">■</span> pelo app · <span style="opacity:.6">■</span> no balcão (sem os cancelados)</p></div>` : ''}
  ${nunca ? `<div class="v15-plano-acoes" style="margin-top:8px"><button class="btn-topo primario" onclick="ACESSOS.aba('nunca')"><i class="bi bi-whatsapp"></i> Ver quem falta entrar e convidar</button></div>` : ''}</div>`;
}
function corpo(){
  const r = D.resumo, g = D.agendamentos_link;
  return `<div class="section-header"><h2>Acessos dos clientes</h2></div>
  <p class="text-sm text-muted mb-16">Quem já entrou no link de agendamento e quem confirmou o horário pelo link. A confirmação também aparece na Agenda, com o selo verde.</p>
  ${blocoApp()}
  <div class="v14-kpis">${kpi('Já entraram', r.entraram, `de ${r.clientes} clientes`, 'destaque')}${kpi('Entraram na semana', r.ultimos7, 'últimos 7 dias')}
    ${kpi('Assinantes que entraram', `${r.assinantes_entraram}/${r.assinantes}`, 'planos ativos')}${kpi('Confirmaram pelo link', g.confirmaram, `${g.aguardando} aguardando · ${g.desmarcaram} desmarcaram`)}</div>
  <div class="v15-filtros">${[['entraram', 'Quem já entrou'], ['pendentes', 'Assinantes que ainda não entraram'], ['nunca', 'Ainda não entraram (todos)'], ['todos', 'Todos os clientes (A-Z)'], ['vencidos', 'Plano vencido'], ['avencer', 'Vence em 7 dias'], ['agend', 'Agendamentos pelo link']].map(([k, t]) => `<button class="${k === ABA ? 'ativo' : ''}" onclick="ACESSOS.aba('${k}')">${t}</button>`).join('')}</div>
  ${ABA === 'agend' ? '' : `<div class="campo" style="margin:10px 0"><input id="acBusca" placeholder="Buscar qualquer cliente por nome ou WhatsApp" value="${esc(BUSCA)}" oninput="ACESSOS.buscar(this.value)"></div>`}
  <div id="acLista">${ABA === 'agend' ? agend() : lista()}</div>`;
}
window.ACESSOS = {
  senha(id){
    const x = D.clientes.find(c => c.id === id); if (!x) return;
    janela('<i class="bi bi-key"></i> Nova senha · ' + esc(x.nome), `<p class="text-sm" style="margin-bottom:8px">O login do cliente é o WhatsApp. A senha antiga deixa de valer. Deixe em branco para o sistema criar uma.</p>
      <div class="campo"><label for="acSenha">Senha nova <span class="text-muted">(opcional, mínimo 4)</span></label><input id="acSenha" maxlength="30" autocomplete="off" placeholder="Em branco = o sistema cria"></div>
      <button class="btn-modal primario" onclick="ACESSOS.gerar('${id}',this)"><i class="bi bi-check2"></i> Criar senha</button>`);
  },
  async gerar(id, btn){
    const r = await acao('cliente_nova_senha', { p_cliente: id, p_senha: document.getElementById('acSenha').value.trim() || null }, btn);
    if (!r || !r.senha) return;
    const n = String(r.whatsapp || '').replace(/\D/g, '').replace(/^55/, '');
    const msg = `Oi, ${(r.nome || '').split(' ')[0]}! Sua nova senha do app da ${CONFIG.BARBEARIA_NOME || 'barbearia'}:\n\nLink: ${LINK()}\nLogin: seu WhatsApp (${n})\nSenha: ${r.senha}\n\nNo primeiro acesso o app pede para você criar a sua senha.`;
    window.__msgSenha = msg;
    janela('<i class="bi bi-check2-circle"></i> Senha criada', `<p class="text-sm" style="margin-bottom:8px">Mande para o cliente. A senha só aparece agora.</p>
      <pre style="white-space:pre-wrap;background:rgba(255,255,255,.06);padding:10px;border-radius:10px;font-size:.85rem">${esc(msg)}</pre>
      <div class="v15-plano-acoes"><a class="btn-topo primario" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/55${n}?text=${encodeURIComponent(msg)}"><i class="bi bi-whatsapp"></i> Enviar no WhatsApp</a>
      <button class="btn-topo" onclick="navigator.clipboard.writeText(window.__msgSenha).then(()=>DB.toast('Copiado','sucesso'))"><i class="bi bi-clipboard"></i> Copiar</button></div>`);
  },
  aba(k){ ABA = k; BUSCA = ''; LIM = 200; navegar('acessos'); },
  mais(){ LIM += 300; const el = document.getElementById('acLista'); if (el) el.innerHTML = lista(); },
  buscar(v){ BUSCA = v; LIM = 200; const el = document.getElementById('acLista'); if (el) el.innerHTML = lista(); },
};
TELAS.acessos = () => tela('Acessos dos clientes', async () => { const [d, app] = await Promise.all([rpc('acessos_painel'), carregarApp()]); d._app = app; return d; }, d => { D = d; return corpo(); });
})();
