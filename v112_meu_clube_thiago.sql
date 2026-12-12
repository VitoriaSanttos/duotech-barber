-- =====================================================================
-- Meu Clube · ajustes da THIAGO PRADO BARBEARIA (rodar DEPOIS do v112_meu_clube.sql)
-- Projeto Supabase: duotech-barber (confira o nome no topo antes de rodar)
-- Pode rodar mais de uma vez. Não liga o Meu Clube sozinho: quem liga é o
-- painel (Meu Clube > Regras > Ligar), no dia do lançamento.
-- =====================================================================
do $$
declare v_eid uuid;
begin
  select id into v_eid from empresas where slug = 'thiagoprado';
  if v_eid is null then raise exception 'Barbearia thiagoprado não encontrada. Confira o projeto no topo.'; end if;

  perform _mc_garantir(v_eid);

  update empresas set clube_nome = 'Meu Clube' where id = v_eid;

  update clube_config set validade_meses = 18, meta_custo_pct = 5,
    categorias_fin = array['Plano mensal','Atendimento','Atendimento (app)','Sinal','Produto','Produtos','Pacotes','Loja'],
    regulamento = coalesce(regulamento,
'1. Os pontos valem por 18 meses a partir do dia em que foram ganhos.
2. Os pontos só entram depois que o pagamento é confirmado.
3. Atendimentos já incluídos na assinatura não geram pontos.
4. Os pontos são pessoais e não podem ser passados para outra pessoa.
5. Brindes e cortesias não geram pontos.
6. As trocas dependem do estoque e da agenda da barbearia.
7. Pagamentos estornados ou cancelados descontam os pontos ganhos com eles.
8. Os benefícios exclusivos exigem assinatura ativa e em dia.
9. Os pontos de cliente avulso e de assinante ficam em saldos separados, e cada saldo vale até vencer.')
  where empresa_id = v_eid;

  -- Platinum: planos personalizados indicados pelo Thiago (confirmar com ele)
  update planos_cliente set clube_categoria = 'platinum'
   where empresa_id = v_eid and id in ('3e08958f-4343-4e1b-99ac-5552cb0235b3',   -- Plano Rodolfo
                                       '7a2a6b2d-8e32-4c61-aed6-2f665b5047bd',   -- Pacote Lucas Rincon
                                       '3c69b591-1a53-4d4f-91c7-b5c83c09e768')   -- Plano torquatro (Henrique)
     and clube_categoria is null;
  -- Permuta (troca de serviço) não entra como assinante no clube
  update planos_cliente set clube_categoria = 'normal'
   where empresa_id = v_eid and id = 'a51bc1ad-a2fe-43de-a722-2aafda293763' and clube_categoria is null;
  -- Diamond: mensalidade a partir de R$ 500 (já vem no padrão)

  -- catálogo do Clube Normal (clientes avulsos)
  insert into recompensas (empresa_id, nome, descricao, pontos, catalogo, ordem)
  select v_eid, x.nome, x.descr, x.pts, 'avulso', x.ord
    from (values ('Sobrancelha', null, 600, 1), ('Barba', null, 900, 2), ('Corte', null, 1080, 3), ('Corte e barba', null, 2000, 4))
         as x(nome, descr, pts, ord)
   where not exists (select 1 from recompensas r where r.empresa_id = v_eid and r.catalogo = 'avulso' and lower(r.nome) = lower(x.nome));

  -- catálogo exclusivo de assinantes
  insert into recompensas (empresa_id, nome, descricao, pontos, catalogo, ordem)
  select v_eid, x.nome, x.descr, x.pts, 'assinante', x.ord
    from (values ('Pomada 70 g', 'Fox ou Classy A: mate, cera ou teia', 1200, 1),
                 ('Hidratação capilar', null, 1500, 2),
                 ('Óleo de barba', null, 1800, 3),
                 ('Leave-in Black White', null, 2000, 4),
                 ('Shampoo', null, 2400, 5),
                 ('Condicionador', null, 2400, 6),
                 ('Kit completo', 'Shampoo, condicionador e pomada', 5000, 7)) as x(nome, descr, pts, ord)
   where not exists (select 1 from recompensas r where r.empresa_id = v_eid and r.catalogo = 'assinante' and lower(r.nome) = lower(x.nome));

  -- prêmios do clube antigo saem do catálogo (os pontos dos clientes continuam)
  update recompensas set ativo = false
   where empresa_id = v_eid and catalogo = 'avulso' and nome in ('Risquinho grátis','Sobrancelha grátis','Corte grátis','Barba a vapor grátis');
end $$;

-- Para ligar já (em vez de usar o botão do painel), tire os dois traços da linha abaixo:
-- update clube_config set modo = 'meu_clube', inicio = coalesce(inicio, (now() at time zone 'America/Sao_Paulo')::date) where empresa_id = (select id from empresas where slug = 'thiagoprado');
