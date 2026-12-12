/* ═══════════════════════════════════════════════
   v37-barbeiro.js
   (1) Painel do barbeiro: Hoje · Minha agenda · Meus ganhos · Trocar senha
       (o barbeiro só enxerga o que é dele; o banco também bloqueia o resto)
   (2) Tela "Logins dos barbeiros" para o Thiago criar e passar os acessos
═══════════════════════════════════════════════ */
(function(){
'use strict';
const { esc, moeda, rpc, acao, funcao, tela, janela, fechar, kpi, vazio, seletorMes, mesAtual, somaMes, nomeMes, primeiro, hojeISO, REAL } = V15;
const TZ = 'America/Sao_Paulo';
let BARB;                 // undefined = ainda não sei · false = não é barbeiro · objeto = é barbeiro
let TIMER = null;
const hm = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const dia = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
const soma = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const dlong = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const ST = { agendado: ['Marcado', 'cinza'], confirmado: ['Confirmou', 'verde'], em_atendimento: ['Atendendo', 'azul'], concluido: ['Concluído', 'verde'], faltou: ['Faltou', 'vermelho'] };

/* ═══ 1. MODO BARBEIRO ═══ */
const css = `
body.modo-barb .topo-acoes button[onclick^="abrirModal"],body.modo-barb #alertaAsaas,body.modo-barb #sinoAvisos,body.modo-barb .sidebar-label{display:none!important}
.bb-top{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px}
.bb-card{background:var(--card,#1b1b1a);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 14px;margin-bottom:10px;display:flex;gap:12px;align-items:flex-start}
.bb-card.atend{border-color:#3b82f6}.bb-card.feito{opacity:.62}.bb-card.falta{opacity:.5}
.bb-hora{min-width:58px;font-weight:800;font-size:1rem;line-height:1.15}.bb-hora small{display:block;font-weight:500;opacity:.65;font-size:.72rem}
.bb-corpo{flex:1;min-width:0}.bb-corpo b{display:block;font-size:1rem}.bb-corpo span{font-size:.82rem;opacity:.75}
.bb-acoes{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.bb-acoes button{font-size:.8rem}
.bb-bloq{border-style:dashed;background:transparent}
.bb-dia{margin:16px 0 6px;font-weight:800;font-size:.92rem}
.bb-sen{display:flex;gap:8px;align-items:center;background:rgba(212,175,55,.12);border-radius:10px;padding:10px 12px;font-size:.82rem;margin-bottom:12px}
`;
function ativarModo(b){
  BARB = b;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.body.classList.add('modo-barb');
  const itens = [['bhoje', 'bi-calendar-day', 'Hoje'], ['bagenda', 'bi-calendar3', 'Minha agenda'], ['bganhos', 'bi-wallet2', 'Meus ganhos'], ['bsenha', 'bi-key', 'Trocar senha']];
  const nav = document.querySelector('.sidebar nav');
  if (nav) { nav.innerHTML = '<ul>' + itens.map(([k, i, t]) => `<li><a href="#" data-nav="${k}"><i class="bi ${i}"></i> ${t}</a></li>`).join('') + '</ul>'; nav.querySelectorAll('[data-nav]').forEach(a => a.onclick = e => { e.preventDefault(); navegar(a.dataset.nav); }); }
  const bn = document.querySelector('.bottom-nav ul');
  if (bn) { bn.innerHTML = itens.slice(0, 3).map(([k, i, t]) => `<li><a href="#" data-nav="${k}"><i class="bi ${i}"></i>${t.replace('Minha agenda', 'Agenda').replace('Meus ganhos', 'Ganhos')}</a></li>`).join('')
    + '<li><a href="#" data-nav="bsenha"><i class="bi bi-key"></i>Senha</a></li><li><a href="#" onclick="event.preventDefault();sairPainel()"><i class="bi bi-box-arrow-right"></i>Sair</a></li>';
    bn.querySelectorAll('[data-nav]').forEach(a => a.onclick = e => { e.preventDefault(); navegar(a.dataset.nav); }); }
  const mm = document.getElementById('menu-mais'); if (mm) mm.remove();
  if (window.mostrarUsuario) mostrarUsuario(b.nome, 'Barbeiro');
}
const LIBERADAS = ['bhoje', 'bagenda', 'bganhos', 'bsenha'];
const navOrig = window.navegar;
let esperando = null;
window.navegar = function(t, p){
  if (!REAL) return navOrig(t, p);
  if (BARB === undefined) {                       // ainda descobrindo quem entrou
    if (!window.Equipe || !Equipe.sb) return navOrig(t, p);
    const cp = document.getElementById('conteudo-principal'); if (cp) cp.innerHTML = '<p style="padding:24px;opacity:.7">Carregando…</p>';
    if (!esperando) esperando = descobrir().then(() => { esperando = null; navegar(t, p); });
    return;
  }
  if (BARB && !LIBERADAS.includes(t)) t = 'bhoje';
  clearInterval(TIMER);
  return navOrig(t, p);
};
async function descobrir(){
  try { const r = await rpc('barbeiro_eu'); if (r && r.barbeiro) ativarModo(r); else BARB = false; }
  catch (e) { BARB = false; }
}
Object.assign(TITULOS, { bhoje: 'Hoje', bagenda: 'Minha agenda', bganhos: 'Meus ganhos', bsenha: 'Trocar senha', logins: 'Logins dos barbeiros' });

const erroTela = e => `<div class="section-box">${esc(V15.erro(e))}</div>`;
const blocoItem = (x, hoje) => {
  const [rot, cor] = ST[x.status === 'agendado' && x.confirmou ? 'confirmado' : x.status] || [x.status, 'cinza'];
  const pode = x.status !== 'concluido' && x.status !== 'cancelado';
  const ate = dia(x.inicio) <= hoje;
  return `<div class="bb-card ${x.status === 'em_atendimento' ? 'atend' : x.status === 'concluido' ? 'feito' : x.status === 'faltou' ? 'falta' : ''}">
    <div class="bb-hora">${hm(x.inicio)}<small>até ${hm(x.fim)}</small></div>
    <div class="bb-corpo"><b>${esc(x.cliente || 'Cliente')}</b><span>${esc(x.servico || '')}${x.preco ? ' · ' + moeda(x.preco) : ''}</span>
      <div><span class="badge ${cor}">${rot}</span>${x.pago ? ' <span class="badge verde">Pago</span>' : ''}</div>
      ${x.obs && !/Importado do Cashbarber/.test(x.obs) ? `<div style="font-size:.78rem;opacity:.7;margin-top:4px">${esc(x.obs)}</div>` : ''}
      ${pode && ate ? `<div class="bb-acoes">
        ${x.status !== 'em_atendimento' ? `<button class="btn-topo primario" onclick="BARBEIRO.st('${x.id}','em_atendimento',this)"><i class="bi bi-scissors"></i> Cliente chegou / iniciar</button>` : `<button class="btn-topo" onclick="BARBEIRO.st('${x.id}','agendado',this)"><i class="bi bi-arrow-counterclockwise"></i> Voltar</button>`}
        ${x.status !== 'faltou' ? `<button class="btn-topo" onclick="BARBEIRO.st('${x.id}','faltou',this)"><i class="bi bi-person-x"></i> Faltou</button>` : `<button class="btn-topo" onclick="BARBEIRO.st('${x.id}','agendado',this)"><i class="bi bi-arrow-counterclockwise"></i> Desfazer falta</button>`}
      </div>` : ''}
    </div></div>`;
};
const blocoBloq = b => `<div class="bb-card bb-bloq"><div class="bb-hora">${hm(b.inicio)}<small>até ${hm(b.fim)}</small></div>
  <div class="bb-corpo"><b><i class="bi bi-slash-circle"></i> ${esc(b.motivo || 'Horário bloqueado')}</b>
  <div class="bb-acoes"><button class="btn-topo" onclick="BARBEIRO.desbloquear('${b.id}',this)"><i class="bi bi-unlock"></i> Liberar</button></div></div></div>`;

/* HOJE */
TELAS.bhoje = () => {
  const h = hojeISO();
  const t = tela('Hoje', () => rpc('barbeiro_agenda', { p_ini: h, p_fim: h }), d => {
    const its = d.itens, feitos = its.filter(x => x.status === 'concluido').length, faltas = its.filter(x => x.status === 'faltou').length;
    const prox = its.find(x => x.status === 'agendado' && new Date(x.inicio) > new Date());
    clearInterval(TIMER); TIMER = setInterval(() => { if (window._telaAtual === 'bhoje') navegar('bhoje'); else clearInterval(TIMER); }, 60000);
    return `<div class="section-header"><div><h2>Olá, ${esc(primeiro(BARB.nome))}</h2><p class="text-sm text-muted">${cap(dlong(h))}</p></div>
      <button class="btn-topo" onclick="navegar('bagenda')"><i class="bi bi-calendar3"></i> Minha agenda</button></div>
      <div class="v14-kpis">${kpi('Horários hoje', its.length, prox ? 'Próximo às ' + hm(prox.inicio) : '')}${kpi('Concluídos', feitos)}${kpi('Faltas', faltas)}</div>
      ${its.length || d.bloqueios.length ? [...its.map(x => ({ t: x.inicio, h: blocoItem(x, h) })), ...d.bloqueios.map(b => ({ t: b.inicio, h: blocoBloq(b) }))].sort((a, b) => a.t < b.t ? -1 : 1).map(x => x.h).join('')
        : vazio('Nenhum cliente marcado para hoje.')}
      <p class="text-sm text-muted" style="margin-top:12px">O pagamento do atendimento é lançado no Caixa pela recepção. Depois que ele entra, sua comissão aparece em “Meus ganhos”.</p>`;
  });
  return t;
};

/* MINHA AGENDA */
TELAS.bagenda = (p) => {
  const ini = (p && p.ini) || hojeISO(), fim = soma(ini, 6);
  return tela('Minha agenda', () => rpc('barbeiro_agenda', { p_ini: ini, p_fim: fim }), d => {
    const dias = []; for (let i = 0; i < 7; i++) dias.push(soma(ini, i));
    return `<div class="section-header"><div><h2>Minha agenda</h2><p class="text-sm text-muted">${cap(dlong(ini))} a ${dlong(fim)}</p></div>
      <button class="btn-topo primario" onclick="BARBEIRO.formBloquear()"><i class="bi bi-slash-circle"></i> Bloquear horário</button></div>
      <div class="bb-top"><button class="btn-topo" onclick="navegar('bagenda',{ini:'${soma(ini, -7)}'})"><i class="bi bi-chevron-left"></i> Semana anterior</button>
        <button class="btn-topo" onclick="navegar('bagenda')">Hoje</button>
        <button class="btn-topo" onclick="navegar('bagenda',{ini:'${soma(ini, 7)}'})">Próxima semana <i class="bi bi-chevron-right"></i></button></div>
      ${dias.map(k => {
        const its = d.itens.filter(x => dia(x.inicio) === k), bl = d.bloqueios.filter(b => dia(b.inicio) <= k && dia(b.fim) >= k);
        const todos = [...its.map(x => ({ t: x.inicio, h: blocoItem(x, hojeISO()) })), ...bl.map(b => ({ t: b.inicio, h: blocoBloq(b) }))].sort((a, b) => a.t < b.t ? -1 : 1);
        return `<div class="bb-dia">${cap(dlong(k))} <span class="text-muted" style="font-weight:500">· ${its.length} horário${its.length === 1 ? '' : 's'}</span></div>${todos.length ? todos.map(x => x.h).join('') : '<p class="text-sm text-muted">Livre.</p>'}`;
      }).join('')}`;
  });
};

/* POTE DOS ASSINANTES (parte do barbeiro) */
const fichasBR = n => Number(n || 0).toLocaleString('pt-BR');
function blocoPote(p){
  if (!p || p.erro) return '';
  const part = Number(p.fichas_total) ? (Number(p.fichas) / Number(p.fichas_total) * 100).toFixed(1).replace('.', ',') : '0';
  return `<div class="section-box"><div class="box-tit"><i class="bi bi-pie-chart"></i> Pote dos assinantes</div>
    <div class="v14-kpis">${kpi('Minhas fichas', fichasBR(p.fichas), `${p.servicos} serviço${p.servicos == 1 ? '' : 's'} de assinante`)}
      ${kpi('Minha parte', part + '%', 'das fichas da barbearia')}
      ${kpi(p.fechado ? 'Pote a receber' : 'Pote do mês', p.fechado ? moeda(p.pagar) : 'Mês em andamento', p.fechado ? 'mês fechado' : 'o valor em reais sai quando o mês fecha', p.fechado && Number(p.pagar) > 0 ? 'ok' : '')}</div>
    ${(p.por_servico || []).length ? `<div class="text-sm" style="margin-top:6px">${p.por_servico.map(s => `${esc(s.servico)}: ${s.feitos} × ${s.vale} = <b>${fichasBR(s.fichas)}</b> fichas`).join(' · ')}</div>` : '<p class="text-sm text-muted">Nenhum atendimento de assinante finalizado neste mês ainda.</p>'}
    <p class="text-sm text-muted" style="margin-top:6px">Cada atendimento de cliente do Clube Gold vale fichas (corte 60, barba 30). No fim do mês, parte do que os assinantes pagaram é dividida pelas fichas de cada um.</p></div>`;
}

/* MEUS GANHOS */
TELAS.bganhos = (p) => {
  const mes = (p && p.mes) || mesAtual(), ini = mes + '-01', fim = somaMes(mes, 1) + '-01';
  const ult = soma(fim, -1);
  return tela('Meus ganhos', async () => { const g = await rpc('barbeiro_ganhos', { p_ini: ini, p_fim: ult }); try { g.__pote = await rpc('pote_meu', { p_ini: ini, p_fim: ult }); } catch (_) { g.__pote = null; } return g; }, g => `
    <div class="section-header"><div><h2>Meus ganhos</h2><p class="text-sm text-muted">Sua comissão: ${String(Number(g.pct)).replace('.', ',')}% sobre cada atendimento</p></div></div>
    ${seletorMes('bganhos', mes)}
    <div class="v14-kpis">
      ${kpi('A receber', moeda(g.falta_pagar), 'comissão − vales − já pago', g.falta_pagar > 0 ? 'ok' : '')}
      ${kpi('Comissão do mês', moeda(g.comissao), 'atendimentos já pagos pelo cliente')}
      ${kpi('Já recebi', moeda(g.pagos))}
      ${kpi('Vales', moeda(g.vales))}
    </div>
    ${blocoPote(g.__pote)}
    <div class="section-box"><div class="box-tit"><i class="bi bi-hourglass-split"></i> Ainda não lançado no caixa</div>
      <p><b>${moeda(g.previsto)}</b> de comissão prevista em atendimentos concluídos que a recepção ainda não registrou o pagamento. Entra em “Comissão do mês” assim que for lançado.</p></div>
    <div class="v14-kpis">${kpi('Atendimentos', g.atendimentos)}${kpi('Clientes', g.clientes)}${kpi('Faltas', g.faltas)}${kpi('Faturado por mim', moeda(g.faturado))}</div>
    <div class="section-box"><div class="box-tit">Lançamentos do mês</div>
      ${g.lancamentos.length ? g.lancamentos.map(l => `<div class="v15-rank"><div><strong>${esc(l.descricao || l.categoria)}</strong><small>${V15.dataBR(l.data)} · ${l.tipo === 'entrada' ? 'Atendimento' : esc(l.categoria)}</small></div>
        <div class="v15-rank-v"><b>${l.tipo === 'entrada' ? moeda(l.comissao || 0) : '− ' + moeda(l.valor)}</b></div></div>`).join('') : vazio('Nenhum lançamento neste mês.')}</div>`);
};

/* TROCAR SENHA */
TELAS.bsenha = () => `<div class="section-header"><div><h2>Trocar senha</h2><p class="text-sm text-muted">Use pelo menos 8 caracteres. Só você deve saber.</p></div></div>
  <div class="section-box" style="max-width:420px"><div class="campo"><label for="bsN">Nova senha</label><input id="bsN" type="password" autocomplete="new-password"></div>
  <div class="campo"><label for="bsC">Repita a nova senha</label><input id="bsC" type="password" autocomplete="new-password"></div>
  <button class="btn-modal primario" onclick="BARBEIRO.senha(this)"><i class="bi bi-check2"></i> Salvar senha</button></div>`;

window.BARBEIRO = {
  async st(id, s, btn){ if (await acao('barbeiro_status', { p_id: id, p_status: s }, btn)) navegar(window._telaAtual); },
  async desbloquear(id, btn){ if (await acao('barbeiro_desbloquear', { p_id: id }, btn, 'Horário liberado')) navegar(window._telaAtual); },
  formBloquear(){
    const h = hojeISO();
    janela('Bloquear horário', `<div class="campo"><label>Dia</label><input type="date" id="bbD" value="${h}" min="${h}"></div>
      <label class="v15-check"><input type="checkbox" id="bbTodo"> Folga o dia todo</label>
      <div class="campo-grupo" style="display:flex;gap:8px"><div class="campo" style="flex:1"><label>Das</label><input type="time" id="bbI" value="12:00"></div><div class="campo" style="flex:1"><label>Até</label><input type="time" id="bbF" value="13:00"></div></div>
      <div class="campo"><label>Motivo (opcional)</label><input id="bbM" placeholder="Almoço, consulta, folga…"></div>
      <button class="btn-modal primario" onclick="BARBEIRO.bloquear(this)"><i class="bi bi-slash-circle"></i> Bloquear</button>`);
  },
  async bloquear(btn){
    const d = document.getElementById('bbD').value, todo = document.getElementById('bbTodo').checked;
    const i = todo ? '00:00' : document.getElementById('bbI').value, f = todo ? '23:59' : document.getElementById('bbF').value;
    if (!d || !i || !f) return DB.toast('Preencha o dia e os horários.', 'aviso');
    if (await acao('barbeiro_bloquear', { p_inicio: `${d}T${i}:00-03:00`, p_fim: `${d}T${f}:00-03:00`, p_motivo: document.getElementById('bbM').value }, btn, 'Horário bloqueado')) { fechar(); navegar(window._telaAtual); }
  },
  async senha(btn){
    const a = document.getElementById('bsN').value, b = document.getElementById('bsC').value;
    if (a.length < 8) return DB.toast('A senha precisa ter pelo menos 8 caracteres.', 'aviso');
    if (a !== b) return DB.toast('As senhas não são iguais.', 'aviso');
    btn.disabled = true;
    const { error } = await (await Equipe.sb()).auth.updateUser({ password: a });
    btn.disabled = false;
    if (error) return DB.toast('Não consegui trocar: ' + error.message, 'erro', 5500);
    DB.toast('Senha trocada!', 'sucesso'); document.getElementById('bsN').value = document.getElementById('bsC').value = '';
  },
};

/* ═══ 2. LOGINS DOS BARBEIROS (tela do Thiago) ═══ */
const gerarSenha = () => { const l = 'abcdefghjkmnpqrstuvwxyz', n = '23456789'; const p = k => k[Math.floor(Math.random() * k.length)];
  return p(l).toUpperCase() + p(l) + p(l) + p(l) + '-' + p(n) + p(n) + p(n) + p(n); };
const semAcento = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const LINKPAINEL = () => CONFIG.linkPagina('index.html');
let ACESSOS = [];

TELAS.logins = () => tela('Logins dos barbeiros', () => rpc('equipe_acessos'), d => {
  ACESSOS = d.itens;
  return `<div class="section-header"><div><h2>Logins dos barbeiros</h2><p class="text-sm text-muted">Cada barbeiro entra no próprio painel e vê só a agenda e os ganhos dele.</p></div></div>
  <div class="section-box" style="margin-bottom:12px"><p class="text-sm">1) Toque em <b>Criar login</b>. 2) Mande o login e a senha para ele pelo WhatsApp. 3) Ele entra pelo link do painel e, se quiser, troca a senha em “Trocar senha”.</p></div>
  ${d.itens.map(b => `<div class="section-box" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between">
    <div><strong>${esc(b.nome)}</strong><div class="text-sm text-muted">${b.login_id ? `Login: <b>${esc(b.email)}</b> · ${b.login_ativo ? '<span class="badge verde">Ativo</span>' : '<span class="badge vermelho">Desativado</span>'}` : 'Ainda sem login'}</div></div>
    <div class="v15-plano-acoes">${b.login_id
      ? `<button class="btn-topo" onclick="LOGINS.senha('${b.id}')"><i class="bi bi-key"></i> Nova senha</button>
         <button class="btn-topo" onclick="LOGINS.ativar('${b.id}',${!b.login_ativo})">${b.login_ativo ? '<i class="bi bi-pause-circle"></i> Desativar' : '<i class="bi bi-play-circle"></i> Reativar'}</button>
         <button class="btn-topo" onclick="LOGINS.remover('${b.id}')"><i class="bi bi-trash"></i> Remover</button>`
      : `<button class="btn-topo primario" onclick="LOGINS.criar('${b.id}')"><i class="bi bi-person-plus"></i> Criar login</button>`}</div></div>`).join('')}`;
});
const mensagem = (nome, email, senha) => `Oi, ${primeiro(nome)}! Seu acesso ao painel da ${CONFIG.BARBEARIA_NOME || 'barbearia'}:\n\nLink: ${LINKPAINEL()}\nLogin: ${email}\nSenha: ${senha}\n\nAí você vê sua agenda do dia, seus horários e seus ganhos. Pode trocar a senha em "Trocar senha".`;
function resultado(nome, email, senha){
  const msg = mensagem(nome, email, senha);
  window.__msgLogin = msg;
  janela('Acesso pronto', `<p class="text-sm" style="margin-bottom:8px">Passe estes dados para <b>${esc(nome)}</b>. A senha só aparece agora; depois é só gerar uma nova.</p>
    <pre style="white-space:pre-wrap;background:rgba(255,255,255,.06);padding:10px;border-radius:10px;font-size:.82rem">${esc(msg)}</pre>
    <div class="v15-plano-acoes"><button class="btn-topo primario" onclick="navigator.clipboard.writeText(window.__msgLogin).then(()=>DB.toast('Mensagem copiada','sucesso'))"><i class="bi bi-clipboard"></i> Copiar</button>
    <a class="btn-topo" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}"><i class="bi bi-whatsapp"></i> Enviar no WhatsApp</a></div>`);
  navegar('logins');
}
window.LOGINS = {
  criar(id){
    const b = ACESSOS.find(x => x.id === id); if (!b) return;
    janela('Criar login · ' + esc(b.nome), `<div class="campo"><label for="lgE">Login (e-mail)</label><input id="lgE" type="email" value="${semAcento(primeiro(b.nome))}@thiagoprado.app" autocapitalize="off">
      <small class="text-muted">Pode ser o e-mail dele ou um login inventado neste formato. Não envia nenhum e-mail.</small></div>
      <div class="campo"><label for="lgS">Senha provisória</label><input id="lgS" value="${gerarSenha()}"></div>
      <button class="btn-modal primario" onclick="LOGINS.salvar('${id}',this)"><i class="bi bi-check2"></i> Criar login</button>`);
  },
  async salvar(id, btn){
    const b = ACESSOS.find(x => x.id === id), email = document.getElementById('lgE').value.trim().toLowerCase(), senha = document.getElementById('lgS').value;
    const r = await funcao('barbeiros', { acao: 'criar', profissional_id: id, email, senha }, btn);
    if (r && r.ok) resultado(b.nome, email, senha);
  },
  senha(id){
    const b = ACESSOS.find(x => x.id === id); if (!b) return;
    janela('Nova senha · ' + esc(b.nome), `<p class="text-sm">Login: <b>${esc(b.email)}</b></p><div class="campo"><label for="lgS">Nova senha</label><input id="lgS" value="${gerarSenha()}"></div>
      <button class="btn-modal primario" onclick="LOGINS.trocar('${id}',this)"><i class="bi bi-check2"></i> Trocar senha</button>`);
  },
  async trocar(id, btn){
    const b = ACESSOS.find(x => x.id === id), senha = document.getElementById('lgS').value;
    const r = await funcao('barbeiros', { acao: 'nova_senha', profissional_id: id, senha }, btn);
    if (r && r.ok) resultado(b.nome, b.email, senha);
  },
  async ativar(id, v){ if (await acao('equipe_acesso_ativar', { p_prof: id, p_ativo: v }, null, v ? 'Login reativado' : 'Login desativado')) navegar('logins'); },
  async remover(id){
    const b = ACESSOS.find(x => x.id === id); if (!b || !confirm(`Remover o login de ${b.nome}? Ele não entra mais no painel. A agenda e os ganhos dele continuam.`)) return;
    const r = await funcao('barbeiros', { acao: 'remover', profissional_id: id });
    if (r && r.ok) { DB.toast('Login removido', 'sucesso'); navegar('logins'); }
  },
};
})();
