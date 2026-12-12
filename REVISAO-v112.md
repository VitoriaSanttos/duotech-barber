# Revisão da versão 112 (12/12/2026)

## Telas
64 telas abertas no modo demonstração (`index.html?demo`), no computador (1366 px) e no celular (390 px):
nenhum erro de JavaScript e nenhuma tela passando da largura.

## Banco de verdade (lido em 12/12, só leitura)
- **v109 e v112 ainda não foram aplicados.** Faltam a tabela `planos_cliente_usuarios`, as tabelas `clube_*`
  e as funções `clube_usuario`, `clube_regras_salvar`, `cliente_meu_clube` e `mc_*`.
- Todas as outras funções que o painel e o app chamam (mais de 280) já existem.
- O v111 não foi rodado (certo, ele não deve ser rodado).
- Enquanto o SQL não for aplicado:
  - a Agenda e a comanda funcionam (o código tem plano B para o banco sem a v109);
  - a tela Meu Clube avisa que falta o SQL;
  - o app continua com o clube antigo.

## Teste dos SQL numa cópia local
Cópia com a mesma estrutura das tabelas envolvidas e a função real de fechar comanda.
Ordem do LEIA-ME: v109 → v112 → Thiago.

- Os três rodam sem erro.
- No banco real existem os 4 trechos que a v109 procura dentro de `barbearia_fechar_comanda`,
  então ela vai aplicar.
- Os 4 planos do SQL do Thiago (Rodolfo, Lucas Rincon, torquatro, Permuta) existem.
  Estão marcados como inativos, o que não atrapalha.
- As categorias do caixa (Atendimento, Plano mensal, Produto, Produtos) batem com a lista do Meu Clube.

### Funcionou
- Outra pessoa usa o plano do titular, e fica no histórico do titular.
- A regra "1 atendimento a cada 7 dias" barra com a mensagem certa; no mesmo dia pode usar de novo.
- Com o Meu Clube desligado, os pontos continuam pelo jeito antigo.
- Depois de ligar:
  - a comanda gera pontos avulsos (serviço e produto);
  - a mensalidade do Platinum gera pontos ×1,2 (R$ 252 → 302) na carteira de assinante;
  - o que veio do CashBarber não gera ponto;
  - apagar o pagamento estorna os pontos.
- Trocas:
  - troca no balcão com código;
  - cliente avulso não troca prêmio de assinante;
  - cancelar devolve os pontos.
- Telas e rotina:
  - telas Resumo, Membros, Cliente e Custos;
  - rotina diária e agendamento às 9h07 UTC (6h07 de Brasília);
  - cartão do app do cliente.
- Visitante sem login não lê nenhuma tabela do clube.

### Pontos de atenção
1. ~~A v109 só podia ser rodada uma vez.~~ **Corrigido em 12/12:** agora ela pula os trechos que já foram trocados.
   - Testes: rodou 3 vezes seguidas sem erro; rodou também por cima da versão antiga já aplicada.
   - A função de fechar comanda sai idêntica (mesmo md5) à da versão original.
   - Se o texto da função tiver mudado, ela continua parando sem alterar nada.
2. Os pontos antigos do cliente avulso entram no saldo avulso do Meu Clube.
3. A tela antiga "Clube de pontos" (`v15-visao.js`) chama duas funções que não existem no banco
   (`pontos_regra_salvar`, `pontos_resgatar_balcao`). Ela é substituída pela tela Meu Clube,
   então nunca aparece.
