/* ═══════════════════════════════════════════════
   DuoTech Barber v3 · cliente.js
   Página do cliente: Agendar · Planos Gold · Clube · Conta

   Dois modos:
   - DEMONSTRAÇÃO (CONFIG.MODO_DEMO): tudo fica salvo no próprio
     navegador, para mostrar ao cliente sem banco.
   - REAL: conversa com o Supabase pelas funções do arquivo
     sql/barber-v3-thiago-prado.sql (link_publico, cliente_entrar…)

   Login do cliente igual ao DuoTech Beauty: WhatsApp + senha.
═══════════════════════════════════════════════ */
(function(){
'use strict';

const esc = DB.esc, moeda = DB.moeda;
const $ = s => document.querySelector(s);
const SLUG = CONFIG.BARBEARIA_SLUG;
const FUSO = 'America/Sao_Paulo';
const CHAVE_CONTA = 'barber_conta_' + SLUG;

/* ─────────────────────────────────────────────
   1. CAMADA DE DADOS
───────────────────────────────────────────── */
const API = CONFIG.MODO_DEMO ? criarApiDemo() : criarApiReal();

function criarApiReal(){
  let sb = null;
  async function cliente(){
    if (sb) return sb;
    await new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
      s.onload = ok; s.onerror = () => falha(new Error('Sem internet?'));
      document.head.appendChild(s);
    });
    sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON, { auth: { persistSession: false } });
    return sb;
  }
  async function rpc(nome, args){
    const c = await cliente();
    const { data, error } = await c.rpc(nome, args);
    if (error) throw new Error('Não deu certo agora. Tente de novo em instantes.');
    return data;
  }
  return {
    carregar: () => rpc('link_publico', { p_slug: SLUG }),
    site: () => rpc('site_barbearia', { p_host: location.hostname, p_slug: SLUG }),
    horarios: async (servico, dia, barbeiro) => {
      const r = await rpc('link_horarios', { p_slug: SLUG, p_servico: servico, p_data: dia, p_barbeiro: barbeiro || null });
      return (r || []).map(String);
    },
    proximos: (servico) => rpc('link_proximos', { p_slug: SLUG, p_servico: servico }).catch(() => []),
    cadastrar: (d) => rpc('cliente_cadastrar', { p_slug: SLUG, p_nome: d.nome, p_whatsapp: d.wa, p_senha: d.senha, p_nascimento: d.nasc || null, p_assinante: !!d.assin }),
    entrar: (wa, senha) => rpc('cliente_entrar', { p_slug: SLUG, p_whatsapp: wa, p_senha: senha }),
    senhaPrimeira: (token, nova) => rpc('cliente_senha_primeira', { p_slug: SLUG, p_token: token, p_nova: nova }),
    sair: (token) => rpc('cliente_sair', { p_token: token }).catch(() => {}),
    painel: (token) => rpc('cliente_painel', { p_slug: SLUG, p_token: token }),
    agendar: (token, servico, inicio, barbeiro, extras) => rpc('link_agendar', { p_slug: SLUG, p_token: token, p_servico: servico, p_inicio: inicio, p_barbeiro: barbeiro || null, p_extras: (extras && extras.length) ? extras : null }),
    agendarRapido: (d) => rpc('link_agendar_rapido', { p_slug: SLUG, p_nome: d.nome, p_whatsapp: d.wa, p_servico: d.servico, p_inicio: d.inicio, p_barbeiro: d.barbeiro || null, p_email: d.email || null, p_nasc: d.nasc || null, p_endereco: d.endereco || null, p_extras: (d.extras && d.extras.length) ? d.extras : null }),
    complemento: (token, d) => rpc('cliente_complemento', { p_slug: SLUG, p_token: token, p_email: d.email || null, p_nasc: d.nasc || null, p_endereco: d.endereco || null }),
    resgatar: (token, rec) => rpc('cliente_resgatar', { p_slug: SLUG, p_token: token, p_recompensa: rec }),
    meuClube: (token) => rpc('cliente_meu_clube', { p_slug: SLUG, p_token: token || null }),   // v112
    assinar: (token, plano) => rpc('cliente_assinar_plano', { p_slug: SLUG, p_token: token, p_plano: plano }),
    informarPagamento: (token) => rpc('cliente_informar_pagamento_plano', { p_slug: SLUG, p_token: token }),
    meuPlano: (token) => rpc('cliente_meu_plano', { p_slug: SLUG, p_token: token }),
    pedirTroca: (token, plano) => rpc('cliente_pedir_troca_plano', { p_slug: SLUG, p_token: token, p_plano: plano }),
    periodos: () => rpc('link_planos_periodo', { p_slug: SLUG }).catch(() => ({})),
    voltarPix: async (token) => {
      try {
        const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
          body: JSON.stringify({ acao: 'cliente_voltar_pix', slug: SLUG, token }) });
        return await r.json();
      } catch(e){ return { erro: 'Sem conexão. Tente de novo.' }; }
    },
    pagarAsaas: async (token, forma, cpf) => {
      try {
        const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
          body: JSON.stringify({ acao: 'cliente_pagar', slug: SLUG, token, forma, cpf: cpf || undefined }) });
        return await r.json();
      } catch(e){ return { erro: 'Sem conexão. Tente de novo.' }; }
    },
    cartao: async (token) => {
      try {
        const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
          body: JSON.stringify({ acao: 'cliente_cartao', slug: SLUG, token }) });
        return await r.json();
      } catch(e){ return null; }
    },
    assinarCartao: async (token, plano, periodo, cpf, forma) => {
      try {
        const r = await fetch(CONFIG.SUPABASE_URL + '/functions/v1/asaas', { method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON },
          body: JSON.stringify({ acao: 'cliente_assinar', slug: SLUG, token, plano_id: plano, periodo, cpf, forma: forma || undefined }) });
        return await r.json();
      } catch(e){ return { erro: 'Sem conexão. Tente de novo.' }; }
    },
    linkMensalidade: (token) => rpc('cliente_link_mensalidade', { p_slug: SLUG, p_token: token }).catch(() => null),
    produtos: () => rpc('link_produtos', { p_slug: SLUG }).catch(() => []),
    emergInfo: () => rpc('link_emergencia', { p_slug: SLUG }).catch(() => ({ ativo: false })),
    chamar: (nome, args) => rpc(nome, Object.assign({ p_slug: SLUG }, args || {})),
    emergPedir: (token, d) => rpc('cliente_emergencia_pedir', { p_slug: SLUG, p_token: token, p_servico: d.servico, p_barbeiro: d.barbeiro || null,
      p_data: d.data, p_hora: d.hora, p_obs: d.obs || null }),
    emergMeus: (token) => rpc('cliente_emergencias', { p_slug: SLUG, p_token: token }).catch(() => []),
    emergCancelar: (token, id) => rpc('cliente_emergencia_cancelar', { p_slug: SLUG, p_token: token, p_id: id }),
    desmarcar: (token, id) => rpc('cliente_desmarcar', { p_slug: SLUG, p_token: token, p_id: id }),
  };
}

function criarApiDemo(){
  const ler = (k, v) => { try { return JSON.parse(localStorage.getItem('tp_demo_' + k)) ?? v; } catch(e){ return v; } };
  const gravar = (k, v) => { try { localStorage.setItem('tp_demo_' + k, JSON.stringify(v)); } catch(e){} };
  const fone = w => { let n = String(w || '').replace(/\D/g, ''); if (n.length > 11 && n.startsWith('55')) n = n.slice(2); return n; };
  const agora = () => new Date().toISOString();

  // conta de EXEMPLO para mostrar o clube com pontos (fica claro que é exemplo)
  function garantirExemplo(){
    const cl = ler('clientes', []);
    if (!cl.find(c => c.id === 'exemplo')) {
      cl.push({ id: 'exemplo', nome: 'Cliente Exemplo', wa: '11900000000', senha: '123456' });
      gravar('clientes', cl);
      const pts = ler('pontos', {});
      const d = n => new Date(Date.now() - n * 864e5).toISOString();
      pts.exemplo = [
        { pontos: 150, tipo: 'atendimento', descricao: 'Corte + Barba a vapor', criado_em: d(3) },
        { pontos: 90,  tipo: 'atendimento', descricao: 'Corte', criado_em: d(18) },
        { pontos: 195, tipo: 'atendimento', descricao: 'Manutenção Prótese Capilar', criado_em: d(33) },
        { pontos: 160, tipo: 'atendimento', descricao: 'Luzes', criado_em: d(47) },
        { pontos: 90,  tipo: 'atendimento', descricao: 'Corte', criado_em: d(61) },
        { pontos: 55,  tipo: 'atendimento', descricao: 'Pezinho + Risquinho', criado_em: d(75) },
      ];
      gravar('pontos', pts);
    }
  }
  garantirExemplo();

  const quem = token => ler('clientes', []).find(c => 'demo-' + c.id === token);
  const saldo = id => (ler('pontos', {})[id] || []).reduce((s, m) => s + m.pontos, 0);
  const ocupado = (iso, barb) => {           // horários "já ocupados" de mentira + os marcados na demo
    const k = (iso + (barb || '')).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    if (k % 4 === 0) return true;
    return ler('agend', []).some(a => a.inicio === iso && (!barb || a.barbeiro === barb));
  };

  return {
    async carregar(){
      const P = lerPersonalidade(), fotos = lerFotos();
      return {
        empresa: { nome: P.nome + ' ' + P.tipo, slogan: P.slogan, boas_vindas: P.boas_vindas, tom_voz: P.tom_voz,
          clube_nome: P.clube_nome, especialidade: P.especialidade, cor_principal: P.cor, whatsapp: P.whatsapp,
          instagram: P.instagram, pontos_ativo: true, pontos_por_real: P.pontos_por_real,
          horarios: {"1":[["09:00","20:00"]],"2":[["09:00","20:00"]],"3":[["09:00","20:00"]],"4":[["09:00","20:00"]],"5":[["09:00","20:00"]],"6":[["09:00","18:00"]]},
          dias_abertos_link: 30,
          pix_tipo: P.pix_tipo, pix_chave: P.pix_chave, pix_nome: P.pix_nome || (P.nome + ' ' + P.tipo), pix_cidade: P.pix_cidade },
        servicos: SERVICOS, planos: PLANOS, recompensas: RECOMPENSAS,
        barbeiros: obterBarbeiros().filter(b=>b.ativo !== false && b.aparece_no_link !== false).map(b => ({ ...b, foto_url: b.foto_url || fotos[b.id] || null })),
      };
    },
    async proximos(){ return []; },
    async horarios(servicoId, dia, barbeiro){
      const s = SERVICOS.find(x => x.id === servicoId); if (!s) return [];
      const [a, m, d] = dia.split('-').map(Number);
      const dow = new Date(a, m - 1, d).getDay();
      const turno = ({1:[9,20],2:[9,20],3:[9,20],4:[9,20],5:[9,20],6:[9,18]})[dow];
      if (!turno) return [];
      const lista = [], minimo = Date.now() + 60 * 6e4;
      for (let t = turno[0] * 60; t + s.duracao_min <= turno[1] * 60; t += 30) {
        const dt = new Date(a, m - 1, d, Math.floor(t / 60), t % 60);
        if (dt.getTime() < minimo) continue;
        const iso = dt.toISOString();
        if (!ocupado(iso, barbeiro)) lista.push(iso);
      }
      return lista;
    },
    async complemento(){ return { ok: true }; },
    async agendarRapido(d){                       // sem conta: só nome e WhatsApp
      const wa = fone(d.wa);
      if ((d.nome || '').trim().length < 2) return { erro: 'Digite seu nome.' };
      if (wa.length < 10 || wa.length > 11) return { erro: 'Digite seu WhatsApp com DDD.' };
      const cl = ler('clientes', []); let c = cl.find(x => x.wa === wa);
      if (!c) { c = { id: 'c' + Date.now(), nome: d.nome.trim(), wa, senha: null }; cl.push(c); gravar('clientes', cl); }
      return this.agendar('demo-' + c.id, d.servico, d.inicio, d.barbeiro);
    },
    async cadastrar(d){
      const wa = fone(d.wa);
      if ((d.nome || '').trim().length < 2) return { erro: 'Digite seu nome.' };
      if (wa.length < 10 || wa.length > 11) return { erro: 'WhatsApp inválido. Use DDD + número.' };
      if ((d.senha || '').length < 6) return { erro: 'A senha precisa ter pelo menos 6 caracteres.' };
      const cl = ler('clientes', []);
      if (cl.find(c => c.wa === wa)) return { erro: 'Esse WhatsApp já tem conta. Toque em "Já tenho conta" e entre com sua senha.' };
      const c = { id: 'c' + Date.now(), nome: d.nome.trim(), wa, senha: d.senha, nasc: d.nasc || null };
      cl.push(c); gravar('clientes', cl);
      return { token: 'demo-' + c.id, nome: c.nome };
    },
    async entrar(wa, senha){
      const c = ler('clientes', []).find(x => x.wa === fone(wa));
      if (!c || c.senha !== senha) return { erro: 'WhatsApp ou senha incorretos. Primeira vez? Toque em "Criar conta".' };
      return { token: 'demo-' + c.id, nome: c.nome };
    },
    async senhaPrimeira(){ return { ok: true }; },
    async sair(){},
    async painel(token){
      const c = quem(token); if (!c) return { erro: 'Entre de novo na sua conta.', sair: true };
      const ext = (ler('pontos', {})[c.id] || []).slice().sort((x, y) => y.criado_em.localeCompare(x.criado_em));
      return {
        cliente: { nome: c.nome, whatsapp: c.wa },
        saldo: saldo(c.id), extrato: ext.slice(0, 20),
        resgates: ler('resgates', []).filter(r => r.cliente === c.id).reverse(),
        plano: ler('planos', {})[c.id] || null,
        proximos: ler('agend', []).filter(a => a.cliente === c.id && a.inicio >= agora()).sort((x, y) => x.inicio.localeCompare(y.inicio)),
      };
    },
    async agendar(token, servicoId, inicio, barbeiro){
      const c = quem(token); if (!c) return { erro: 'Entre na sua conta para agendar.', sair: true };
      const s = SERVICOS.find(x => x.id === servicoId);
      const ag = ler('agend', []);
      if (ag.filter(a => a.cliente === c.id && a.inicio >= agora()).length >= 3)
        return { erro: 'Você já tem 3 horários marcados. Fale com a barbearia para marcar mais.' };
      if (ocupado(inicio, barbeiro)) return { erro: 'Esse horário acabou de ser ocupado. Escolha outro.' };
      const equipeAtiva = obterBarbeiros().filter(x=>x.ativo !== false && x.aparece_no_link !== false);
      if (barbeiro && !equipeAtiva.some(x => x.id === barbeiro)) return { erro: 'Esse profissional não está mais disponível. Escolha outro.' };
      const b = equipeAtiva.find(x => x.id === barbeiro) || equipeAtiva[0];
      if(!b) return { erro: 'No momento não há profissionais disponíveis para agendamento.' };
      ag.push({ cliente: c.id, servico: s.nome, inicio, barbeiro: b.id, barbeiro_nome: b.nome, status: 'agendado' });
      gravar('agend', ag);
      return { ok: true, servico: s.nome, inicio, barbeiro: b.nome };
    },
    async resgatar(token, recId){
      const c = quem(token); if (!c) return { erro: 'Entre na sua conta primeiro.', sair: true };
      if (window.MEUCLUBE && MEUCLUBE.ativo()) return MEUCLUBE.demoTrocar(c.id, recId);   // v112
      const r = RECOMPENSAS.find(x => x.id === recId); const sd = saldo(c.id);
      if (sd < r.pontos) return { erro: `Faltam ${r.pontos - sd} pontos para este prêmio.` };
      const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const codigo = Array.from({ length: 6 }, () => letras[Math.floor(Math.random() * 32)]).join('');
      const pts = ler('pontos', {}); (pts[c.id] = pts[c.id] || []).push({ pontos: -r.pontos, tipo: 'resgate', descricao: r.nome, criado_em: agora() });
      gravar('pontos', pts);
      const rs = ler('resgates', []); rs.push({ cliente: c.id, nome: r.nome, pontos: r.pontos, codigo, status: 'pendente', criado_em: agora() });
      gravar('resgates', rs);
      return { ok: true, codigo, saldo: sd - r.pontos };
    },
    async assinar(token, planoId){
      const c = quem(token); if (!c) return { erro: 'Entre na sua conta para escolher um plano.', sair: true };
      const pl = ler('planos', {});
      if (pl[c.id]) return { erro: 'Você já tem um plano ativo ou aguardando pagamento.' };
      const p = PLANOS.find(x => x.id === planoId);
      if (p.vagas_restantes === 0) return { erro: 'As vagas deste plano acabaram.' };
      pl[c.id] = { id: 'a' + Date.now(), nome: p.nome, preco: p.preco, status: 'aguardando_pagamento',
                   cliente_nome: c.nome, proximo_vencimento: null, pagamento_informado_em: null };
      gravar('planos', pl);
      return { ok: true, plano: p.nome, preco: p.preco, assinatura_id: pl[c.id].id };
    },
    async informarPagamento(token){
      const c = quem(token); if (!c) return { erro: 'Entre de novo na sua conta.', sair: true };
      const pl = ler('planos', {}); if (!pl[c.id]) return { erro: 'Você não tem plano para pagar.' };
      pl[c.id].pagamento_informado_em = agora(); gravar('planos', pl);
      return { ok: true };
    },
    /* corte emergência (demonstração: valores de EXEMPLO) */
    async emergInfo(){ return ler('emerg_cfg', { ativo: true, modo: 'fixo', valores: { antes: 20, almoco: 15, depois: 30 }, regras: 'Exemplo de demonstração' }); },
    async emergPedir(token, d){
      const c = quem(token); if (!c) return { erro: 'Entre na sua conta para pedir.', sair: true };
      const cfg = await this.emergInfo(), s = (window.TP && TP.E.dados.servicos.find(x => x.id === d.servico)) || { nome: 'Serviço', preco: 0 };
      const faixa = window.EMERG_FAIXA ? EMERG_FAIXA(d.data, d.hora) : 'depois';
      if (!faixa) return { erro: 'Nesse horário a barbearia está aberta. Marque pelo agendamento normal.' };
      const v = (cfg.valores || {})[faixa]; if (v == null) return { erro: 'Esse horário não está disponível para emergência.' };
      const taxa = cfg.modo === 'pct' ? Math.round(s.preco * v) / 100 : Number(v);
      const lista = ler('emerg', []);
      if (lista.filter(x => x.cliente === c.id && x.status === 'pendente').length >= 2) return { erro: 'Você já tem pedidos aguardando resposta. Espere a barbearia responder.' };
      const nomes = { antes: 'Antes de abrir', almoco: 'Horário de almoço', depois: 'Depois de fechar', fechado: 'Dia fechado' };
      const p = { id: 'e' + Date.now(), cliente: c.id, servico: s.nome, data: d.data, hora: d.hora, faixa: nomes[faixa], taxa, total: s.preco + taxa, status: 'pendente', criado_em: agora() };
      lista.unshift(p); gravar('emerg', lista);
      return { ok: true, id: p.id, faixa, faixa_nome: nomes[faixa], preco: s.preco, taxa, total: p.total, servico: s.nome };
    },
    async chamar(){ return null; },
    async emergMeus(token){ const c = quem(token); return c ? ler('emerg', []).filter(x => x.cliente === c.id).slice(0, 10) : []; },
    async desmarcar(token, id){ const l = ler('agend', []), a = l.find(x => x.id === id);
      if (!a) return { erro: 'Horário não encontrado.' }; l.splice(l.indexOf(a), 1); gravar('agend', l); return { ok: true }; },
    async emergCancelar(token, id){ const l = ler('emerg', []), p = l.find(x => x.id === id);
      if (!p || p.status !== 'pendente') return { erro: 'Esse pedido já foi respondido.' }; p.status = 'cancelado'; gravar('emerg', l); return { ok: true }; },
    async produtos(){
      try { return (JSON.parse(localStorage.getItem('tp_demo_estoque') || '[]') || []).filter(p => Number(p.venda) > 0)
        .map(p => ({ nome: p.nome, categoria: p.categoria, preco: Number(p.venda), foto_url: p.foto || null, disponivel: Number(p.qtd) > 0 })); }
      catch(e){ return []; }
    },
  };
}

/* ─────────────────────────────────────────────
   2. ESTADO
───────────────────────────────────────────── */
const E = {
  dados: null, P: null, F: FALAS.descontraido,
  aba: 'agendar',
  conta: lerConta(), painel: null,
  barbeiro: null, servico: null, cat: 'todos', dia: null, hora: null, horas: null, prox: {}, alt: null,
  depoisDoLogin: null,
};
function lerConta(){ try { return JSON.parse(localStorage.getItem(CHAVE_CONTA)); } catch(e){ return null; } }
function salvarConta(c){ try { c ? localStorage.setItem(CHAVE_CONTA, JSON.stringify(c)) : localStorage.removeItem(CHAVE_CONTA); } catch(e){} E.conta = c; }

/* ─────────────────────────────────────────────
   3. AJUDANTES
───────────────────────────────────────────── */
function toast(msg){
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}
const primeiroNome = n => String(n || '').trim().split(/\s+/)[0] || '';
const iniciais = n => esc(String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase());
const hojeLocal = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const isoDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const dataLonga = iso => new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: 'long' });
const dataCurta = iso => new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: '2-digit' });
const precoTxt = s => (s.preco_a_partir ? 'a partir de ' : '') + moeda(s.preco);
const mascaraWa = v => { const n = v.replace(/\D/g, '').slice(0, 11); if (n.length <= 2) return n; if (n.length <= 7) return `(${n.slice(0,2)}) ${n.slice(2)}`; return `(${n.slice(0,2)}) ${n.slice(2, n.length - 4)}-${n.slice(-4)}`; };

/* ─────────────────────────────────────────────
   4. TOPO COM A PERSONALIDADE DA BARBEARIA
───────────────────────────────────────────── */
function htmlTopo(){
  const P = E.P;
  const ig = P.instagram ? String(P.instagram).replace(/^@/, '') : '';
  return `
  ${CONFIG.MODO_DEMO ? '<div class="faixa-demo">DEMONSTRAÇÃO · nada aqui é enviado para a barbearia</div>' : ''}
  <header class="capa">
    <div class="coroa ${P.logo ? 'tem-logo' : ''}">${P.logo ? `<img class="logo-capa" src="${esc(P.logo)}" alt="Logo ${esc(P.nome)}" onerror="this.replaceWith(document.createRange().createContextualFragment(COROA_SVG(68,'${esc(P.cor)}')))">` : COROA_SVG(68, P.cor)}</div>
    <h1 class="${P.logo ? 'so-leitor' : ''}">${esc(P.nome)}</h1>
    <div class="tipo ${P.logo ? 'so-leitor' : ''}">${esc(P.tipo)}</div>
    ${P.slogan ? `<p class="slogan">“${esc(P.slogan)}”</p>` : ''}
    ${P.especialidade ? `<div class="selo"><i class="bi bi-gem"></i>${esc(P.especialidade)}</div>` : ''}
    <div class="atalhos">
      <a class="atalho" href="${DB.linkWa('Oi! Vim pelo app da barbearia.', P.whatsapp)}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="bi bi-whatsapp"></i></a>
      ${ig ? `<a class="atalho" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener" aria-label="Instagram"><i class="bi bi-instagram"></i></a>` : ''}
      ${P.endereco ? `<a class="atalho" href="https://maps.google.com/?q=${encodeURIComponent(P.endereco)}" target="_blank" rel="noopener" aria-label="Como chegar"><i class="bi bi-geo-alt"></i></a>` : ''}
      ${window.TPX ? window.TPX.botaoTema() : ''}
    </div>
  </header>
  <div class="saudacao">
    <div class="txt">
      <div class="ola">${E.conta ? esc(E.F.ola(primeiroNome(E.conta.nome))) : esc(E.F.olaAnon)}</div>
      <div class="sub">${esc(String(P.boas_vindas || '').replace(E.F.olaAnon, '').trim())}</div>
    </div>
    ${E.conta && E.painel ? `<button class="pts" data-ir="clube"><i class="bi bi-star-fill"></i>${E.painel.saldo} pts</button>` : ''}
  </div>
  ${E.painel && precisaPagar(E.painel.plano) ? `<button class="faixa-pagar" data-acao="pagar-plano">
     <i class="bi bi-qr-code"></i><span><b>${esc(E.painel.plano.nome)}</b>${esc(situacaoPlano(E.painel.plano))}</span><i class="bi bi-chevron-right"></i></button>` : ''}
  ${window.PACC ? window.PACC.htmlTopo() : ''}`;
}

/* ─────────────────────────────────────────────
   5. ABA AGENDAR
───────────────────────────────────────────── */
function htmlAgendar(){
  const D = E.dados, F = E.F;
  const cats = ['todos', ...new Set(D.servicos.map(s => s.categoria))];
  const lista = D.servicos.filter(s => E.cat === 'todos' || s.categoria === E.cat);
  const temBarbeiros = D.barbeiros.length > 0;
  let n = 0; const num = () => String(++n).padStart(2, '0');

  return `
  ${window.TPX && window.TPX.htmlPalavra ? window.TPX.htmlPalavra() : ''}
  ${temBarbeiros ? `
  <section class="secao">
    <div class="passo"><span class="num">${num()}</span><h2>${esc(F.passo1)}</h2><span class="linha"></span></div>
    <div class="barbeiros" id="listaBarb">${htmlBarbeiros()}</div>
  </section>` : ''}
  ${window.TPX ? window.TPX.htmlMais() : ''}

  <section class="secao">
    <div class="passo"><span class="num">${num()}</span><h2>${esc(F.passo2)}</h2><span class="linha"></span></div>
    <div class="chips">
      ${cats.map(c => `<button class="chip ${E.cat === c ? 'sel' : ''}" data-cat="${esc(c)}">${c === 'todos' ? 'Todos' : esc(CATEGORIAS[c] || c)}</button>`).join('')}
    </div>
    <div class="servicos">
      ${lista.map(s => `
      <button class="servico ${E.servico === s.id ? 'sel' : ''}" data-serv="${esc(s.id)}">
        <span class="marca"><i class="bi bi-check-lg"></i></span>
        <span class="info">
          <span class="n">${esc(s.nome)}${s.destaque ? '<span class="tag-alta">Em alta</span>' : ''}</span>
          <span class="d">${s.duracao_min} min${s.descricao ? ' · ' + esc(s.descricao) : ''}</span>
        </span>
        <span class="p">${s.preco_a_partir ? '<small>a partir de</small>' : ''}${moeda(s.preco)}</span>
      </button>`).join('')}
    </div>
  </section>

  ${E.servico ? htmlExtras() : ''}
  ${E.servico ? `
  <section class="secao" id="secDia">
    <div class="passo"><span class="num">${num()}</span><h2>${esc(F.passo3)}</h2><span class="linha"></span></div>
    <div class="dias">${htmlDias()}</div>
    <div id="horas">${htmlHoras()}</div>
    ${window.EMERG ? window.EMERG.htmlCard() : ''}
  </section>` : ''}
  ${window.PACC ? window.PACC.htmlAgendarFim() : ''}
  <div style="height:${E.servico ? 110 : 20}px"></div>
  ${E.servico ? htmlBarra() : ''}`;
}


/* ── estratégia de encher as agendas: próximo horário de cada barbeiro e sugestões quando um está lotado ── */
const quandoTxt = iso => {
  if (!iso) return 'sem horário nos próximos dias';
  const d = new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO }), h = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  const am = new Date(Date.now() - 3 * 36e5 + 864e5).toISOString().slice(0, 10);
  const dia = d === h ? 'hoje' : d === am ? 'amanhã' : new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
  return `${dia} às ${hora(iso)}`;
};
const diaDe = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: FUSO });
function barbeirosOrdenados(){
  const l = E.dados.barbeiros.slice(), p = E.prox || {};
  if (!Object.keys(p).length) return l;
  return l.sort((a, b) => (p[a.id] || '9999') < (p[b.id] || '9999') ? -1 : (p[a.id] || '9999') > (p[b.id] || '9999') ? 1 : 0);
}
/* v106: sem a opção "Sem preferência". O cliente escolhe o barbeiro antes de ver os horários.
   Se a barbearia só tem um barbeiro, ele já vem marcado. */
function acertarBarbeiro(){
  const l = (E.dados && E.dados.barbeiros) || [];
  if (E.barbeiro && !l.some(b => b.id === E.barbeiro)) E.barbeiro = null;
  if (!E.barbeiro && l.length === 1) E.barbeiro = l[0].id;
}
const faltaBarbeiro = () => { acertarBarbeiro(); return !!(E.dados && E.dados.barbeiros.length) && !E.barbeiro; };
function htmlBarbeiros(){
  acertarBarbeiro();
  return barbeirosOrdenados().map(b => `
    <button class="barbeiro ${E.barbeiro === b.id ? 'sel' : ''}" data-barb="${esc(b.id)}">
      <div class="foto">${b.foto_url ? `<img src="${esc(b.foto_url)}" alt="Foto de ${esc(b.nome)}">` : iniciais(b.nome)}</div>
      <div class="nome">${esc(b.nome)}</div>
      ${b.especialidade ? `<div class="esp">${esc(b.especialidade)}</div>` : ''}
      ${E.prox && b.id in E.prox ? `<div class="prox ${E.prox[b.id] && diaDe(E.prox[b.id]) === diaDe(new Date().toISOString()) ? 'hoje' : ''}"><i class="bi bi-clock"></i> ${esc(quandoTxt(E.prox[b.id]))}</div>` : ''}
    </button>`).join('');
}
async function carregarProximos(){
  const sv = E.servico || (E.dados.servicos[0] || {}).id; if (!sv || !E.dados.barbeiros.length) return;
  const r = await API.proximos(sv).catch(() => []);
  const m = {}; (r || []).forEach(x => { m[x.id] = x.proximo; });
  E.prox = m;
  const el = $('#listaBarb'); if (el) el.innerHTML = htmlBarbeiros();
}
async function carregarAlternativas(){
  E.alt = null;
  if (!E.barbeiro || !E.dia || !E.servico || (E.horas || []).length >= 4) return;
  const pedido = E.dia + E.servico + E.barbeiro;
  const outros = E.dados.barbeiros.filter(b => b.id !== E.barbeiro);
  const res = await Promise.all(outros.map(b => API.horarios(E.servico, E.dia, b.id).then(h => ({ b, horas: h })).catch(() => ({ b, horas: [] }))));
  if (pedido !== E.dia + E.servico + E.barbeiro) return;
  E.alt = res.filter(x => x.horas.length);
  atualizarHoras();
}
function htmlAlternativas(){
  if (!E.barbeiro || E.horas === null) return '';
  const eu = E.dados.barbeiros.find(b => b.id === E.barbeiro); if (!eu) return '';
  const nome = eu.nome.split(' ')[0], vazio = !(E.horas || []).length;
  let h = '';
  if (vazio && E.prox && E.prox[E.barbeiro] && diaDe(E.prox[E.barbeiro]) !== E.dia)
    h += `<button class="alt-prox" data-diaprox="${esc(E.prox[E.barbeiro])}"><i class="bi bi-calendar-check"></i> Próxima vaga de ${esc(nome)}: <b>${esc(quandoTxt(E.prox[E.barbeiro]))}</b> · ver</button>`;
  if (E.alt && E.alt.length)
    h += `<div class="alt"><div class="alt-tit">${vazio ? `${esc(nome)} está sem vaga neste dia.` : 'Mais opções neste dia'} <b>Com horário livre:</b></div>`
      + E.alt.map(x => `<div class="alt-b"><span>${esc(x.b.nome.split(' ')[0])}</span><div class="alt-h">${x.horas.slice(0, 8).map(iso => `<button class="hora" data-altb="${esc(x.b.id)}" data-alth="${esc(iso)}">${hora(iso)}</button>`).join('')}</div></div>`).join('') + '</div>';
  return h;
}

function htmlDias(){
  const hor = E.dados.empresa.horarios || {};
  const total = Math.min(Number(E.dados.empresa.dias_abertos_link) || 30, 21);
  const h = hojeLocal(), out = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i);
    const iso = isoDia(d), aberto = (hor[String(d.getDay())] || []).length > 0;
    const sem = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    out.push(`<button class="dia ${E.dia === iso ? 'sel' : ''} ${aberto ? '' : 'fechado'}" data-dia="${iso}" ${aberto ? '' : 'disabled'}>
      <div class="sem">${esc(sem)}</div><div class="num">${d.getDate()}</div></button>`);
  }
  return out.join('');
}
function htmlHoras(){
  if (faltaBarbeiro()) return '<div class="vazio">Escolha o barbeiro lá em cima para ver os horários.</div>';
  if (!E.dia) return '<div class="vazio">Escolha um dia acima.</div>';
  if (E.horas === null) return '<div class="vazio">Procurando horários livres…</div>';
  const extra = window.PACC ? window.PACC.depoisHoras() : '';
  const alt = htmlAlternativas();
  if (!E.horas.length) return `<div class="vazio">${esc(E.F.semHorario)}</div>${alt}${extra}`;
  return `<div class="horas">${E.horas.map(iso => `<button class="hora ${E.hora === iso ? 'sel' : ''}" data-hora="${esc(iso)}">${hora(iso)}${window.PACC ? window.PACC.tagHora(iso) : ''}</button>`).join('')}</div>${alt}${extra}`;
}
/* v105: o cliente pode somar outros serviços no mesmo horário */
function htmlExtras(){
  const outros = (E.dados.servicos || []).filter(x => x.id !== E.servico);
  if (!outros.length) return '';
  E.extras = (E.extras || []).filter(id => outros.some(x => x.id === id));
  return `<section class="secao" id="secExtras">
    <div class="passo"><span class="num">+</span><h2>Quer adicionar mais algum serviço?</h2><span class="linha"></span></div>
    <p class="ext-dica">Opcional. É feito no mesmo horário.</p>
    <div class="chips ext-chips">${outros.map(x => `<button class="chip ${E.extras.includes(x.id) ? 'sel' : ''}" data-ext="${esc(x.id)}" aria-pressed="${E.extras.includes(x.id)}">${E.extras.includes(x.id) ? '<i class="bi bi-check-lg"></i> ' : '+ '}${esc(x.nome)} · ${moeda(x.preco)}</button>`).join('')}</div>
  </section>`;
}
const extrasSel = () => (E.dados.servicos || []).filter(x => (E.extras || []).includes(x.id));
function htmlBarra(){
  const s = E.dados.servicos.find(x => x.id === E.servico);
  const b = E.dados.barbeiros.find(x => x.id === E.barbeiro);
  const quando = E.hora ? `${new Date(E.hora).toLocaleDateString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit' })} · ${hora(E.hora)}` : 'escolha dia e horário';
  return `<div class="barra"><div class="barra-in">
    <div class="resumo"><b>${esc([s.nome, ...extrasSel().map(x => x.nome)].join(' + '))} · ${extrasSel().length ? (s.preco_a_partir ? 'a partir de ' : '') + moeda(Number(s.preco) + extrasSel().reduce((t, x) => t + Number(x.preco || 0), 0)) : (window.PACC ? window.PACC.precoBarra(s, E.hora, precoTxt(s)) : precoTxt(s))}</b>${esc(quando)}${b ? ' · ' + esc(b.nome.split(' ')[0]) : ''}</div>
    <button class="btn btn-preto" data-acao="confirmar" ${E.hora ? '' : 'disabled'}>${esc(E.F.cta)}</button>
  </div></div>`;
}

async function carregarHoras(){
  E.horas = null; E.hora = null; E.alt = null; atualizarHoras();
  if (faltaBarbeiro()) return;
  const pedido = E.dia + E.servico + E.barbeiro;
  try {
    const h = await API.horarios(E.servico, E.dia, E.barbeiro);
    if (pedido === E.dia + E.servico + E.barbeiro) { E.horas = h; atualizarHoras(); carregarAlternativas(); }
  } catch(e){ E.horas = []; atualizarHoras(); toast(e.message); }
}
function atualizarHoras(){
  const el = $('#horas'); if (el) el.innerHTML = htmlHoras();
  const barra = document.querySelector('.barra'); if (barra) barra.outerHTML = htmlBarra();
}

async function confirmarAgendamento(){
  if (faltaBarbeiro()) { toast('Escolha o barbeiro antes de confirmar.'); const l = $('#listaBarb'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (!E.conta) { abrirDadosRapidos(); return; }               // sem conta: só nome e WhatsApp
  const r = await API.agendar(E.conta.token, E.servico, E.hora, E.barbeiro, E.extras).catch(e => ({ erro: e.message }));
  if (r && r.sair) { salvarConta(null); abrirDadosRapidos(); return; }
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo.'); carregarHoras(); return; }
  await mostrarAgendado(r, E.conta.nome);
}

/* agendar sem conta: a barbearia só precisa do nome e do WhatsApp */
const lerDados = () => { try { return JSON.parse(localStorage.getItem('barber_dados') || '{}'); } catch(e){ return {}; } };
function abrirDadosRapidos(){
  const d = lerDados();
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Seus dados</h3>
    <p style="margin-bottom:14px;color:var(--texto2)">É só para a barbearia saber quem vem. Não precisa criar conta.</p>
    <form id="formRapido" novalidate>
      <div class="erro" id="erroRapido"></div>
      <div class="campo"><label for="rNome">Seu nome</label><input id="rNome" autocomplete="name" maxlength="80" value="${esc(d.nome || '')}"></div>
      <div class="campo"><label for="rWa">Seu WhatsApp</label><input id="rWa" type="tel" inputmode="numeric" autocomplete="tel" placeholder="(16) 99999-9999" value="${esc(d.wa ? mascaraWa(d.wa) : '')}"></div>
      <details style="margin:4px 0 12px"><summary style="cursor:pointer;font-weight:700;font-size:.85rem">Mais dados (opcional)</summary>
        <div style="margin-top:10px">
          <div class="campo"><label for="rNasc">Aniversário</label><input id="rNasc" type="date" value="${esc(d.nasc || '')}"></div>
          <div class="campo"><label for="rEmail">E-mail</label><input id="rEmail" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(d.email || '')}"></div>
          ${htmlEnd('r', d.endereco)}</div></details>
      <button class="btn btn-preto btn-largo" type="submit"><i class="bi bi-check-lg"></i> Confirmar horário</button>
      <p class="aviso" style="margin-top:8px">Ao confirmar, você concorda com os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de privacidade</a>. Usamos seu nome e WhatsApp só para o atendimento.</p>
    </form>
    ${E.dados.empresa.pontos_ativo ? `<p class="aviso">Quer juntar pontos no ${esc(E.P.clube_nome)}? <a class="link-btn" href="#" data-acao="login">Crie sua conta</a></p>` : ''}`);
}
async function enviarRapido(form){
  const erro = form.querySelector('#erroRapido'), btn = form.querySelector('button[type=submit]');
  const nome = form.querySelector('#rNome').value.trim(), wa = form.querySelector('#rWa').value;
  erro.classList.remove('on');
  if (faltaBarbeiro()) { erro.textContent = 'Escolha o barbeiro antes de confirmar.'; erro.classList.add('on'); return; }
  if (nome.length < 2) { erro.textContent = 'Digite seu nome.'; erro.classList.add('on'); return; }
  if (String(wa).replace(/\D/g, '').length < 10) { erro.textContent = 'Digite seu WhatsApp com DDD.'; erro.classList.add('on'); return; }
  const emailR = form.querySelector('#rEmail').value.trim().toLowerCase(), nascR = form.querySelector('#rNasc').value, endR = lerEnd(form, 'r');
  if (!emailValido(emailR)) { erro.textContent = 'Esse e-mail parece estar errado.'; erro.classList.add('on'); return; }
  btn.disabled = true;
  const r = await API.agendarRapido({ nome, wa, servico: E.servico, inicio: E.hora, barbeiro: E.barbeiro, extras: E.extras, email: emailR, nasc: nascR, endereco: endR }).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (!r || r.erro) { erro.textContent = r ? r.erro : 'Não deu certo.'; erro.classList.add('on'); if (r && /ocupado/i.test(r.erro)) carregarHoras(); return; }
  try { localStorage.setItem('barber_dados', JSON.stringify({ nome, wa: String(wa).replace(/\D/g, ''), email: emailR, nasc: nascR, endereco: endR })); } catch(e){}
  await mostrarAgendado(r, nome);
}
async function mostrarAgendado(r, nome){
  const s = E.dados.servicos.find(x => x.id === E.servico);
  const msg = `Oi! Acabei de agendar pelo app: ${r.servico}${r.barbeiro ? ' com ' + r.barbeiro : ''}, ${dataLonga(r.inicio)} às ${hora(r.inicio)}. Nome: ${nome}`;
  abrirFolha(`
    <div class="sucesso">
      <div class="grande"><i class="bi bi-check-circle-fill"></i></div>
      <h3>${esc(E.F.confirmado)}</h3>
      <p><b>${esc(r.servico)}</b>${r.barbeiro ? ' com ' + esc(r.barbeiro) : ''}<br>${esc(dataLonga(r.inicio))} às ${hora(r.inicio)}</p>
      ${s && s.preco_a_partir ? '<p class="aviso">O valor final é combinado na cadeira.</p>' : ''}
      ${E.dados.empresa.pontos_ativo ? `<p class="aviso"><i class="bi bi-star-fill" style="color:var(--ouro)"></i> Esse atendimento vale pontos no ${esc(E.P.clube_nome)}.</p>` : ''}
      ${E.P.whatsapp ? `<p class="aviso" style="margin-top:14px">Seu horário já está reservado. Toque abaixo para mandar a confirmação no WhatsApp da barbearia.</p>
      <a class="btn btn-wa btn-largo" style="margin-top:8px" target="_blank" rel="noopener" href="${DB.linkWa(msg, E.P.whatsapp)}">
         <i class="bi bi-whatsapp"></i> Confirmar no WhatsApp</a>` : ''}
      <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Fechar</button>
    </div>`);
  E.servico = null; E.dia = null; E.hora = null; E.horas = null;
  await atualizarPainel(); desenhar();
  if (window.PACC && r && r.id) window.PACC.posAgendar(r);
}

/* ─────────────────────────────────────────────
   6. ABA PLANOS GOLD
───────────────────────────────────────────── */
const PER_NOME = { 1: 'Mensal', 2: 'Bimestral', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };
/* períodos que o plano aceita no cartão: [{n, total, mes, economia}] */
function periodosPlano(p){
  const pr = p.precos || { 1: p.preco }, base = Number(p.preco);
  return [1, 2, 3, 6, 12].filter(n => pr[n] != null && pr[n] !== '').map(n => {
    const total = Number(n === 1 ? base : pr[n]), mes = total / n;
    return { n, total, mes, economia: n > 1 && base > 0 ? Math.round((1 - mes / base) * 100) : 0 };
  });
}
/* ── v36: cartões em destaque, feitos para converter ─────────────
   Só mostra o que é verdade: preço avulso vem dos serviços do sistema, vagas vêm do contador real. */
const _n = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function refAvulso(p){
  const S = E.dados.servicos || [], n = _n(p.nome);
  const corte = S.find(x => /^corte$/.test(_n(x.nome).trim())), barba = S.find(x => /^barba/.test(_n(x.nome))), inf = S.find(x => /infantil/.test(_n(x.nome)));
  if (/infantil/.test(n)) return inf ? { preco: Number(inf.preco), rotulo: 'Corte infantil' } : null;
  if (/corte e barba/.test(n)) return corte && barba ? { preco: Number(corte.preco) + Number(barba.preco), rotulo: 'Corte + barba' } : null;
  if (/corte/.test(n)) return corte ? { preco: Number(corte.preco), rotulo: 'Corte' } : null;
  return null;
}
function calcPlano(p, ref){
  const v = (E.vz && E.vz[p.id]) || 3, avulso = v * ref.preco, plano = Number(p.preco), dif = avulso - plano;
  return `<div class="pl-calc" data-pc="${esc(p.id)}"><b>Quantas vezes você vem por mês?</b>
    <div class="calc-op pl-op">${[2, 3, 4, 5].map(n => `<button class="${n === v ? 'sel' : ''}" data-acao="pl-vezes" data-id="${esc(p.id)}" data-n="${n}">${n}×</button>`).join('')}</div>
    <div class="calc-l"><span>${esc(ref.rotulo)} avulso · ${v}× ${moeda(ref.preco)}</span><span class="riscado">${moeda(avulso)}</span></div>
    <div class="calc-l"><span>Com o plano</span><b>${moeda(plano)}</b></div>
    ${dif > 0 ? `<div class="calc-r ok">Você economiza <b>${moeda(dif)}</b> por mês (${Math.round(dif / avulso * 100)}%). Sai a ${moeda(plano / v)} por visita.</div>`
              : `<div class="calc-r">Com ${v} visitas o avulso ainda compensa. Venha mais vezes e o plano vira economia.</div>`}</div>`;
}
const FITAS = [['bi-fire', 'Mais vendido'], ['bi-scissors', 'Corte e barba'], ['bi-emoji-smile', 'Para os pequenos']];
function cardDestaque(p, i){
  const ref = refAvulso(p), esg = p.vagas_restantes === 0, preco = Number(p.preco);
  const quebra = ref && ref.preco > 0 ? Math.ceil(preco / ref.preco) : 0;
  const per = E.cartao ? periodosPlano(p).filter(x => x.n > 1 && x.economia > 0).sort((a, b) => b.economia - a.economia)[0] : null;
  const ocup = typeof p.vagas_total === 'number' && p.vagas_restantes != null ? p.vagas_total - p.vagas_restantes : null;
  const f = FITAS[i] || FITAS[0];
  const wa = DB.linkWa(`Oi! Quero entrar na fila do ${p.nome}. Pode me avisar quando abrir vaga?`, E.P.whatsapp);
  return `<article class="plano top plano-d">
    <div class="fita"><i class="bi ${f[0]}"></i>${f[1]}</div>
    <i class="bi bi-gem gold"></i>
    <h3>${esc(p.nome)}</h3>
    <div class="preco">${moeda(preco)}<small> / mês</small></div>
    ${quebra > 1 ? `<div class="quebra"><i class="bi bi-lightning-charge-fill"></i><span>${quebra} ${ref.rotulo.toLowerCase()} avulsos já custam <b>${moeda(quebra * ref.preco)}</b>. No plano você paga <b>${moeda(preco)}</b> e vem quantas vezes quiser.</span></div>` : ''}
    ${(p.vantagens || []).length ? `<ul class="vant-fixa">${p.vantagens.map(v => `<li><i class="bi bi-check-circle-fill"></i>${esc(v)}</li>`).join('')}</ul>` : ''}
    ${ref ? calcPlano(p, ref) : ''}
    ${per ? `<div class="per-dica"><i class="bi bi-piggy-bank"></i>No cartão, o plano ${PER_NOME[per.n].toLowerCase()} sai a <b>${moeda(per.mes)}/mês</b> (${per.economia}% a menos).</div>` : ''}
    ${p.vagas_restantes != null ? `<div class="vagas ${esg ? '' : p.vagas_restantes <= 10 ? 'urgente' : 'calma'}"><i class="bi bi-${esg ? 'x-circle' : 'people'}"></i>${esg ? 'Vagas esgotadas no momento' : p.vagas_restantes <= 10 ? `Só ${p.vagas_restantes === 1 ? 'resta 1 vaga' : `restam ${p.vagas_restantes} vagas`}` : `${p.vagas_restantes} vagas disponíveis`}${ocup && ocup > 0 && !esg ? ` · ${ocup} clientes já assinam` : ''}</div>` : ''}
    ${esg ? `<a class="btn btn-ouro btn-largo" target="_blank" rel="noopener" href="${wa}"><i class="bi bi-whatsapp"></i> Entrar na fila de espera</a>`
          : `<button class="btn btn-ouro btn-largo" data-plano="${esc(p.id)}">${esc(E.F.planoCta)}</button>`}
    <button class="pi-btn" data-pi="${esc(p.id)}"><i class="bi bi-info-circle"></i> Como funciona este plano</button>
    <div class="seguro"><i class="bi bi-shield-check"></i>${E.cartao ? 'Pague com Pix ou cartão, em ambiente seguro' : 'Pague com Pix'}</div>
  </article>`;
}
function heroPlanos(){
  return `<section class="pl-hero"><span class="kick">${EH_THIAGO ? 'Cliente fiel aqui vira realeza' : 'Clube de assinantes'}</span>
    <h2>Corte à vontade.<br>Pague menos.</h2>
    <p>Os planos que nossos clientes mais escolhem. Um valor fixo por mês, sem susto no bolso.</p>
    <ol class="pl-passos"><li><b>1</b>Escolha o plano</li><li><b>2</b>Pague no ${E.cartao ? 'Pix ou cartão' : 'Pix'}</li><li><b>3</b>Agende quando quiser</li></ol></section>`;
}

function htmlPlanos(){
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const DEST = ['corte ilimitado gold', 'corte e barba ilimitado gold', 'corte infantil gold'];   // planos em destaque (v33)
  const ordem = p => DEST.findIndex(d => norm(p.nome).includes(d));
  const destaque = E.dados.planos.filter(p => ordem(p) >= 0).sort((x, y) => ordem(x) - ordem(y));
  const outros = E.dados.planos.filter(p => ordem(p) < 0);
  const card = (p, dest) => {
    const esgotado = p.vagas_restantes === 0;
    return `
    <article class="plano ${p.mais_vendido || dest ? 'top' : ''}">
      ${dest ? '<div class="fita"><i class="bi bi-star-fill"></i>Destaque</div>' : p.mais_vendido ? '<div class="fita"><i class="bi bi-fire"></i>Mais vendido</div>' : ''}
      <i class="bi bi-gem gold"></i>
      <h3>${esc(p.nome)}</h3>
      ${window.LOJA ? window.LOJA.freq(p.id) : ''}
      <div class="vig">Tempo de vigência: <b>${esc(p.vigencia || 'Indeterminado')}</b></div>
      <div class="preco">${moeda(p.preco)}</div>
      <div class="mes">Por mês</div>
      ${E.cartao && periodosPlano(p).length > 1 ? `<div class="vig" style="margin-top:4px"><i class="bi bi-credit-card"></i> No cartão também em ${periodosPlano(p).filter(x => x.n > 1).map(x => x.n).join(', ')} meses, com desconto</div>` : ''}
      ${p.vagas_restantes != null ? `<div class="vagas"><i class="bi bi-exclamation-circle"></i>${esgotado ? 'Vagas esgotadas' : `Resta${p.vagas_restantes > 1 ? 'm' : ''} ${p.vagas_restantes} vaga${p.vagas_restantes > 1 ? 's' : ''} para esse plano.`}</div>` : ''}
      <div class="links">
        ${(p.vantagens || []).length ? `<button class="lk" data-vant="${esc(p.id)}">Confira as vantagens <i class="bi bi-arrow-right"></i></button>
        <ul class="vant" id="vant-${esc(p.id)}">${p.vantagens.map(v => `<li><i class="bi bi-check2-circle"></i>${esc(v)}</li>`).join('')}</ul>` : ''}
        ${p.termos_url ? `<a class="lk" href="${esc(p.termos_url)}" target="_blank" rel="noopener">Termos de uso <i class="bi bi-file-earmark-pdf"></i></a>`
                       : `<span class="lk" style="color:var(--fraco);font-weight:500;font-size:.8rem">Termos de uso: peça na barbearia</span>`}
      </div>
      <button class="btn ${p.mais_vendido || dest ? 'btn-ouro' : 'btn-preto'} btn-largo" data-plano="${esc(p.id)}" ${esgotado ? 'disabled' : ''}>${esc(E.F.planoCta)}</button>
    </article>`;
  };
  return `
  ${destaque.length ? heroPlanos() : `<h2 class="titulo-aba">${EH_THIAGO ? 'Planos Gold' : 'Planos'}</h2>
  <p class="sub-aba">Pague por mês e venha quantas vezes o plano permitir.</p>`}
  ${destaque.length ? '' : (window.TPX ? window.TPX.htmlCalc() : '')}
  ${E.painel && E.painel.plano ? `<div class="lista" style="border:2px solid var(--ouro)"><h4>Seu plano</h4>${htmlMeuPlano(E.painel.plano)}</div>` : ''}
  <div class="planos">${destaque.map((p, i) => cardDestaque(p, i)).join('')}</div>
  ${outros.length ? `${destaque.length ? '<h3 class="titulo-aba" style="font-size:1rem;margin:18px 0 8px">Outros planos</h3>' : ''}<div class="planos">${outros.map(p => card(p, false)).join('')}</div>` : ''}
  ${window.LOJA ? window.LOJA.htmlPlanosFim() : ''}`;
}

async function assinarPlano(id){
  if (!E.conta) { E.depoisDoLogin = () => assinarPlano(id); abrirLogin(E.F.pedirLogin); return; }
  const p = E.dados.planos.find(x => x.id === id), per = E.cartao ? periodosPlano(p) : [], pix = temPix() || !E.cartao;
  const opc = per.map((x, i) => `<label class="opc-pag"><input type="radio" name="pgPer" value="c${x.n}" ${i === 0 ? 'checked' : ''}>
      <span><b>${x.n === 1 ? 'Cartão de crédito · mensal' : 'Cartão · ' + PER_NOME[x.n].toLowerCase()}</b>
      <small>${x.n === 1 ? 'cobrado todo mês no cartão, sozinho' : `${moeda(x.total)} a cada ${x.n} meses · ${moeda(x.mes)}/mês`}</small></span>
      <em>${x.n === 1 ? moeda(x.total) + '/mês' : (x.economia > 0 ? `economize ${x.economia}%` : moeda(x.total))}</em></label>`).join('')
    + (per.length ? `<label class="opc-pag"><input type="radio" name="pgPer" value="asaas">
      <span><b>Pix ou cartão · você escolhe na hora</b><small>na página segura do Asaas, com Pix ou cartão; é mensal</small></span><em>${moeda(p.preco)}/mês</em></label>` : '')
    + (pix ? `<label class="opc-pag"><input type="radio" name="pgPer" value="pix" ${per.length ? '' : 'checked'}>
      <span><b>Pix · mensal</b><small>você paga todo mês pelo Pix e a barbearia confirma</small></span><em>${moeda(p.preco)}/mês</em></label>` : '');
  abrirFolha(`
    <button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${esc(p.nome)}</h3>
    <p><b style="font-size:1.4rem;color:var(--texto)">${moeda(p.preco)}</b> por mês · vigência ${esc((p.vigencia || 'indeterminada').toLowerCase())}</p>
    <ul style="list-style:none;margin:14px 0">${(p.vantagens || []).map(v => `<li style="padding:4px 0"><i class="bi bi-check2-circle" style="color:var(--ouro)"></i> ${esc(v)}</li>`).join('')}</ul>
    <h4 style="margin:6px 0 8px">Como você quer pagar?</h4>
    <div class="opcs-pag" id="opcsPag">${opc}</div>
    ${per.length ? `<div id="cpfBox" class="campo-cpf"><label for="pgCpf">Seu CPF</label>
      <input id="pgCpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off">
      <small>Vai só para o Asaas, para emitir a cobrança. Os dados do cartão você digita na página segura do Asaas.</small></div>` : ''}
    <button class="btn btn-ouro btn-largo" style="margin-top:14px" data-acao="assinar-escolha" data-id="${esc(p.id)}">Continuar</button>`);
  const box = document.getElementById('opcsPag'), cpf = document.getElementById('cpfBox');
  if (box && cpf) box.addEventListener('change', () => { cpf.hidden = (document.querySelector('input[name="pgPer"]:checked') || {}).value === 'pix'; });
}
async function escolherPagamento(id, btn){
  const v = (document.querySelector('input[name="pgPer"]:checked') || {}).value;
  if (!v) { toast('Escolha como quer pagar.'); return; }
  if (v === 'pix') { btn.disabled = true; await confirmarPlano(id); return; }
  const cpf = (document.getElementById('pgCpf') || {}).value || '';
  if (cpf.replace(/\D/g, '').length !== 11) { toast('Digite o CPF do titular do cartão.'); return; }
  btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Preparando o pagamento seguro…';
  const r = v === 'asaas' ? await API.assinarCartao(E.conta.token, id, 1, cpf, 'UNDEFINED') : await API.assinarCartao(E.conta.token, id, Number(v.slice(1)), cpf);
  if (r && r.sair) { salvarConta(null); fecharFolha(); E.depoisDoLogin = () => assinarPlano(id); abrirLogin(r.erro); return; }
  if (!r || r.erro || !r.link) { toast((r && r.erro) || 'Não deu certo. Tente de novo.'); btn.disabled = false; btn.textContent = 'Continuar'; return; }
  abrirFolha(`
    <div class="sucesso">
      <div class="grande"><i class="bi bi-shield-lock"></i></div>
      <h3>${v === 'asaas' ? 'Falta só o pagamento' : 'Falta só o cartão'}</h3>
      <p>Você vai para a página segura do Asaas${v === 'asaas' ? ', onde escolhe Pix ou cartão' : ''}. Depois de pagar, o plano é liberado sozinho${v === 'asaas' ? '. Todo mês chega uma nova cobrança para você pagar' : ' e as próximas cobranças vêm automáticas'}.</p>
      <a class="btn btn-ouro btn-largo" style="margin-top:16px" href="${esc(r.link)}" rel="noopener">Ir para o pagamento</a>
      <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Depois</button>
    </div>`);
  await atualizarPainel().catch(() => {}); 
}
/* Pix do plano: QR Code + copia e cola com a chave da barbearia */
function temPix(){ const e = E.dados.empresa; return !!(e.pix_chave && e.pix_tipo); }
function codigoPix(valor, ref){
  const e = E.dados.empresa;
  return PIX.payload({ tipo: e.pix_tipo, chave: e.pix_chave, nome: e.pix_nome || e.nome, cidade: e.pix_cidade || 'BRASIL',
                       valor, txid: 'PLANO' + String(ref || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12), descricao: 'Plano' });
}
/* plano cobrado pelo Asaas: abre o link seguro (Pix ou cartão); senão, o Pix da barbearia */
async function pagarPlano(plano){
  const r = API.linkMensalidade ? await API.linkMensalidade(E.conta.token) : null;
  if (r && r.link) {
    abrirFolha(`
      <button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
      <h3>Pagar mensalidade</h3>
      <p>${esc(plano.nome)} · <b>${moeda(plano.preco)}</b></p>
      <p class="aviso" style="text-align:left;margin-top:10px">O pagamento é feito no ambiente seguro do Asaas, com Pix ou cartão. Depois de pagar, seu plano é liberado sozinho.</p>
      <a class="btn btn-ouro btn-largo" style="margin-top:12px" href="${esc(r.link)}" target="_blank" rel="noopener"><i class="bi bi-shield-lock"></i> Pagar agora</a>`);
    return;
  }
  abrirPix(plano);
}
function abrirPix(plano){
  // plano: { id, nome, preco, status }
  const renovar = plano.status === 'ativo';
  if (!temPix()) {
    abrirFolha(`
      <button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
      <h3>${renovar ? 'Pagar mensalidade' : 'Pagamento do plano'}</h3>
      <p>${esc(plano.nome)} · <b>${moeda(plano.preco)}</b></p>
      <p class="aviso" style="text-align:left;margin-top:10px">A barbearia ainda não cadastrou a chave Pix no app. Peça pelo WhatsApp:</p>
      <a class="btn btn-wa btn-largo" style="margin-top:12px" target="_blank" rel="noopener"
         href="${DB.linkWa(`Oi! Quero pagar o ${plano.nome} (${moeda(plano.preco)}). Pode me mandar o Pix? Nome: ${E.conta.nome}`, E.P.whatsapp)}">
         <i class="bi bi-whatsapp"></i> Pedir o Pix</a>`);
    return;
  }
  const cod = codigoPix(plano.preco, plano.id);
  const qr = PIX.qrSvg(cod);
  abrirFolha(`
    <button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>${renovar ? 'Pagar mensalidade' : 'Pague com Pix'}</h3>
    <p>${esc(plano.nome)}</p>
    <div class="pix-valor">${moeda(plano.preco)}</div>
    ${qr ? `<div class="pix-qr">${qr}</div>` : ''}
    <div class="pix-passos">
      <div><b>1.</b> Abra o app do seu banco e escolha <b>Pix</b>.</div>
      <div><b>2.</b> ${qr ? 'Leia o QR Code ou use o ' : 'Use o '}<b>Pix copia e cola</b>.</div>
      <div><b>3.</b> Depois de pagar, toque em <b>Já paguei · enviar comprovante</b> e mande o comprovante no WhatsApp da barbearia.</div>
    </div>
    <div class="pix-cola"><code id="pixCod">${esc(cod)}</code></div>
    <button class="btn btn-ouro btn-largo" data-acao="copiar-pix"><i class="bi bi-copy"></i> Copiar código Pix</button>
    <p class="aviso" style="margin:8px 0 0">Recebedor: <b>${esc(E.dados.empresa.pix_nome || E.dados.empresa.nome)}</b></p>
    <button class="btn btn-preto btn-largo" style="margin-top:12px" data-acao="ja-paguei" data-nome="${esc(plano.nome)}" data-preco="${plano.preco}">
      <i class="bi bi-check2-circle"></i> Já paguei · enviar comprovante</button>
    <p class="aviso" style="margin:8px 0 0;font-size:.85em"><i class="bi bi-exclamation-circle"></i> A baixa só é feita depois que a barbearia recebe o <b>comprovante</b>.</p>`);
}
async function jaPaguei(nome, preco){
  const r = await API.informarPagamento(E.conta.token).catch(e => ({ erro: e.message }));
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo.'); return; }
  abrirFolha(`
    <div class="sucesso">
      <div class="grande"><i class="bi bi-whatsapp"></i></div>
      <h3>Falta só 1 passo: o comprovante</h3>
      <p>A barbearia já recebeu o aviso. Agora <b>envie o comprovante do Pix</b> no WhatsApp para ela dar baixa e liberar o seu plano.</p>
      <a class="btn btn-wa btn-largo" style="margin-top:16px" target="_blank" rel="noopener"
         href="${linkComprovante(nome, preco)}">
         <i class="bi bi-whatsapp"></i> Enviar comprovante no WhatsApp</a>
      <p class="aviso" style="margin-top:8px;font-size:.85em">No WhatsApp, toque no clipe <i class="bi bi-paperclip"></i> e anexe a foto ou o PDF do comprovante.</p>
      <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Fechar</button>
    </div>`);
  await atualizarPainel(); desenhar();
}
function linkComprovante(nome, preco){
  return DB.linkWa(`Oi! Paguei o Pix da mensalidade do ${nome} (${moeda(preco)}). Nome: ${E.conta ? E.conta.nome : ''}. Segue o comprovante 👇`, E.P.whatsapp);
}
/* situação do plano em palavras */
function situacaoPlano(pl){
  if (!pl) return '';
  if (pl.cobranca === 'permuta' && pl.status === 'ativo') return 'Ativo · permuta (sem mensalidade)';
  if (pl.status === 'aguardando_pagamento')
    return pl.pagamento_informado_em ? 'Pagamento enviado · aguardando a barbearia confirmar' : 'Aguardando pagamento do Pix';
  if (pl.status === 'ativo' && pl.proximo_vencimento) {
    const dias = Math.round((new Date(pl.proximo_vencimento + 'T12:00:00') - hojeLocal()) / 864e5);
    const data = new Date(pl.proximo_vencimento + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    if (pl.pagamento_informado_em) return `Ativo · mensalidade enviada, aguardando confirmação`;
    if (dias < 0) return `Mensalidade vencida em ${data}`;
    if (dias <= 5) return `Ativo · mensalidade vence ${dias === 0 ? 'hoje' : 'em ' + data}`;
    return `Ativo até ${data}`;
  }
  return pl.status === 'ativo' ? 'Ativo' : pl.status;
}
function precisaPagar(pl){
  if (!pl || pl.pagamento_informado_em || pl.cobranca === 'permuta') return false;
  if (pl.status === 'aguardando_pagamento') return true;
  if (pl.status === 'ativo' && pl.proximo_vencimento)
    return (new Date(pl.proximo_vencimento + 'T12:00:00') - hojeLocal()) / 864e5 <= 5;
  return false;
}
/* v36: estado do plano em palavras claras (aprovado, em análise, vencido…) */
function estadoPlano(pl){
  const dias = pl.proximo_vencimento ? Math.round((new Date(pl.proximo_vencimento + 'T12:00:00') - hojeLocal()) / 864e5) : null;
  if (pl.status === 'aguardando_pagamento') return pl.pagamento_informado_em
    ? { t: 'Em análise', c: 'analise', i: 'hourglass-split', d: 'Recebemos o aviso do seu pagamento. A barbearia confirma em breve e seu plano é liberado.' }
    : { t: 'Aguardando pagamento', c: 'espera', i: 'clock', d: 'Pague para a barbearia aprovar o seu plano.' };
  if (pl.cobranca === 'permuta' && pl.status === 'ativo') return { t: 'Aprovado', c: 'ok', i: 'patch-check-fill', d: 'Troca de serviço combinada com a barbearia. Não tem mensalidade: é só agendar.' };
  if (pl.status === 'pausado') return { t: 'Pausado', c: 'espera', i: 'pause-circle', d: 'Seu plano está pausado. Fale com a barbearia para voltar.' };
  if (pl.pagamento_informado_em) return { t: 'Ativo', c: 'analise', i: 'hourglass-split', d: 'Mensalidade enviada. Aguardando a barbearia confirmar.' };
  if (dias != null && dias < 0) return { t: 'Mensalidade vencida', c: 'atraso', i: 'exclamation-circle', d: 'Pague a mensalidade para continuar usando o plano.' };
  return { t: 'Aprovado', c: 'ok', i: 'patch-check-fill', d: dias != null && dias <= 5 ? `Sua mensalidade vence ${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : 'em ' + dias + ' dias'}.` : 'Plano ativo. É só agendar e aproveitar.' };
}
function opcoesUpgrade(pl){
  const val = Number(pl.valor != null ? pl.valor : pl.preco);
  return (E.dados.planos || []).filter(x => x.id !== pl.plano_id && Number(x.preco) > val && x.vagas_restantes !== 0).sort((a, b) => a.preco - b.preco);
}
/* v49 · regras do plano (dias, barbeiros, frequência) */
function regrasPlano(pl){
  const NM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const d = Array.isArray(pl.dias) ? [...pl.dias].sort((a, b) => a - b) : [];
  let dias = '';
  if (d.length && d.length < 7) {
    const seg = d.every((x, i) => !i || x === d[i - 1] + 1);
    dias = seg && d.length > 2 ? `de ${NM[d[0]]} a ${NM[d[d.length - 1]]}` : d.map(x => NM[x]).join(', ').replace(/, ([^,]*)$/, ' e $1');
  }
  const L = [];
  if (dias) L.push(`<li><i class="bi bi-calendar-week"></i> O plano vale <b>${dias}</b>${d.length <= 3 ? ' <b>(não vale nos outros dias)</b>' : ''}.</li>`);
  else if (d.length === 7) L.push('<li><i class="bi bi-calendar-week"></i> O plano vale todos os dias em que a barbearia abre.</li>');
  if (pl.profissionais) L.push(`<li><i class="bi bi-person-check"></i> Atendimento com: <b>${esc(pl.profissionais)}</b>.</li>`);
  const f = { 7: '1 atendimento por semana', 15: '1 atendimento a cada 15 dias', 30: '1 atendimento por mês' }[Number(pl.intervalo)];
  if (f) L.push(`<li><i class="bi bi-arrow-repeat"></i> ${f}.</li>`);
  if (Number(pl.simultaneos) > 1) L.push(`<li><i class="bi bi-scissors"></i> Até ${pl.simultaneos} serviços do plano na mesma visita.</li>`);
  if (!L.length) return '';
  return `<div class="mp-regras" style="margin:10px 0;padding:10px 12px;border:1px solid rgba(255,255,255,.2);border-radius:12px"><b style="display:block;margin-bottom:6px">Como o seu plano funciona</b><ul style="list-style:none;margin:0;padding:0;font-size:.92em;line-height:1.7">${L.join('')}</ul></div>`;
}

function htmlMeuPlano(pl0){
  const mp = E.mp && E.mp.plano ? E.mp : null;
  const pl = mp ? { ...pl0, ...mp.plano } : pl0, tr = mp ? mp.troca : null;
  const valor = Number(pl.valor != null ? pl.valor : pl.preco), st = estadoPlano(pl);
  const data = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '';
  const recente = tr && tr.resolvido_em && (Date.now() - new Date(tr.resolvido_em)) < 7 * 864e5;
  const msgTroca = !tr ? '' : tr.status === 'pendente' ? `<div class="mp-troca"><i class="bi bi-arrow-up-circle"></i>Pedido para mudar para <b>${esc(tr.plano)}</b> enviado. Aguardando a barbearia aprovar.</div>`
    : recente && tr.status === 'aprovado' ? `<div class="mp-troca ok"><i class="bi bi-check-circle-fill"></i>Mudança para <b>${esc(tr.plano)}</b> aprovada. O novo valor vale a partir da sua próxima mensalidade.</div>`
    : recente && tr.status === 'recusado' ? `<div class="mp-troca"><i class="bi bi-info-circle"></i>A barbearia não conseguiu aprovar a mudança para ${esc(tr.plano)}. Fale com a gente para combinar.</div>` : '';
  const podeMudar = mp && pl.status === 'ativo' && pl.cobranca !== 'permuta' && !(tr && tr.status === 'pendente') && opcoesUpgrade(pl).length;
  const wa = DB.linkWa(`Oi! Sou ${E.conta ? E.conta.nome : ''} e quero falar sobre o meu plano ${pl.nome}.`, E.P.whatsapp);
  return `<div class="meu-plano">
    <div class="mp-topo"><div class="ic"><i class="bi bi-gem"></i></div>
      <div class="tx"><b>${esc(pl.nome)}</b><span>${pl.cobranca === 'permuta' ? 'Permuta · sem mensalidade' : moeda(valor) + ' por mês'}</span></div>
      <span class="mp-pill ${st.c}"><i class="bi bi-${st.i}"></i>${st.t}</span></div>
    <p class="mp-desc">${esc(st.d)}</p>
    ${pl.pagamento_informado_em ? `<div class="mp-cartao" style="margin:10px 0;padding:12px;border:1px solid var(--ouro);border-radius:12px"><b style="display:flex;gap:8px;align-items:center"><i class="bi bi-receipt"></i>Já mandou o comprovante?</b><p style="margin:6px 0 8px;font-size:.92em;opacity:.85">A barbearia só dá baixa depois de ver o comprovante do Pix.</p><a class="btn btn-wa btn-largo" target="_blank" rel="noopener" href="${linkComprovante(pl.nome, valor)}"><i class="bi bi-whatsapp"></i> Enviar comprovante</a></div>` : ''}
    ${pl.status === 'ativo' && pl.proximo_vencimento ? `<div class="mp-linhas"><span>Próxima mensalidade</span><b>${data(pl.proximo_vencimento)}</b></div>` : ''}
    ${pl.ultimo_pagamento ? `<div class="mp-linhas"><span>Último pagamento</span><b>${data(pl.ultimo_pagamento)}</b></div>` : ''}
    ${(pl.vantagens || []).length ? `<ul class="mp-vant">${pl.vantagens.map(v => `<li><i class="bi bi-check2-circle"></i>${esc(v)}</li>`).join('')}</ul>` : ''}
    ${regrasPlano(pl)}
    ${htmlCartao(pl)}
    ${msgTroca}
    <div class="mp-acoes">
      ${precisaPagar(pl) && !planoNoAsaas() ? `<button class="btn btn-ouro" data-acao="pagar-plano"><i class="bi bi-qr-code"></i> Pagar com Pix</button>` : ''}
      ${podeMudar ? `<button class="btn btn-preto" data-acao="mudar-plano"><i class="bi bi-arrow-up-circle"></i> Fazer upgrade</button>` : ''}
      <a class="btn btn-borda" target="_blank" rel="noopener" href="${wa}"><i class="bi bi-whatsapp"></i> Falar com a barbearia</a>
    </div></div>`;
}
function folhaUpgrade(){
  const pl = { ...E.painel.plano, ...(E.mp && E.mp.plano) }, val = Number(pl.valor != null ? pl.valor : pl.preco), ops = opcoesUpgrade(pl);
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Fazer upgrade</h3>
    <p>Você está no <b>${esc(pl.nome)}</b> (${moeda(val)}/mês). Escolha o novo plano. A barbearia confirma a mudança e o novo valor passa a valer na próxima mensalidade.</p>
    <div class="up-lista">${ops.map(o => `<div class="up-card"><div class="up-topo"><b>${esc(o.nome)}</b><span>${moeda(o.preco)}<small>/mês</small></span></div>
      <div class="up-dif">+ ${moeda(Number(o.preco) - val)} por mês</div>
      ${(o.vantagens || []).length ? `<ul class="mp-vant">${o.vantagens.map(v => `<li><i class="bi bi-check2-circle"></i>${esc(v)}</li>`).join('')}</ul>` : ''}
      <button class="btn btn-ouro btn-largo" data-acao="troca-pedir" data-id="${esc(o.id)}">Quero este plano</button></div>`).join('')}</div>`);
}
async function pedirTroca(id, el){
  el.disabled = true;
  const r = await API.pedirTroca(E.conta.token, id).catch(e => ({ erro: e.message }));
  if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); return; }
  if (!r || r.erro) { el.disabled = false; toast(r ? r.erro : 'Não deu certo. Tente de novo.'); return; }
  abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-arrow-up-circle-fill"></i></div>
    <h3>Pedido enviado!</h3><p>Você pediu para mudar para o <b>${esc(r.plano)}</b>. Assim que a barbearia aprovar, aparece aqui no seu plano.</p>
    <button class="btn btn-borda btn-largo" style="margin-top:12px" data-fechar>Fechar</button></div>`);
  await atualizarPainel(); desenhar();
}

async function confirmarPlano(id){
  const r = await API.assinar(E.conta.token, id).catch(e => ({ erro: e.message }));
  if (r && r.sair) { salvarConta(null); fecharFolha(); E.depoisDoLogin = () => assinarPlano(id); abrirLogin(r.erro); return; }
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo.'); return; }
  await atualizarPainel(); desenhar();
  abrirPix({ id: r.assinatura_id, nome: r.plano, preco: r.preco, status: 'aguardando_pagamento' });
}

/* ─────────────────────────────────────────────
   7. ABA CLUBE DE PONTOS
───────────────────────────────────────────── */
function htmlClube(){
  if (window.MEUCLUBE && MEUCLUBE.ativo()) return MEUCLUBE.html();   // v112: Meu Clube
  const P = E.P, recs = E.dados.recompensas, logado = !!(E.conta && E.painel);
  const saldo = logado ? E.painel.saldo : 0;
  const prox = recs.find(r => r.pontos > saldo);
  const ppr = Number(E.dados.empresa.pontos_por_real || 1);
  // v111: a regra pode ser por valor, por visita ou por meses seguidos (o barbeiro escolhe no painel)
  const modo = E.dados.empresa.pontos_modo || 'reais', ppv = Number(E.dados.empresa.pontos_por_visita || 1);
  const regraTxt = modo === 'visitas' ? `Cada visita = ${ppv} ponto${ppv === 1 ? '' : 's'}`
    : modo === 'meses' ? 'Cada mês seguido que você vem = 1 ponto. Se pular um mês, recomeça'
    : `Cada ${moeda(1 / ppr).replace(',00', '')} em serviços = 1 ponto`;
  const un = n => modo === 'meses' ? `${n} ${n === 1 ? 'mês' : 'meses'}` : `${n} pontos`;
  return `
  <h2 class="titulo-aba">${esc(P.clube_nome)}</h2>
  <p class="sub-aba">${esc(E.F.clubeConvite)}</p>
  <div class="cartao">
    <div class="marca-dagua">${P.simbolo ? `<img src="${esc(P.simbolo)}" alt="" style="height:170px;width:auto">` : COROA_SVG(150, 'transparent', P.cor)}</div>
    <div class="topo-c">
      <div><div class="clube">${esc(P.clube_nome)}</div><div class="membro">${logado ? esc(E.painel.cliente.nome) : 'Seu nome aqui'}</div></div>
      ${P.simbolo ? `<img src="${esc(P.simbolo)}" alt="" style="height:44px;width:auto">` : COROA_SVG(34, P.cor)}
    </div>
    <div class="saldo">${saldo}<small>${modo === 'meses' ? 'MESES SEGUIDOS' : 'PONTOS'}</small></div>
    <div class="regra">${regraTxt}</div>
  </div>
  ${logado ? `
    ${prox ? `<div class="progresso"><div class="rot"><span>Próximo: ${esc(prox.nome)}</span><span>faltam ${prox.pontos - saldo}</span></div>
      <div class="trilho"><div style="width:${Math.min(100, Math.round(saldo / prox.pontos * 100))}%"></div></div></div>`
           : recs.length ? `<div class="progresso"><div class="rot"><span>Você já pode trocar qualquer prêmio!</span></div><div class="trilho"><div style="width:100%"></div></div></div>` : ''}
  ` : `
    <div class="caixa" style="text-align:center">
      <p style="margin-bottom:12px">Crie sua conta e cada atendimento já começa a virar ponto.</p>
      <button class="btn btn-preto btn-largo" data-acao="login">Entrar ou criar conta</button>
    </div>`}
  <div class="lista">
    <h4>Prêmios</h4>
    ${recs.length ? recs.map(r => `
    <div class="item">
      <div class="ic"><i class="bi bi-gift"></i></div>
      <div class="tx"><b>${esc(r.nome)}</b><span>${un(r.pontos)}</span></div>
      ${logado ? (saldo >= r.pontos ? `<button class="btn btn-ouro" data-trocar="${esc(r.id)}">Trocar</button>` : `<span class="pts" style="color:var(--fraco);font-weight:600;font-size:.74rem">faltam ${r.pontos - saldo}</span>`) : ''}
    </div>`).join('') : '<div class="item"><div class="tx"><span>A barbearia ainda não cadastrou prêmios.</span></div></div>'}
  </div>
  ${logado && E.painel.resgates.length ? `
  <div class="lista"><h4>Meus prêmios</h4>
    ${E.painel.resgates.map(r => `<div class="item"><div class="ic"><i class="bi bi-ticket-perforated"></i></div>
      <div class="tx"><b>${esc(r.nome)}</b><span>${r.status === 'pendente' ? 'Mostre o código no balcão' : r.status === 'usado' ? 'Usado' : 'Cancelado'}</span></div>
      <span class="codigo">${esc(r.codigo)}</span></div>`).join('')}
  </div>` : ''}
  ${logado && E.painel.extrato.length ? `
  <div class="lista"><h4>Extrato</h4>
    ${E.painel.extrato.map(m => `<div class="item"><div class="ic"><i class="bi ${m.pontos > 0 ? 'bi-scissors' : 'bi-gift'}"></i></div>
      <div class="tx"><b>${esc(m.descricao || m.tipo)}</b><span>${dataCurta(m.criado_em)}</span></div>
      <span class="pts ${m.pontos > 0 ? 'mais' : 'menos'}">${m.pontos > 0 ? '+' : ''}${m.pontos}</span></div>`).join('')}
  </div>` : ''}
  ${logado ? '<p class="aviso" style="padding:0 20px">Os pontos entram quando o atendimento é finalizado e pago na barbearia.</p>' : ''}`;
}

async function trocar(id){
  const r = (window.MEUCLUBE && MEUCLUBE.ativo() && MEUCLUBE.premio(id)) || E.dados.recompensas.find(x => x.id === id);
  if (!r) return;
  abrirFolha(`
    <button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Trocar pontos</h3>
    <p>Trocar <b>${r.pontos} pontos</b> por <b>${esc(r.nome)}</b>?</p>
    <button class="btn btn-ouro btn-largo" style="margin-top:16px" data-acao="trocar-ok" data-id="${esc(id)}">Sim, quero trocar</button>`);
}
async function confirmarTroca(id){
  const r = await API.resgatar(E.conta.token, id).catch(e => ({ erro: e.message }));
  if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); return; }
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo.'); fecharFolha(); return; }
  abrirFolha(`
    <div class="sucesso">
      <div class="grande"><i class="bi bi-gift-fill"></i></div>
      <h3>Prêmio garantido!</h3>
      <p>Mostra esse código no balcão:</p>
      <div class="cod">${esc(r.codigo)}</div>
      <p class="aviso">Ele fica salvo em "Meus prêmios". Saldo agora: ${r.saldo} pontos.</p>
      <button class="btn btn-borda btn-largo" style="margin-top:12px" data-fechar>Fechar</button>
    </div>`);
  await atualizarPainel(); desenhar();
}

/* ─────────────────────────────────────────────
   8. ABA CONTA (login igual ao Beauty)
───────────────────────────────────────────── */
/* e-mail e endereço (opcionais) no cadastro, no agendamento sem conta e em "Meus dados" */
const htmlEnd = (p, e) => { e = e || {}; return `
    <div style="display:grid;grid-template-columns:1fr 90px;gap:10px">
      <div class="campo"><label for="${p}Rua">Rua</label><input id="${p}Rua" autocomplete="address-line1" maxlength="90" value="${esc(e.rua || '')}"></div>
      <div class="campo"><label for="${p}Num">Número</label><input id="${p}Num" inputmode="numeric" maxlength="12" value="${esc(e.numero || '')}"></div></div>
    <div class="campo"><label for="${p}Comp">Complemento</label><input id="${p}Comp" maxlength="60" placeholder="Apto, bloco, referência…" value="${esc(e.complemento || '')}"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="campo"><label for="${p}Bai">Bairro</label><input id="${p}Bai" maxlength="60" value="${esc(e.bairro || '')}"></div>
      <div class="campo"><label for="${p}Cid">Cidade</label><input id="${p}Cid" autocomplete="address-level2" maxlength="60" value="${esc(e.cidade || '')}"></div></div>`; };
const lerEnd = (root, p) => { const v = k => ((root.querySelector('#' + p + k) || {}).value || '').trim();
  const e = { rua: v('Rua'), numero: v('Num'), complemento: v('Comp'), bairro: v('Bai'), cidade: v('Cid') };
  return Object.values(e).some(Boolean) ? e : null; };
const emailValido = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function htmlFormLogin(modo, msg){
  return `
  ${msg ? `<p style="margin-bottom:14px">${esc(msg)}</p>` : ''}
  <div class="alternar">
    <button data-modo="entrar" class="${modo === 'entrar' ? 'sel' : ''}">Já tenho conta</button>
    <button data-modo="criar" class="${modo === 'criar' ? 'sel' : ''}">Criar conta</button>
  </div>
  <form id="formConta" novalidate data-modo="${modo}">
    <div class="erro" id="erroConta"></div>
    ${modo === 'criar' ? `<div class="campo"><label for="cNome">Seu nome</label><input id="cNome" autocomplete="name" required maxlength="80"></div>` : ''}
    ${modo === 'criar'
      ? `<div class="campo"><label for="cWa">WhatsApp</label><input id="cWa" type="tel" inputmode="numeric" autocomplete="tel" placeholder="(16) 99999-9999" required></div>`
      : `<div class="campo"><label for="cWa">WhatsApp ou e-mail</label><input id="cWa" autocomplete="username" autocapitalize="none" placeholder="(16) 99999-9999 ou seu@gmail.com" required><small>Pode entrar com o e-mail (Gmail, iCloud ou outro) se você cadastrou um.</small></div>`}
    <div class="campo"><label for="cSenha">Senha</label><input id="cSenha" type="password" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" minlength="6" required>
      ${modo === 'criar' ? '<small>Mínimo 6 caracteres.</small>' : ''}</div>
    ${modo === 'criar' ? `<div class="campo"><label for="cNasc">Aniversário <span style="font-weight:500">(opcional)</span></label><input id="cNasc" type="date"></div>
      <label class="aceite" style="margin:2px 0 10px"><input type="checkbox" id="cAssin"> <span>Já sou assinante de um plano da barbearia</span></label>
    <div class="campo"><label for="cEmail">E-mail <span style="font-weight:500">(opcional)</span></label><input id="cEmail" type="email" inputmode="email" autocomplete="email" maxlength="120"></div>
    <h4 style="margin:10px 0 6px;font-size:.85rem">Endereço <span style="font-weight:500">(opcional)</span></h4>${htmlEnd('c', {})}
    <label class="aceite"><input type="checkbox" id="cAceite"> <span>Li e aceito os <a href="termos.html#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="termos.html#privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>` : ''}
    <button class="btn btn-preto btn-largo" type="submit">${modo === 'criar' ? 'Criar minha conta' : 'Entrar'}</button>
  </form>
  ${modo === 'entrar' ? `<p class="aviso">Esqueceu a senha? <a class="link-btn" target="_blank" rel="noopener" href="${DB.linkWa('Oi! Esqueci minha senha do app da barbearia. Pode me mandar uma nova?', E.P.whatsapp)}">Pedir pelo WhatsApp</a></p>` : ''}
  ${CONFIG.MODO_DEMO && modo === 'entrar' ? `<p class="aviso">Demonstração: entre com a conta de exemplo<br>WhatsApp <b>(11) 90000-0000</b> · senha <b>123456</b></p>` : ''}`;
}

function htmlConta(){
  if (!E.conta) return `<h2 class="titulo-aba">Minha conta</h2>
    <p class="sub-aba">Com a conta você agenda mais rápido, vê seus horários e junta pontos.</p>
    <div class="caixa" id="caixaConta">${(E.msgLogin = '', htmlFormLogin('entrar'))}</div>`;
  const p = E.painel;
  return `
  <h2 class="titulo-aba">Minha conta</h2>
  <div class="lista">
    <h4>Meus próximos horários</h4>
    ${p && p.proximos.length ? p.proximos.map(a => `<div class="item"><div class="ic"><i class="bi bi-calendar-check"></i></div>
      <div class="tx"><b>${esc(a.servico)}</b><span>${esc(dataLonga(a.inicio))} · ${hora(a.inicio)}${a.barbeiro || a.barbeiro_nome ? ' · ' + esc(a.barbeiro || a.barbeiro_nome) : ''}</span></div>
      <div class="ag-bts">${a.confirmou || a.status === 'confirmado' ? '<span class="tag-ok"><i class="bi bi-check2-circle"></i> Confirmado</span>'
        : `<button class="btn btn-ouro${(new Date(a.inicio) - Date.now()) <= 2 * 3600e3 ? ' pulsa' : ''}" data-pac="conf-sim" data-pv="${esc(a.id)}"><i class="bi bi-check2-circle"></i> Confirmar</button>`}
      <button class="btn btn-borda" data-acao="desmarcar" data-id="${esc(a.id)}" data-info="${esc(dataLonga(a.inicio) + ' às ' + hora(a.inicio))}"><i class="bi bi-calendar-x"></i> Desmarcar</button></div></div>`).join('')
      + (p.proximos.some(a => !a.confirmou && a.status !== 'confirmado') ? '<p class="aviso" style="margin-top:6px"><i class="bi bi-bell"></i> Confirme seu horário até 2 horas antes. Assim a gente segura a cadeira para você.</p>' : '')
      + (window.LOJA && 'Notification' in window && 'PushManager' in window && Notification.permission !== 'granted'
          ? `<div class="item aviso-cel"><div class="ic"><i class="bi bi-phone-vibrate"></i></div><div class="tx"><b>Lembrete no celular</b><span>Avisamos 1 dia antes e 2 horas antes para você confirmar.</span></div><button class="btn btn-ouro" data-lj="avisos">Ativar</button></div>` : '')
      : `<div class="item"><div class="tx"><span>Nenhum horário marcado.</span></div><button class="btn btn-preto" data-ir="agendar">Agendar</button></div>`}
  </div>
  ${window.PACC ? window.PACC.htmlConta() : ''}
  ${window.EMERG ? window.EMERG.htmlConta() : ''}
  <div class="lista">
    <h4>Meu plano</h4>
    ${p && p.plano ? htmlMeuPlano(p.plano)
      : `<div class="item"><div class="tx"><span>Você ainda não tem plano.</span></div><button class="btn btn-borda" data-ir="planos">Ver planos</button></div>`}
  </div>
  <div class="lista">
    <h4>Dados</h4>
    <div class="item"><div class="ic"><i class="bi bi-person"></i></div><div class="tx"><b>${esc(E.conta.nome)}</b><span>${p ? esc(mascaraWa(p.cliente.whatsapp || '')) : ''}</span></div></div>
    ${p && p.cliente && p.cliente.email ? `<div class="item"><div class="ic"><i class="bi bi-envelope"></i></div><div class="tx"><span>${esc(p.cliente.email)}</span></div></div>` : ''}
    ${p && p.cliente && p.cliente.endereco ? `<div class="item"><div class="ic"><i class="bi bi-geo-alt"></i></div><div class="tx"><span>${esc([p.cliente.endereco.rua, p.cliente.endereco.numero].filter(Boolean).join(', '))}${p.cliente.endereco.bairro ? ' · ' + esc(p.cliente.endereco.bairro) : ''}${p.cliente.endereco.cidade ? ' · ' + esc(p.cliente.endereco.cidade) : ''}</span></div></div>` : ''}
    <div class="item"><div class="tx"><span>${p && p.cliente && (p.cliente.email || p.cliente.endereco) ? 'Quer corrigir algum dado?' : 'Complete seu cadastro com e-mail e endereço.'}</span></div><button class="btn btn-borda" data-acao="editar-dados">Editar</button></div>
  </div>
  <div style="padding:6px 16px 20px"><button class="btn btn-borda btn-largo" data-acao="sair"><i class="bi bi-box-arrow-right"></i> Sair</button></div>`;
}

function abrirLogin(msg){
  E.msgLogin = msg || '';
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Entre na sua conta</h3><div id="caixaConta">${htmlFormLogin('criar', msg)}</div>`);
}

async function enviarConta(form){
  const modo = form.dataset.modo, erro = form.querySelector('#erroConta');
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
  const wa = form.querySelector('#cWa').value, senha = form.querySelector('#cSenha').value;
  if (modo === 'criar' && form.querySelector('#cAceite') && !form.querySelector('#cAceite').checked) { erro.textContent = 'Para criar a conta, marque que leu e aceita os Termos e a Política de privacidade.'; erro.classList.add('on'); btn.disabled = false; return; }
  const emailC = modo === 'criar' ? form.querySelector('#cEmail').value.trim().toLowerCase() : '';
  if (!emailValido(emailC)) { erro.textContent = 'Esse e-mail parece estar errado.'; erro.classList.add('on'); btn.disabled = false; return; }
  const r = await (modo === 'criar'
      ? API.cadastrar({ nome: form.querySelector('#cNome').value, wa, senha, nasc: form.querySelector('#cNasc').value, assin: !!(form.querySelector('#cAssin') || {}).checked })
      : API.entrar(wa, senha)).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (!r || r.erro) { erro.textContent = r ? r.erro : 'Não deu certo.'; erro.classList.add('on'); return; }
  salvarConta({ token: r.token, nome: r.nome });
  if (r.trocar_senha) { await atualizarPainel(); abrirTrocaSenha(); return; }
  if (modo === 'criar') { const endC = lerEnd(form, 'c'); if (emailC || endC) await API.complemento(r.token, { email: emailC, endereco: endC }).catch(() => {}); }
  await atualizarPainel();
  fecharFolha();
  const depois = E.depoisDoLogin; E.depoisDoLogin = null;
  if (!depois) toast(E.F.ola(primeiroNome(r.nome)));
  desenhar();
  if (depois) depois();
}


/* v53 · primeiro acesso com senha provisória: o cliente cria a senha definitiva */
function abrirTrocaSenha(){
  abrirFolha(`<h3>Crie sua senha</h3><p class="aviso" style="margin-bottom:10px">Você entrou com a senha provisória. Crie agora uma senha só sua (mínimo 6 caracteres).</p>
    <form id="formTroca" novalidate><div class="campo"><label for="tSenha1">Nova senha</label><input id="tSenha1" type="password" autocomplete="new-password" minlength="6"></div>
    <div class="campo"><label for="tSenha2">Repita a nova senha</label><input id="tSenha2" type="password" autocomplete="new-password" minlength="6"></div>
    <div class="erro" id="erroTroca"></div><button class="btn btn-ouro btn-largo" type="submit">Salvar e entrar</button></form>`);
  const f = $('#formTroca');
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const a = $('#tSenha1').value, b = $('#tSenha2').value, erro = $('#erroTroca'), btn = f.querySelector('button[type=submit]');
    const mostra = t => { erro.textContent = t; erro.classList.add('on'); };
    if (a.length < 6) return mostra('A senha precisa ter pelo menos 6 caracteres.');
    if (a !== b) return mostra('As senhas não são iguais.');
    btn.disabled = true;
    const r = await API.senhaPrimeira(E.conta.token, a).catch(e => ({ erro: e.message }));
    btn.disabled = false;
    if (!r || r.erro) { if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); return; } return mostra(r ? r.erro : 'Não deu certo.'); }
    fecharFolha(); toast('Senha criada! Bem-vindo.'); desenhar();
  });
}

async function salvarDados(form){
  const erro = form.querySelector('#erroDados'), btn = form.querySelector('button[type=submit]');
  const email = form.querySelector('#dEmail').value.trim().toLowerCase(), nasc = form.querySelector('#dNasc').value, endereco = lerEnd(form, 'd');
  if (!emailValido(email)) { erro.textContent = 'Esse e-mail parece estar errado.'; erro.classList.add('on'); return; }
  btn.disabled = true;
  const r = await API.complemento(E.conta.token, { email, nasc, endereco }).catch(e => ({ erro: e.message }));
  btn.disabled = false;
  if (!r || r.erro) { erro.textContent = r ? r.erro : 'Não deu certo.'; erro.classList.add('on'); return; }
  await atualizarPainel(); fecharFolha(); toast('Dados salvos!'); desenhar();
}

async function atualizarPainel(){
  if (window.MEUCLUBE && E.mc !== undefined) E.mc = await MEUCLUBE.carregar(E.conta && E.conta.token, E.conta);   // v112
  if (!E.conta) { E.painel = null; return; }
  const p = await API.painel(E.conta.token).catch(() => null);
  if (p && p.sair) { salvarConta(null); E.painel = null; return; }
  if (p && !p.erro) E.painel = p;
  E.mp = null;
  if (E.painel && E.painel.plano && API.meuPlano) { const m = await API.meuPlano(E.conta.token).catch(() => null); if (m && m.plano) E.mp = m; }
  const temAsaas = E.mp && (E.mp.tem_asaas || (E.mp.plano && E.mp.plano.tem_asaas));
  if (temAsaas && API.cartao) {
    const antes = E.cartaoInfo && E.cartaoInfo.cartao;
    API.cartao(E.conta.token).then(c => {
      if (!c || c.erro || c.sem_asaas) { E.cartaoInfo = null; return; }
      E.cartaoInfo = c;
      if (!antes && c.cartao && E.esperandoCartao) { E.esperandoCartao = 0; toast('Pagamento confirmado! Seu plano está em dia.'); }
      try { desenhar(); } catch(_){}
      // voltou do Asaas mas o aviso ainda não chegou: confere de novo algumas vezes
      if (!c.cartao && E.esperandoCartao > 0) { E.esperandoCartao--; setTimeout(() => atualizarPainel().then(() => { try { desenhar(); } catch(_){} }), 5000); }
    });
  } else E.cartaoInfo = null;
}
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-asaas-link]')) { E.voltaAsaas = true; try { sessionStorage.setItem('voltaAsaas', '1'); } catch(_){} } }, true);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && E.conta && E.voltaAsaas) { E.voltaAsaas = false; E.esperandoCartao = 6; atualizarPainel().then(() => { try { desenhar(); } catch(_){} }); }
});
// v73: Pix vai direto para a barbearia (chave Pix dela); cartão automático passa pelo Asaas
function planoNoAsaas(){ const p = E.mp && E.mp.plano; return !!(p && p.status === 'ativo' && p.cobranca !== 'permuta'); }
function cartaoLigado(){ const c = E.cartaoInfo; return !!(c && c.forma === 'CREDIT_CARD'); }
function escolherForma(){
  const pl = (E.mp && E.mp.plano) || {}, c = E.cartaoInfo;
  const val = c && c.pendente ? c.pendente.valor : Number(pl.valor != null ? pl.valor : pl.preco);
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Pagar mensalidade</h3><p>${esc(pl.nome || 'Seu plano')} · <b>${moeda(val)}</b></p>
    <div style="display:grid;gap:10px;margin-top:12px">
      <button class="btn btn-ouro btn-largo" data-acao="pagar-asaas" data-forma="CREDIT_CARD"><i class="bi bi-credit-card"></i> ${c && c.cartao ? 'Pagar com outro cartão' : 'Cadastrar meu cartão'}</button>
      <button class="btn btn-borda btn-largo" data-acao="pix-barbearia"><i class="bi bi-qr-code"></i> Prefiro pagar no Pix</button>
    </div>`);
}
function folhaVoltarPix(){
  abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
    <h3>Voltar a pagar no Pix?</h3>
    <p>O cartão automático é desligado e você passa a pagar a mensalidade no Pix direto para a barbearia, todo mês pelo app.</p>
    <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-acao="pix-voltar-ok"><i class="bi bi-qr-code"></i> Sim, quero pagar no Pix</button>
    <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Continuar no cartão</button>`);
}
async function voltarPix(el){
  if (el) el.disabled = true;
  const r = await API.voltarPix(E.conta.token);
  if (el) el.disabled = false;
  if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); return; }
  if (!r || r.erro) { toast(r ? r.erro : 'Não deu certo. Tente de novo.'); return; }
  E.cartaoInfo = null;
  await atualizarPainel(); desenhar();
  const pl = E.painel && E.painel.plano;
  if (pl && precisaPagar(pl)) abrirPix(pl); else { fecharFolha(); toast('Pronto! Sua mensalidade agora é no Pix da barbearia.'); }
}
async function pagarAsaas(forma, el, cpf){
  forma = 'CREDIT_CARD';
  if (el) el.disabled = true;
  const r = await API.pagarAsaas(E.conta.token, forma, cpf);
  if (el) el.disabled = false;
  if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); return; }
  if (r && r.precisa_cpf) {
    abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
      <h3>Cartão automático</h3>
      <p>Para emitir a cobrança no cartão, o Asaas (nossa plataforma de pagamento segura) pede o seu CPF. É só na primeira vez e ele vai só para o Asaas.</p>
      <div class="erro" id="erroCpf"></div>
      <div class="campo"><label for="cpfCartao">CPF</label><input id="cpfCartao" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"></div>
      <button class="btn btn-ouro btn-largo" data-acao="pagar-asaas-cpf" data-forma="CREDIT_CARD"><i class="bi bi-shield-lock"></i> Continuar para o cartão</button>
      <p class="aviso" style="margin-top:10px;font-size:.85em">Você digita o cartão na página do Asaas. A barbearia não vê os números do seu cartão.</p>`);
    setTimeout(() => { const i = $('#cpfCartao'); if (i) i.focus(); }, 100);
    return;
  }
  if (!r || r.erro) { const e = $('#erroCpf'); if (e) e.textContent = r ? r.erro : 'Não deu certo.'; else toast(r ? r.erro : 'Não deu certo. Tente de novo.'); return; }
  if (r.sem_pendente) {
    fecharFolha(); await atualizarPainel(); desenhar();
    toast('Pronto! O cartão automático vale a partir da próxima mensalidade.');
    return;
  }
  if (r.link) { irAsaas(r.link); return; }
  toast('Não deu certo. Tente de novo.');
}
function irAsaas(link){
  E.voltaAsaas = true; try { sessionStorage.setItem('voltaAsaas', '1'); } catch(_){}
  fecharFolha(); location.href = link;
}
function htmlCartao(pl){
  if (!planoNoAsaas()) return '';
  const c = E.cartaoInfo, data = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '';
  const caixa = (ic, tit, txt, botoes) => `<div class="mp-cartao" style="margin:10px 0;padding:12px;border:1px solid var(--ouro);border-radius:12px">
    <b style="display:flex;gap:8px;align-items:center"><i class="bi bi-${ic}"></i>${tit}</b><p style="margin:6px 0 8px;font-size:.92em;opacity:.85">${txt}</p>
    <div style="display:grid;gap:8px">${botoes}</div></div>`;
  const bPix = (t, cls) => `<button class="btn ${cls || 'btn-ouro'} btn-largo" data-acao="pix-barbearia"><i class="bi bi-qr-code"></i> ${t || 'Pagar com Pix'}</button>`;
  const bCartao = (t, cls) => `<button class="btn ${cls || 'btn-preto'} btn-largo" data-acao="pagar-asaas" data-forma="CREDIT_CARD"><i class="bi bi-credit-card"></i> ${t || 'Cartão automático'}</button>`;
  const pend = c && c.pendente;
  // Pix com a barbearia (sem cartão no Asaas)
  if (!cartaoLigado()) {
    const deve = precisaPagar(pl);
    return caixa('wallet2', 'Como você quer pagar?', `${deve ? (estadoPlano(pl).c === 'atraso' ? 'Sua mensalidade está em aberto. ' : 'Sua mensalidade está chegando. ') : ''}No <b>Pix</b> você paga direto para a barbearia. No <b>cartão automático</b> a mensalidade sai sozinha todo mês (pagamento seguro pelo Asaas).`,
      (deve ? bPix() : '') + bCartao(deve ? 'Cartão automático' : 'Ativar cartão automático', deve ? 'btn-preto' : 'btn-ouro'));
  }
  const linhaPend = pend ? (pend.atrasado ? `<span style="color:#ff8a80">Mensalidade de ${data(pend.vencimento)} em aberto (${moeda(pend.valor)}).</span>` : `Mensalidade de ${data(pend.vencimento)}: ${moeda(pend.valor)}.`) : '';
  if (c.cartao) {
    const fim = c.cartao.final ? ` · final ${esc(c.cartao.final)}` : '';
    return caixa('check2-circle', `Cartão automático${fim}`,
      pend && pend.atrasado ? `${linhaPend} O cartão não passou: troque o cartão ou volte a pagar no Pix.` : `Próxima cobrança automática: <b>${data(c.proxima)}</b>.`,
      (pend ? bCartao('Trocar cartão', pend.atrasado ? 'btn-ouro' : 'btn-borda') : `<a class="btn btn-borda btn-largo" target="_blank" rel="noopener" href="${DB.linkWa('Oi! Quero trocar o cartão do meu plano.', E.P.whatsapp)}"><i class="bi bi-arrow-repeat"></i> Trocar cartão</a>`)
      + bPix('Voltar a pagar no Pix', 'btn-borda'));
  }
  return caixa('credit-card', 'Cadastre seu cartão', `${linhaPend} Cadastre o cartão uma vez e as próximas saem sozinhas.`, bCartao('Cadastrar meu cartão', 'btn-ouro') + bPix('Prefiro pagar no Pix', 'btn-borda'));
}

/* ─────────────────────────────────────────────
   9. FOLHA (modal de baixo)
───────────────────────────────────────────── */
function abrirFolha(html){ $('#folha').innerHTML = html; $('#fundoFolha').classList.add('on'); }
function fecharFolha(){ $('#fundoFolha').classList.remove('on'); }

/* ─────────────────────────────────────────────
   10. DESENHAR + CLIQUES
───────────────────────────────────────────── */
function desenhar(){
  const corpo = ({ agendar: htmlAgendar, planos: htmlPlanos, clube: htmlClube, conta: htmlConta, loja: window.LOJA && window.LOJA.html }[E.aba] || htmlAgendar)();
  $('#pagina').innerHTML = htmlTopo() + corpo +
    `<div class="rodape">${esc(E.P.nome)} ${esc(E.P.tipo)} · feito com DuoTech Barber<br><a href="termos.html#termos">Termos de uso</a> · <a href="termos.html#privacidade">Privacidade e LGPD</a></div>`;
  document.querySelectorAll('.aba').forEach(a => a.classList.toggle('ativa', a.dataset.aba === E.aba));
}
function irPara(aba){ E.aba = aba; desenhar(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
window.TP = { E, API, desenhar, atualizarPainel: () => atualizarPainel().then(() => desenhar()), irPara, abrirFolha, fecharFolha, toast, esc, moeda, codigoPix: (v, ref) => codigoPix(v, ref), carregarHoras: () => carregarHoras(), abrirLogin: (msg, depois) => { E.depoisDoLogin = depois || null; abrirLogin(msg); } };

document.addEventListener('click', async ev => {
  const el = ev.target.closest('button, [data-fechar]'); if (!el) return;
  if (ev.target === $('#fundoFolha')) { fecharFolha(); return; }
  const d = el.dataset;
  if ('fechar' in d) { fecharFolha(); return; }
  if (d.aba) { irPara(d.aba); return; }
  if (d.ir) { fecharFolha(); irPara(d.ir); return; }
  if ('barb' in d) { E.barbeiro = d.barb || null; desenhar(); if (E.dia) carregarHoras(); return; }
  if (d.cat) { E.cat = d.cat; desenhar(); return; }
  if (d.ext) {
    E.extras = E.extras || [];
    E.extras = E.extras.includes(d.ext) ? E.extras.filter(x => x !== d.ext) : [...E.extras, d.ext];
    const sec = $('#secExtras'); if (sec) sec.outerHTML = htmlExtras();
    const barra = document.querySelector('.barra'); if (barra) barra.outerHTML = htmlBarra();
    return;
  }
  if (d.serv) {
    E.servico = E.servico === d.serv ? null : d.serv; E.extras = []; desenhar();
    if (E.servico) {
      carregarProximos();
      if (E.dia) carregarHoras();
      setTimeout(() => { const s = $('#secDia'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
    }
    return;
  }
  if (d.dia) { E.dia = d.dia; document.querySelectorAll('.dia').forEach(x => x.classList.toggle('sel', x.dataset.dia === d.dia)); carregarHoras(); return; }
  if (d.altb) { E.barbeiro = d.altb; const hh = d.alth; E.horas = [hh]; E.alt = null; E.hora = hh; desenhar(); carregarHoras().then(() => { E.hora = E.horas && E.horas.includes(hh) ? hh : null; atualizarHoras(); }); return; }
  if (d.diaprox) { E.dia = diaDe(d.diaprox); desenhar(); carregarHoras(); return; }
  if (d.hora) { E.hora = d.hora; atualizarHoras(); return; }
  if (d.vant) { el.classList.toggle('aberto'); $('#vant-' + CSS.escape(d.vant)).classList.toggle('aberta'); return; }
  if (d.plano) { assinarPlano(d.plano); return; }
  if (d.trocar) { trocar(d.trocar); return; }
  if (d.modo) { el.closest('#caixaConta').innerHTML = htmlFormLogin(d.modo, E.msgLogin); return; }
  switch (d.acao) {
    case 'confirmar': el.disabled = true; await confirmarAgendamento(); el.disabled = false; break;
    case 'assinar-ok': el.disabled = true; await confirmarPlano(d.id); break;
    case 'assinar-escolha': await escolherPagamento(d.id, el); break;
    case 'trocar-ok': el.disabled = true; await confirmarTroca(d.id); break;
    case 'login': abrirLogin(); break;
    case 'desmarcar':
      abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button>
        <h3>Desmarcar horário?</h3><p>Seu horário de <b>${esc(d.info)}</b> vai ficar livre para outro cliente. A barbearia recebe o aviso na hora.</p>
        <button class="btn btn-preto btn-largo" style="margin-top:12px" data-acao="desmarcar-ok" data-id="${esc(d.id)}"><i class="bi bi-calendar-x"></i> Sim, desmarcar</button>
        <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Manter o horário</button>`);
      break;
    case 'desmarcar-ok': {
      el.disabled = true;
      const r = await API.desmarcar(E.conta.token, d.id).catch(e => ({ erro: e.message }));
      if (r && r.sair) { salvarConta(null); fecharFolha(); abrirLogin(r.erro); break; }
      if (!r || r.erro) {
        el.disabled = false;
        if (r && r.whats) { abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Falta pouco para o horário</h3><p>${esc(r.erro)}</p>
          <a class="btn btn-wa btn-largo" style="margin-top:12px" target="_blank" rel="noopener" href="${DB.linkWa('Oi! Não vou conseguir ir no meu horário. Pode desmarcar?', E.P.whatsapp)}"><i class="bi bi-whatsapp"></i> Falar no WhatsApp</a>`); }
        else toast(r ? r.erro : 'Não deu certo. Tente de novo.');
        break;
      }
      abrirFolha(`<div class="sucesso"><div class="grande"><i class="bi bi-calendar-x"></i></div><h3>Horário desmarcado</h3>
        <p>A barbearia já foi avisada. Quando quiser, é só agendar de novo.</p>
        <button class="btn btn-ouro btn-largo" style="margin-top:12px" data-ir="agendar">Agendar outro horário</button>
        <button class="btn btn-borda btn-largo" style="margin-top:8px" data-fechar>Fechar</button></div>`);
      await atualizarPainel(); desenhar();
      break;
    }
    case 'pl-vezes': { E.vz = E.vz || {}; E.vz[d.id] = Number(d.n); const p = E.dados.planos.find(x => x.id === d.id), r = p && refAvulso(p), c = document.querySelector(`.pl-calc[data-pc="${CSS.escape(d.id)}"]`); if (r && c) c.outerHTML = calcPlano(p, r); break; }
    case 'mudar-plano': folhaUpgrade(); break;
    case 'troca-pedir': await pedirTroca(d.id, el); break;
    case 'pagar-plano': if (cartaoLigado()) escolherForma(); else abrirPix(E.painel.plano); break;
    case 'pix-barbearia': if (cartaoLigado()) folhaVoltarPix(); else { fecharFolha(); abrirPix(E.painel.plano); } break;
    case 'pix-voltar-ok': await voltarPix(el); break;
    case 'pagar-asaas': await pagarAsaas(d.forma, el); break;
    case 'pagar-asaas-cpf': {
      const cpf = String(($('#cpfCartao') || {}).value || '').replace(/\D/g, '');
      if (cpf.length !== 11) { $('#erroCpf').textContent = 'Digite os 11 números do CPF.'; break; }
      await pagarAsaas(d.forma, el, cpf); break;
    }
    case 'copiar-pix': {
      const t = $('#pixCod').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
        () => { el.innerHTML = '<i class="bi bi-check2"></i> Código copiado!'; },
        () => { const r = document.createRange(); r.selectNodeContents($('#pixCod')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Segure e copie o código'); });
      break;
    }
    case 'ja-paguei': el.disabled = true; await jaPaguei(d.nome, Number(d.preco)); break;
    case 'editar-dados': {
      const c = (E.painel && E.painel.cliente) || {};
      abrirFolha(`<button class="fechar" data-fechar aria-label="Fechar"><i class="bi bi-x"></i></button><h3>Meus dados</h3>
        <form id="formDados" novalidate><div class="erro" id="erroDados"></div>
          <div class="campo"><label for="dNasc">Aniversário</label><input id="dNasc" type="date" value="${esc(c.nascimento || '')}"></div>
          <div class="campo"><label for="dEmail">E-mail</label><input id="dEmail" type="email" inputmode="email" maxlength="120" value="${esc(c.email || '')}"></div>
          ${htmlEnd('d', c.endereco)}
          <button class="btn btn-preto btn-largo" type="submit">Salvar</button></form>`);
      break;
    }
    case 'sair': await API.sair(E.conta.token); salvarConta(null); E.painel = null; desenhar(); toast('Até a próxima!'); break;
  }
});
$('#fundoFolha').addEventListener('click', ev => { if (ev.target.id === 'fundoFolha') fecharFolha(); });
document.addEventListener('submit', ev => {
  if (ev.target.id === 'formConta') { ev.preventDefault(); enviarConta(ev.target); }
  if (ev.target.id === 'formRapido') { ev.preventDefault(); enviarRapido(ev.target); }
  if (ev.target.id === 'formDados') { ev.preventDefault(); salvarDados(ev.target); }
});
document.addEventListener('input', ev => { if (ev.target.id === 'cWa' || ev.target.id === 'rWa') { if (!/[@a-z]/i.test(ev.target.value)) ev.target.value = mascaraWa(ev.target.value); } });

/* ─────────────────────────────────────────────
   11. INÍCIO
───────────────────────────────────────────── */
(async function iniciar(){
  try {
    if (!SLUG) throw new Error('Abra o app pelo link que a sua barbearia mandou (ele leva o nome dela no final).');
    const site = API.site ? await API.site().catch(() => null) : null;     // telas ligadas pela DuoTech
    const mod = (site && site.modulos) || {};
    if (site && site.liberada === false) throw new Error('O agendamento online está pausado no momento. Fale com a barbearia pelo WhatsApp.');
    if (mod.link === false) throw new Error('O agendamento online não está disponível. Fale com a barbearia pelo WhatsApp.');
    const dados = await API.carregar();
    if (!dados) throw new Error('O agendamento online está pausado por enquanto. Para marcar seu horário, fale com a barbearia pelo WhatsApp.');
    if (dados.erro) throw new Error(dados.erro);
    E.dados = dados;
    if (API.periodos) { const per = (await API.periodos()) || {}; E.cartao = !!per.cartao;
      (dados.planos || []).forEach(p => { p.precos = (per.planos || {})[p.id] || { 1: p.preco }; }); }
    const emp = dados.empresa;
    // personalidade: o que vem do banco (ou do painel, na demonstração)
    const nomeCompleto = String(emp.nome || '');
    const m = nomeCompleto.match(/^(.*?)\s+(Barbearia|Barber\s*Shop|Barbershop)$/i);
    const jaDiz = /barbearia|barber/i.test(nomeCompleto);             // "Barbearia do Zeca" não repete "Barbearia"
    E.P = {
      nome: m ? m[1] : nomeCompleto, tipo: m ? m[2] : (jaDiz ? '' : 'Barbearia'),
      slogan: emp.slogan, boas_vindas: emp.boas_vindas, tom_voz: emp.tom_voz || 'descontraido',
      clube_nome: emp.clube_nome || 'Clube de pontos', especialidade: emp.especialidade,
      cor: emp.cor_principal || '#C9A84C', whatsapp: emp.whatsapp || CONFIG.BARBEARIA_WA,
      instagram: emp.instagram, endereco: emp.endereco,
      logo: emp.logo_url || (CONFIG.MODO_DEMO ? lerLogo() : '') || CONFIG.LOGO || '',
      simbolo: CONFIG.SIMBOLO || '',
    };
    E.F = FALAS[E.P.tom_voz] || FALAS.descontraido;
    document.documentElement.style.setProperty('--ouro', E.P.cor);
    document.title = `${nomeCompleto} · Agende seu horário`;
    // v75 (SaaS): app instalado no celular com o nome, o ícone e o endereço desta barbearia
    if (!CONFIG.EH_THIAGO && emp.logo_url && CONFIG.trocarIcone) CONFIG.trocarIcone(emp.logo_url);
    if (!CONFIG.EH_THIAGO) { try {
      const ic = emp.logo_url ? [{ src: emp.logo_url, sizes: '512x512', type: (String(emp.logo_url).match(/^data:([^;]+)/) || [])[1] || 'image/png', purpose: 'any' }] : [];
      const man = { name: nomeCompleto, short_name: nomeCompleto.slice(0, 24), start_url: CONFIG.linkPagina('agendar.html'), scope: location.origin + location.pathname.replace(/[^/]*$/, ''),
        display: 'standalone', background_color: '#0b0b0b', theme_color: '#0b0b0b', lang: 'pt-BR', icons: ic };
      const l = document.querySelector('link[rel="manifest"]');
      if (l) l.href = URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/manifest+json' }));
      const desc = document.querySelector('meta[name="description"]'); if (desc) desc.content = `Agende seu horário na ${nomeCompleto}.`;
    } catch(_){} }
    if (!dados.empresa.pontos_ativo) document.querySelector('[data-aba="clube"]').style.display = 'none';
    if (!dados.planos.length || mod.planos === false) document.querySelector('[data-aba="planos"]').style.display = 'none';
    // v112: Meu Clube (quando ligado no painel)
    E.mc = window.MEUCLUBE ? await MEUCLUBE.carregar(null) : null;
    if (E.mc && E.mc.ativo) { const ab = document.querySelector('[data-aba="clube"]'); ab.style.display = ''; ab.innerHTML = '<i class="bi bi-gem"></i>Clube'; }
    if (mod.fidelidade === false) document.querySelector('[data-aba="clube"]').style.display = 'none';
    const aba = new URLSearchParams(location.search).get('aba');
    if (['agendar','planos','clube','conta','loja'].includes(aba)) E.aba = aba;
    else if (dados.planos && dados.planos.length && mod.planos !== false) E.aba = 'planos';   // v33: a tela inicial é a dos planos
    if (mod.planos === false && E.aba === 'planos') E.aba = 'agendar';
    if (mod.fidelidade === false && E.aba === 'clube') E.aba = 'agendar';
    const qs = new URLSearchParams(location.search);
    let veioAsaas = qs.get('pago') === '1';
    try { if (sessionStorage.getItem('voltaAsaas')) { veioAsaas = true; sessionStorage.removeItem('voltaAsaas'); } } catch(_){}
    if (veioAsaas) {
      E.esperandoCartao = 6;
      if (dados.planos && dados.planos.length && mod.planos !== false) E.aba = 'planos';
      if (qs.get('pago')) { qs.delete('pago'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash); }
    }
    await atualizarPainel();
    desenhar();
    if (veioAsaas) toast('Pagamento enviado! Estamos confirmando com o Asaas…');
    carregarProximos();
  } catch(e) {
    $('#pagina').innerHTML = `<div style="padding:60px 24px;text-align:center"><h2 style="font-family:var(--letreiro);text-transform:uppercase">Ops</h2>
      <p style="color:var(--texto2);margin-top:8px">${esc(e.message)}</p></div>`;
  }
})();

})();
