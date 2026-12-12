/* ═══════════════════════════════════════════════
   mensagens-deus.js · Mensagem de Deus para o cliente
   Aparece quando o cliente agenda e vai junto na mensagem de confirmação.
   Textos escritos pela DuoTech, inspirados nas passagens indicadas.
   Para trocar ou acrescentar, edite a lista abaixo.
═══════════════════════════════════════════════ */
(function(){
'use strict';
const LISTA = [
  { tema: 'Incentivo', ref: 'Deuteronômio 31:8', texto: 'Que este horário seja um respiro na sua semana. Deus vai à sua frente em cada passo e não deixa você sozinho.' },
  { tema: 'Força', ref: 'Isaías 40:31', texto: 'Se o cansaço apertou, lembre: quem espera no Senhor ganha forças novas para continuar.' },
  { tema: 'Cuidado', ref: '1 Pedro 5:7', texto: 'Entregue a Deus o que está pesando. Ele cuida de você com carinho de Pai.' },
  { tema: 'Conforto', ref: 'Salmos 34:18', texto: 'Deus está perto de quem está com o coração cansado ou ferido. Você não está sozinho hoje.' },
  { tema: 'Coragem', ref: 'Josué 1:9', texto: 'Coragem! Aonde você for, Deus vai junto.' },
  { tema: 'Gratidão', ref: 'Lamentações 3:22-23', texto: 'Cada dia é um presente. O amor de Deus se renova toda manhã, inclusive hoje.' },
  { tema: 'Esperança', ref: 'Jeremias 29:11', texto: 'Deus tem planos de paz e de futuro para a sua vida. Confie no tempo d’Ele.' },
  { tema: 'Paz', ref: 'Filipenses 4:6-7', texto: 'Não precisa carregar tudo sozinho. Leve suas preocupações a Deus e receba a paz que acalma o coração.' },
  { tema: 'Cuidado', ref: 'Salmos 23:1', texto: 'O Senhor cuida de você como um bom pastor. O que você realmente precisa, Ele providencia.' },
  { tema: 'Valor', ref: 'Salmos 139:14', texto: 'Você foi feito de um jeito único e especial. Cuidar de si também é uma forma de agradecer a Deus.' },
  { tema: 'Descanso', ref: 'Mateus 11:28', texto: 'Jesus convida quem está cansado a descansar n’Ele. Que você encontre alívio hoje.' },
  { tema: 'Esperança', ref: 'Romanos 8:28', texto: 'Mesmo quando não dá para entender, Deus está trabalhando tudo para o seu bem.' },
  { tema: 'Renovo', ref: '2 Coríntios 5:17', texto: 'Visual novo, ânimo novo. Em Cristo, sempre dá para recomeçar.' },
  { tema: 'Alegria', ref: 'Neemias 8:10', texto: 'A alegria que vem do Senhor é a sua força. Que ela seja maior que qualquer preocupação hoje.' },
  { tema: 'Proteção', ref: 'Salmos 46:1', texto: 'Deus é o seu abrigo e a sua fortaleza, ajuda certa em qualquer aperto.' },
  { tema: 'Fé', ref: 'Filipenses 4:13', texto: 'Com a força que vem de Cristo, você consegue enfrentar o que vier. Siga firme!' },
  { tema: 'Amor', ref: 'Romanos 8:38-39', texto: 'Nada separa você do amor de Deus: nem o dia ruim, nem o erro de ontem.' },
  { tema: 'Paz', ref: 'João 14:27', texto: 'Jesus oferece uma paz que o mundo não consegue dar. Receba essa paz hoje.' },
  { tema: 'Sabedoria', ref: 'Tiago 1:5', texto: 'Tem uma decisão para tomar? Peça sabedoria a Deus: Ele dá com generosidade.' },
  { tema: 'Bênção', ref: 'Números 6:24-26', texto: 'Que Deus abençoe e guarde você e a sua casa, e encha seus dias de paz.' },
  { tema: 'Trabalho', ref: 'Provérbios 16:3', texto: 'Entregue seus planos nas mãos de Deus. Ele firma cada passo de quem confia n’Ele.' },
  { tema: 'Propósito', ref: 'Mateus 5:16', texto: 'Você é luz por onde passa. Que as pessoas vejam o bem em você e glorifiquem a Deus.' },
  { tema: 'Coragem', ref: 'Isaías 41:13', texto: 'Não tenha medo: Deus segura a sua mão e diz “eu te ajudo”.' },
  { tema: 'Alegria', ref: 'Salmos 118:24', texto: 'Hoje é um dia que o Senhor fez. Que seja de alegria para você!' },
];
function sortear(semente){
  let i;
  if (semente) { let h = 0; for (const c of String(semente)) h = (h * 31 + c.charCodeAt(0)) >>> 0; i = h % LISTA.length; }
  else {
    let ult = -1; try { ult = Number(localStorage.getItem('tp_msg_deus')); } catch(_){}
    do { i = Math.floor(Math.random() * LISTA.length); } while (i === ult && LISTA.length > 1);
    try { localStorage.setItem('tp_msg_deus', i); } catch(_){}
  }
  return LISTA[i];
}
const texto = m => `✨ ${m.texto} (${m.ref})`;
const html = (m, esc) => `<div class="msg-deus"><span><i class="bi bi-brightness-high"></i> Uma palavra para você</span><p>${esc(m.texto)}</p><small>${esc(m.ref)}</small></div>`;
window.MENSAGEM_DEUS = { LISTA, sortear, texto, html };
})();
