# Segurança do DuoTech Barber · revisão de 12/12/2026

Revisei o banco de verdade (projeto duotech-barber, **só leitura**), as 9 funções do servidor (Edge Functions), o painel e o app do cliente.
As correções estão em `v113_seguranca_backup.sql` e nos arquivos do painel. Foram testadas numa cópia local do banco.

## Resumo

| Situação | Quantos |
|---|---|
| Problema sério corrigido | 2 |
| Ajustes de proteção corrigidos | 5 |
| Conferido e está certo | 12 itens |
| Fica para depois (risco baixo) | 6 |

## Corrigido nesta versão

### Sério
1. **O login de barbeiro podia mudar os dados da barbearia, inclusive a chave Pix.**
   A regra da tabela `empresas` deixava qualquer login da barbearia editar, inclusive os 3 logins de barbeiro.
   Um barbeiro podia trocar a chave Pix pela dele, e as cobranças dos clientes iam para a conta dele.
   Agora só o administrador edita. Testado: com a regra antiga o barbeiro trocava o Pix, e com a nova não troca.
2. **Uma função interna podia ser chamada sem login.**
   `_plano_permuta` cria um plano "Permuta" (desligado) em qualquer barbearia e podia ser chamada por qualquer pessoa na internet.
   Agora só funciona por dentro, quando a permuta é criada no painel.

### Proteções a mais
3. `barbearia_fechar_comanda` já conferia o login por dentro. Agora também não aceita chamada de quem não entrou.
4. Saiu o direito de "esvaziar tabela" (TRUNCATE) dos usuários `anon` e `authenticated` nas 68 tabelas, e também nas tabelas que forem criadas no futuro.
5. Três funções auxiliares ganharam caminho de busca fixo. É o aviso amarelo do Supabase "function_search_path_mutable".
6. **Painel:** três listas de serviços (novo agendamento, venda no balcão e fila) mostravam o nome sem proteção.
   Corrigido. O teste automático coloca código malicioso nos nomes de clientes, serviços, recados etc. e abre as 65 telas e o app do cliente. Resultado: nenhum código rodou.
7. **Painel e app:** a biblioteca do Supabase vinha sempre na "última versão 2.x". Agora vem numa versão fixa, a 2.119.2, para uma atualização de fora não entrar sozinha.

## Conferido e está certo
- **Proteção das tabelas:**
  - todas as tabelas têm a proteção por barbearia (RLS) ligada, e nenhuma regra deixa tudo aberto;
  - quem não entrou não lê nem grava nenhuma tabela direto;
  - fora a tabela `empresas` (corrigida acima), o barbeiro não mexe direto em nenhuma tabela: só usa as funções do painel dele, que mostram só a agenda e os ganhos dele.
- **Funções do banco:** todas as funções com poder de dono têm o caminho de busca fixo. As 70 que o app do cliente usa sem login conferem o código do cliente por dentro.
- **Login do cliente:**
  - a senha é guardada com criptografia (bcrypt);
  - depois de 5 erros a conta trava por 15 minutos, e a trava dobra a cada nova rodada;
  - não dá para "roubar" um cadastro com o telefone de outra pessoa;
  - a sessão é guardada só como código embaralhado.
- **Senha do financeiro:** é guardada com criptografia e 5 erros fazem esperar 5 minutos.
- **Funções do servidor:** cada uma confere quem está chamando.
  - Asaas e lote do Asaas: login do painel ou código do cliente.
  - Aviso do Asaas: código secreto comparado de forma segura.
  - Barbeiros: só o administrador.
  - Plataforma: só a DuoTech.
  - IA: login e limite de uso.
  - Aula: código do aluno.
- **Chaves:**
  - nenhuma senha ou chave secreta está no código;
  - o painel só tem a chave pública do Supabase;
  - a chave do Asaas fica só nos segredos das funções do Supabase.
- **Fotos e aulas:**
  - a pasta de fotos é pública, mas cada barbearia só grava na própria;
  - a pasta das aulas é fechada e só o administrador grava.
- **Códigos de vale, convite e troca:** têm 6 caracteres de 32 possíveis, cerca de 1 bilhão de combinações.
- **Scripts de fora:** o gerador de QR Code tem selo de integridade, e os ícones vêm numa versão fixa.
- **Avisos no celular:** o service worker não guarda páginas e só mostra os avisos.

## Fica para depois (risco baixo)
1. **Proteção contra senhas vazadas** está desligada no login do painel. Ligar em Supabase → Authentication → Sign In / Providers → Email → "Prevent use of leaked passwords". Esse recurso pode exigir o plano Pro.
2. **Senha provisória dos clientes:** 499 clientes que ainda não entraram no app têm a senha provisória guardada sem criptografia, para o painel poder reenviar.
   A tabela é fechada: ninguém lê direto, só a função do administrador.
   Melhorar depois: apagar a senha provisória quando o cliente entrar. Isso já acontece com quem entrou: 0 senhas guardadas.
3. **Função Asaas:** as ações do painel aceitam qualquer login da barbearia, inclusive o de barbeiro. Elas não mostram dados de clientes, mas o certo é aceitar só o administrador.
   Precisa publicar a função de novo, então não mexi.
4. **Função "avisar"** não pede login. Ela só processa a fila de avisos, então o pior caso é alguém forçar o envio adiantado.
5. **Cadastro de barbearia nova:** o limite é de 10 cadastros a cada 10 minutos para o sistema todo. Um robô pode travar cadastros de verdade nesse tempo. Pôr um captcha quando abrir para o público.
6. Duas extensões (`btree_gist` e `pg_net`) estão na pasta `public`. Mover pode quebrar a agenda, por isso ficam onde estão.

## Backup do sistema (novo)
- Fica em **Configurações → Backup do sistema** e pede a senha do financeiro. Só o dono baixa: barbeiro recebe "Só o administrador".
- **Baixar backup completo:** um arquivo `.json` com todas as tabelas da barbearia, entre elas:
  - clientes e agenda;
  - financeiro e caixa;
  - planos e Meu Clube;
  - vales e estoque;
  - CRM, equipe e configurações.

  O arquivo é montado de 1000 em 1000 linhas e mostra o andamento.
- **Nunca entra no arquivo:**
  - senhas, sessões e códigos de acesso;
  - a senha do financeiro;
  - as chaves do Mercado Pago e do Asaas;
  - os avisos de celular;
  - a nota interna da DuoTech.
- Também baixa **Clientes** e **Financeiro** em planilha (abre no Excel).
- **Conferir um arquivo:** mostra de quando é o backup e quantos registros tem. A conferência acontece só no aparelho, nada é enviado.
- A tela mostra os últimos 5 backups e avisa quando o último tem mais de 30 dias.
- Para voltar um backup, a DuoTech restaura a partir do arquivo.
- **Supabase:** no plano gratuito não há cópia automática para restaurar. No Pro há cópia diária dos últimos 7 dias. Por isso vale baixar o backup do painel toda semana.

## Como aplicar
1. Supabase → SQL Editor do projeto **duotech-barber**. Confira no topo que é esse projeto.
2. Rode `v113_seguranca_backup.sql`. Pode rodar mais de uma vez e em qualquer ordem com o v109 e o v112.
3. Suba o zip no Cloudflare e aperte Ctrl+Shift+R uma vez.
