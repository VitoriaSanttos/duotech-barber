/* ═══════════════════════════════════════════════
   DuoTech Barber v3 · config.js
   APENAS chave pública (anon). Nunca coloque
   service_role, sb_secret ou $aact_ aqui.
═══════════════════════════════════════════════ */

window.CONFIG = {
  /* ── Supabase ── cole a URL e a chave ANON do seu projeto */
  SUPABASE_URL: 'https://pdratfjeoickgaoytwox.supabase.co',   // projeto duotech-barber
  SUPABASE_ANON: 'sb_publishable_ITBvbXfvuA9cDLdylILhYQ_iQuIvaM6', // chave PÚBLICA: pode ficar no app

  /* ── Barbearia ──
     v75 (SaaS): o mesmo sistema atende várias barbearias. Qual barbearia é decide o bloco
     "Qual barbearia?" logo abaixo (domínio próprio, ?b=slug ou a última usada neste aparelho).
     Os dados abaixo são só os da Thiago Prado (usados quando a barbearia é ela). */
  BARBEARIA_NOME: 'Thiago Prado Barbearia',
  BARBEARIA_SLUG: 'thiagoprado',
  /* Logo da barbearia (versão clara, para fundo preto) e o símbolo sem o nome */
  LOGO:           'img/logo-branca.png',
  COR:            '#c9a84c',
  SIMBOLO:        'img/simbolo-branca.png',
  BARBEARIA_WA:   '5516982244363',  // número do WhatsApp da barbearia: 55 + DDD + número, só dígitos


  /* ── Google: link de avaliação do Perfil da Empresa (ex.: https://g.page/r/XXXX/review).
        Vazio = o botão "Avaliar no Google" não aparece no app nem no link da bio. ── */
  GOOGLE_AVALIACAO: '',

  /* ── O que é do jeito desta barbearia (app do cliente) ── */
  EXTRAS: { protese: true, visagismo: true, cursos: true, produtos: true },
  CURSOS: [
    { nome: 'Workshop de Prótese Capilar', desc: 'Da avaliação à aplicação e manutenção, com prática.' },
    { nome: 'Visagismo para barbeiros', desc: 'Como indicar o corte e a barba certos para cada rosto.' },
    { nome: 'Mentoria individual', desc: 'Um dia acompanhando a rotina do Thiago na barbearia.', quando: 'Data a combinar' },
  ],

  /* ── Asaas (pagamento de sinal) ── */
  /* A chave Asaas fica SOMENTE em Supabase → Edge Functions → Secrets */
  /* Aqui só o endpoint público do webhook (se usar) */
  ASAAS_WEBHOOK_PATH: '/functions/v1/asaas-webhook',
};

/* ═══ Qual barbearia? (v75 · SaaS) ═══════════════════════════════
   1) domínio próprio da barbearia (lista abaixo)        → ela
   2) ?b=slug no endereço (link que a barbearia divulga) → ela, e fica lembrada no aparelho
   3) a última barbearia aberta neste aparelho           → ela
   4) nada disso                                         → a padrão deste site (PADRAO)
   Barbearia nova com domínio próprio: é só acrescentar o domínio em DOMINIOS. */
(function(){
  const DOMINIOS = {
    'tp.thiagopradobarbearia.com.br': 'thiagoprado', 'thiagopradobarbearia.com.br': 'thiagoprado',
    'www.thiagopradobarbearia.com.br': 'thiagoprado', 'barber-teste.duotechsistemas.workers.dev': 'thiagoprado',
    'thiagopradoteste.duotechsistemas.workers.dev': 'thiagoprado',
  };
  const host0 = location.hostname.toLowerCase();
  const PADRAO = /thiago|barber-teste|^localhost$|^127\.0/.test(host0) ? 'thiagoprado' : '';   // site da DuoTech: sem barbearia padrão
  const THIAGO = { nome: CONFIG.BARBEARIA_NOME, logo: CONFIG.LOGO, simbolo: CONFIG.SIMBOLO, wa: CONFIG.BARBEARIA_WA, cor: CONFIG.COR, extras: CONFIG.EXTRAS, cursos: CONFIG.CURSOS };
  const limpa = v => String(v || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
  let slug = '', origem = '';
  const host = location.hostname.toLowerCase();
  if (DOMINIOS[host]) { slug = DOMINIOS[host]; origem = 'dominio'; }
  const q = limpa(new URLSearchParams(location.search).get('b'));
  if (q) { slug = q; origem = 'link'; }
  if (!slug) { try { slug = limpa(localStorage.getItem('barber_slug')); if (slug) origem = 'aparelho'; } catch(_){} }
  if (!slug) { slug = PADRAO; origem = 'padrao'; }
  try { if (slug && origem !== 'padrao') localStorage.setItem('barber_slug', slug); } catch(_){}
  CONFIG.BARBEARIA_SLUG = slug;
  CONFIG.SLUG_ORIGEM = origem;
  CONFIG.EH_THIAGO = slug === 'thiagoprado';
  if (!CONFIG.EH_THIAGO) {               // outra barbearia: nada da Thiago Prado aparece; o resto vem do banco
    Object.assign(CONFIG, { BARBEARIA_NOME: '', LOGO: '', SIMBOLO: '', BARBEARIA_WA: '', COR: '#c9a84c',
      EXTRAS: { protese: false, visagismo: false, cursos: false, produtos: false }, CURSOS: [] });
  }
  /* ícone da aba: o da Thiago Prado só no Thiago; nas outras, o da DuoTech até a logo da barbearia chegar */
  CONFIG.trocarIcone = (url) => { try {
    document.querySelectorAll('link[rel="icon"],link[rel="shortcut icon"],link[rel="apple-touch-icon"]').forEach(l => { l.href = url; });
    if (!document.querySelector('link[rel="icon"]')) { const l = document.createElement('link'); l.rel = 'icon'; l.href = url; document.head.appendChild(l); }
  } catch(_){} };
  if (!CONFIG.EH_THIAGO) CONFIG.trocarIcone('img/duotech-icone.svg');
  /* o link que vai para o cliente leva a barbearia junto quando o site é compartilhado */
  CONFIG.linkPagina = (pagina) => {
    const base = location.origin + location.pathname.replace(/[^/]*$/, '') + (pagina || 'agendar.html');
    return origem === 'dominio' ? base : base + (base.includes('?') ? '&' : '?') + 'b=' + encodeURIComponent(CONFIG.BARBEARIA_SLUG);
  };
  try { document.addEventListener('DOMContentLoaded', () => {
    const ln = document.getElementById('loginNovo'); if (ln && !CONFIG.EH_THIAGO) ln.hidden = false;
    const n = document.querySelector('.logo-nome'); if (n && !n.textContent.trim()) n.textContent = (CONFIG.BARBEARIA_NOME || '').replace(/\s+barbearia$/i, '');
  }); } catch(_){}
  /* depois do login no painel, os dados da barbearia vêm do banco (window.BARBEARIA) */
  CONFIG.usarBarbearia = (mb) => {
    if (!mb || !mb.slug) return;
    if (mb.slug !== CONFIG.BARBEARIA_SLUG) { CONFIG.BARBEARIA_SLUG = mb.slug; if (origem === 'dominio') origem = 'painel'; }
    CONFIG.EH_THIAGO = mb.slug === 'thiagoprado';
    const T = CONFIG.EH_THIAGO ? THIAGO : {};
    CONFIG.BARBEARIA_NOME = mb.nome || T.nome || 'Barbearia';
    CONFIG.LOGO = T.logo || mb.logo_url || '';
    CONFIG.SIMBOLO = T.simbolo || '';
    CONFIG.BARBEARIA_WA = mb.whatsapp ? String(mb.whatsapp).replace(/\D/g, '').replace(/^(?!55)/, '55') : (T.wa || '');
    CONFIG.COR = mb.cor_principal || T.cor || '#c9a84c';
    if (!CONFIG.EH_THIAGO) { CONFIG.EXTRAS = { protese: false, visagismo: false, cursos: false, produtos: false }; CONFIG.CURSOS = []; }
    try { localStorage.setItem('barber_slug', mb.slug); } catch(_){}
    if (!CONFIG.EH_THIAGO) CONFIG.trocarIcone(mb.logo_url || 'img/duotech-icone.svg');
    try { document.title = 'Painel · ' + CONFIG.BARBEARIA_NOME; const n = document.querySelector('.logo-nome'); if (n) n.textContent = CONFIG.BARBEARIA_NOME.replace(/\s+barbearia$/i, ''); } catch(_){}
  };
})();

/* Modo demonstração: liga sozinho enquanto o Supabase não estiver
   preenchido acima, ou quando o endereço tiver ?demo */
CONFIG.MODO_DEMO = /SEU_PROJETO|SUA_CHAVE/.test(CONFIG.SUPABASE_URL + CONFIG.SUPABASE_ANON)
  || new URLSearchParams(location.search).has('demo');

/* ── window.DB helpers ── */
window.DB = {
  sb: null, // iniciado em app.js após carregar o SDK Supabase

  esc(str){ return String(str ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) },

  moeda(v){ return 'R$ '+Number(v||0).toLocaleString('pt-BR',
    {minimumFractionDigits:2,maximumFractionDigits:2}) },

  toast(msg, tipo='info', dur=3200){
    const c = document.getElementById('toast-container')
      || Object.assign(document.body.appendChild(document.createElement('div')),
         {id:'toast-container', style:'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:6px;align-items:center'});
    const t = document.createElement('div');
    const cores = {info:'#1565c0',sucesso:'#2e7d32',erro:'#c62828',aviso:'#f57f17'};
    t.style.cssText = `background:${cores[tipo]||'#111'};color:#fff;padding:9px 18px;border-radius:20px;font-size:.82rem;font-weight:600;box-shadow:0 4px 16px rgba(0,0,0,.18);animation:fadeUp .2s ease`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(()=>t.remove(), dur);
  },

  linkWa(msg, num){ let n = String(num || CONFIG.BARBEARIA_WA || "").replace(/\D/g, ""); if (n.length === 10 || n.length === 11) n = '55' + n; return `https://wa.me/${n}?text=${encodeURIComponent(msg)}` },

  dataBR(iso){ if(!iso)return '—'; const [a,m,d]=iso.split('T')[0].split('-'); return `${d}/${m}/${a}` },

  horaBR(iso){ if(!iso)return '—'; return iso.split('T')[1]?.slice(0,5)||iso.slice(0,5) },

  hojeISO(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` },

  $(id){ return document.getElementById(id) },
  $$(sel,ctx=document){ return ctx.querySelector(sel) },
};

/* Inject CSS keyframe para toast */
const st = document.createElement('style');
st.textContent = '@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}';
document.head.appendChild(st);

