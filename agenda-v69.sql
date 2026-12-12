-- ═══════════════════════════════════════════════
-- agenda-v69.sql · Thiago Prado Barbearia
-- Colar no Supabase > SQL Editor > New query > Run. Pode rodar mais de uma vez.
-- (1) Fechar atendimento com serviços extras, troca de serviço e a regra do plano pago na entrada
-- (2) Nova senha para o cliente que esqueceu
-- (3) Filtros de assinantes vencidos e a vencer nos acessos
-- ═══════════════════════════════════════════════

-- colunas novas (já podem existir)
alter table agendamentos add column if not exists extras jsonb not null default '[]'::jsonb;
alter table agendamentos add column if not exists troca_detalhe text;

-- (1) fechar atendimento
drop function if exists public.barbearia_fechar_comanda(uuid, text, numeric, numeric, jsonb);
CREATE OR REPLACE FUNCTION public.barbearia_fechar_comanda(p_agendamento uuid, p_forma text, p_desconto numeric DEFAULT 0, p_preco numeric DEFAULT NULL::numeric,
  p_produtos jsonb DEFAULT '[]'::jsonb, p_forma_extras text DEFAULT NULL, p_troca text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_a agendamentos; v_cx uuid; v_res jsonb; v_valor numeric; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mes text := to_char((now() at time zone 'America/Sao_Paulo'), 'YYYY-MM');
  v_it jsonb; v_prod produtos; v_qtd numeric; v_pu numeric; v_total_prod numeric := 0; v_pct numeric;
  v_uso planos_cliente_usos; v_limite int; v_dinheiro boolean; v_tol int; v_vencido boolean;
  v_extras numeric := 0; v_extras_nome text; v_cobra_extra boolean := false; v_forma_prod text; v_cli text;
begin
  select * into v_a from agendamentos where id = p_agendamento;
  if v_a.id is null or not acesso_empresa(v_a.empresa_id) then raise exception 'Sem acesso'; end if;
  select nome into v_cli from clientes where id = v_a.cliente_id;
  v_dinheiro := p_forma in ('dinheiro','pix','cartao_credito','cartao_debito');
  select coalesce(sum(coalesce((e->>'preco')::numeric,0)),0), string_agg(e->>'nome', ' + ') into v_extras, v_extras_nome
    from jsonb_array_elements(coalesce(v_a.extras,'[]'::jsonb)) e;
  if p_forma in ('plano','cortesia','troca') and v_extras > 0 then
    if coalesce(p_forma_extras,'') not in ('dinheiro','pix','cartao_credito','cartao_debito') then
      return jsonb_build_object('erro', 'Escolha como o cliente vai pagar os serviços extras (' || v_extras_nome || ').');
    end if;
    v_cobra_extra := true;
  end if;
  if p_forma = 'troca' and coalesce(trim(p_troca),'') = '' then
    return jsonb_build_object('erro', 'Descreva a troca (o que o cliente deu em troca do serviço).');
  end if;
  select id into v_cx from caixas where empresa_id = v_a.empresa_id and fechado_em is null;
  if v_cx is null and (v_dinheiro or v_cobra_extra or jsonb_array_length(coalesce(p_produtos, '[]'::jsonb)) > 0) then
    return jsonb_build_object('erro', 'Abra o caixa antes de receber.');
  end if;

  if p_forma = 'plano' then
    select u.* into v_uso from planos_cliente_usos u
     where u.empresa_id = v_a.empresa_id and u.cliente_id = v_a.cliente_id and u.status = 'ativo'
     order by u.criado_em desc limit 1 for update;
    if v_uso.id is null then return jsonb_build_object('erro', 'Este cliente não tem plano ativo.'); end if;
    -- regra: plano pago à mão (Pix/balcão) é pago NA ENTRADA do período: venceu, só usa depois de pagar.
    -- Cartão automático (Asaas) mantém a tolerância de Ajustes, porque o Asaas tenta cobrar de novo.
    if coalesce(v_uso.cobranca,'') = 'asaas' then
      v_tol := coalesce((_ajustes(v_a.empresa_id)).tolerancia_plano, 0);
      v_vencido := v_uso.proximo_vencimento is not null and v_uso.proximo_vencimento + v_tol < v_hoje;
    else
      v_vencido := v_uso.proximo_vencimento is not null and v_uso.proximo_vencimento <= v_hoje;
    end if;
    if v_vencido then
      return jsonb_build_object('erro', 'A mensalidade do plano venceu em ' || to_char(v_uso.proximo_vencimento, 'DD/MM')
        || ' e ainda não foi paga. O plano é pago no começo do período: receba a mensalidade no Clube Gold antes do atendimento, ou feche com outra forma de pagamento.');
    end if;
    select cortes_mes into v_limite from planos_cliente where id = v_uso.plano_id;
    if v_uso.mes_referencia is distinct from v_mes then
      update planos_cliente_usos set cortes_usados_mes = 0, mes_referencia = v_mes where id = v_uso.id;
      v_uso.cortes_usados_mes := 0;
    end if;
    if v_limite is not null and v_limite > 0 and v_uso.cortes_usados_mes >= v_limite then
      return jsonb_build_object('erro', 'O plano já usou todos os atendimentos deste mês (' || v_limite || ').');
    end if;
  end if;

  v_res := barbearia_fechar_atendimento(p_agendamento, p_forma, p_desconto, p_preco);
  if v_res ? 'erro' then return v_res; end if;
  v_valor := coalesce((v_res->>'valor')::numeric, 0);
  select comissao_pct into v_pct from profissionais where id = v_a.barbeiro_id;

  if p_forma = 'plano' then
    update planos_cliente_usos set cortes_usados_mes = cortes_usados_mes + 1, mes_referencia = v_mes where id = v_uso.id;
    update agendamentos set plano_cliente_id = v_uso.id where id = v_a.id;
  end if;
  if p_forma = 'troca' then
    update agendamentos set troca_detalhe = trim(p_troca) where id = v_a.id;
    insert into crm_notas (empresa_id, cliente_id, texto, autor)
    values (v_a.empresa_id, v_a.cliente_id, 'Troca de serviço em ' || to_char(v_hoje,'DD/MM/YYYY') || ' (' || v_a.servico_nome || '): ' || trim(p_troca), 'Agenda');
  end if;

  if v_dinheiro and v_valor > 0 then
    insert into caixa_movimentos (empresa_id, caixa_id, tipo, categoria, descricao, valor, forma, agendamento_id, criado_por)
    values (v_a.empresa_id, v_cx, 'entrada', 'Atendimento', v_a.servico_nome || ' — ' || coalesce(v_cli, 'Cliente'), v_valor, p_forma, v_a.id, auth.uid());
  end if;

  if v_cobra_extra then
    insert into financeiro (empresa_id, tipo, categoria, descricao, valor, forma, data, pago, barbeiro_id, comissao_valor, agendamento_id)
    values (v_a.empresa_id, 'entrada', 'Atendimento', 'Extra: ' || v_extras_nome || ' — ' || coalesce(v_cli, 'Cliente'),
            v_extras, p_forma_extras, v_hoje, true, v_a.barbeiro_id, round(v_extras * coalesce(v_pct, 0) / 100, 2), v_a.id);
    insert into caixa_movimentos (empresa_id, caixa_id, tipo, categoria, descricao, valor, forma, agendamento_id, criado_por)
    values (v_a.empresa_id, v_cx, 'entrada', 'Atendimento', 'Extra: ' || v_extras_nome || ' — ' || coalesce(v_cli, 'Cliente'), v_extras, p_forma_extras, v_a.id, auth.uid());
    v_valor := v_valor + v_extras;
  end if;

  if v_dinheiro then v_forma_prod := p_forma;
  elsif v_cobra_extra then v_forma_prod := p_forma_extras;
  else v_forma_prod := 'dinheiro'; end if;
  for v_it in select * from jsonb_array_elements(coalesce(p_produtos, '[]'::jsonb)) loop
    select * into v_prod from produtos where id = (v_it->>'id')::uuid and empresa_id = v_a.empresa_id for update;
    if v_prod.id is null then continue; end if;
    v_qtd := greatest(coalesce((v_it->>'qtd')::numeric, 1), 1);
    v_pu  := greatest(coalesce((v_it->>'preco')::numeric, v_prod.preco_venda, 0), 0);
    update produtos set estoque_atual = greatest(coalesce(estoque_atual, 0) - v_qtd, 0) where id = v_prod.id;
    if v_pu * v_qtd > 0 then
      insert into financeiro (empresa_id, tipo, categoria, descricao, valor, forma, data, pago, barbeiro_id, comissao_valor, agendamento_id)
      values (v_a.empresa_id, 'entrada', 'Produto', v_prod.nome || (case when v_qtd > 1 then ' x' || v_qtd else '' end),
              v_pu * v_qtd, v_forma_prod, v_hoje, true, v_a.barbeiro_id, round(v_pu * v_qtd * coalesce(v_pct, 0) / 100, 2), v_a.id);
      insert into caixa_movimentos (empresa_id, caixa_id, tipo, categoria, descricao, valor, forma, agendamento_id, criado_por)
      values (v_a.empresa_id, v_cx, 'entrada', 'Produto', v_prod.nome, v_pu * v_qtd, v_forma_prod, v_a.id, auth.uid());
      v_total_prod := v_total_prod + v_pu * v_qtd;
    end if;
  end loop;

  return v_res || jsonb_build_object('valor', v_valor, 'produtos', v_total_prod, 'total', v_valor + v_total_prod);
end $function$;
grant execute on function public.barbearia_fechar_comanda(uuid, text, numeric, numeric, jsonb, text, text) to authenticated;

-- (2) nova senha para o cliente que esqueceu (gera ou usa a que a recepção digitar)
create or replace function public.cliente_nova_senha(p_cliente uuid, p_senha text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_eid uuid := _eid_crm(); v_c clientes; v_s text := nullif(trim(coalesce(p_senha,'')), '');
begin
  select * into v_c from clientes where id = p_cliente and empresa_id = v_eid and excluido_em is null;
  if v_c.id is null then return jsonb_build_object('erro', 'Cliente não encontrado.'); end if;
  if length(_fone(coalesce(v_c.whatsapp, ''))) not in (10, 11) then
    return jsonb_build_object('erro', 'Esse cliente está sem WhatsApp válido. O login dele é o WhatsApp: corrija o número na ficha.'); end if;
  if v_s is not null and length(v_s) < 4 then return jsonb_build_object('erro', 'A senha precisa ter pelo menos 4 caracteres.'); end if;
  v_s := coalesce(v_s, _senha_provisoria());
  update clientes set senha_hash = crypt(v_s, gen_salt('bf')), tentativas = 0, bloqueado_ate = null where id = v_c.id;
  delete from cliente_sessoes where cliente_id = v_c.id;
  insert into cliente_acesso_inicial (cliente_id, empresa_id, senha) values (v_c.id, v_eid, v_s)
    on conflict (cliente_id) do update set senha = excluded.senha, gerada_em = now(), enviada_em = null, entrou_em = null;
  return jsonb_build_object('ok', true, 'senha', v_s, 'whatsapp', v_c.whatsapp, 'nome', v_c.nome);
end $f$;
revoke all on function public.cliente_nova_senha(uuid, text) from public, anon;
grant execute on function public.cliente_nova_senha(uuid, text) to authenticated;

-- (3a) Acessos dos clientes: vencimento do plano de cada cliente
CREATE OR REPLACE FUNCTION public._acessos_corpo(v_eid uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  return jsonb_build_object(
    'resumo', (select jsonb_build_object(
        'clientes', count(*),
        'entraram', count(*) filter (where primeiro_acesso_em is not null),
        'ultimos7', count(*) filter (where ultimo_acesso_em > now() - interval '7 days'),
        'assinantes', count(*) filter (where exists (select 1 from planos_cliente_usos u where u.cliente_id = c.id and u.status = 'ativo')),
        'assinantes_entraram', count(*) filter (where primeiro_acesso_em is not null and exists (select 1 from planos_cliente_usos u where u.cliente_id = c.id and u.status = 'ativo')))
      from clientes c where c.empresa_id = v_eid and c.excluido_em is null),
    'agendamentos_link', (select jsonb_build_object(
        'total', count(*), 'confirmaram', count(*) filter (where confirmado_cliente_em is not null),
        'desmarcaram', count(*) filter (where cancelado_link_em is not null),
        'aguardando', count(*) filter (where confirmado_cliente_em is null and cancelado_link_em is null and status = 'agendado' and inicio > now()))
      from agendamentos where empresa_id = v_eid and origem = 'link' and inicio > now() - interval '60 days'),
    'clientes', coalesce((select jsonb_agg(x order by (x->>'ultimo') desc nulls last, lower(x->>'nome')) from (
        select jsonb_build_object('id', c.id, 'nome', c.nome, 'whatsapp', c.whatsapp, 'tem_conta', c.senha_hash is not null,
          'primeiro', c.primeiro_acesso_em, 'ultimo', c.ultimo_acesso_em, 'acessos', c.acessos, 'origem', c.origem,
          'plano', pl.nome, 'venc', pl.venc, 'cobranca', pl.cobranca,
          'agend_link', (select count(*) from agendamentos a where a.cliente_id = c.id and a.origem = 'link')) x
        from clientes c
        left join lateral (select p.nome, u.proximo_vencimento venc, u.cobranca from planos_cliente_usos u join planos_cliente p on p.id = u.plano_id
                            where u.cliente_id = c.id and u.status = 'ativo' order by u.criado_em desc limit 1) pl on true
        where c.empresa_id = v_eid and c.excluido_em is null
        limit 5000) t), '[]'::jsonb),
    'agendamentos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'cliente', coalesce(c.nome, 'Cliente'), 'whatsapp', c.whatsapp,
          'servico', a.servico_nome, 'barbeiro', b.nome, 'inicio', a.inicio, 'status', a.status, 'criado_em', a.criado_em,
          'confirmou', a.confirmado_cliente_em, 'desmarcou', a.cancelado_link_em) order by a.criado_em desc)
        from (select * from agendamentos where empresa_id = v_eid and origem = 'link' and inicio > now() - interval '60 days' order by criado_em desc limit 200) a
        left join clientes c on c.id = a.cliente_id left join profissionais b on b.id = a.barbeiro_id), '[]'::jsonb));
end $function$;

-- (3b) CRM > Acessos: filtros "Plano vencido" e "Vence em 7 dias"
CREATE OR REPLACE FUNCTION public.crm_acessos(p_busca text DEFAULT NULL::text, p_status text DEFAULT 'todos'::text, p_limite integer DEFAULT 60, p_grupo text DEFAULT 'todos'::text, p_dia text DEFAULT 'todos'::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_eid uuid := _eid_crm(); v_dig text := regexp_replace(coalesce(p_busca, ''), '\D', '', 'g');
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  return jsonb_build_object(
    'resumo', jsonb_build_object(
      'gerados', (select count(*) from cliente_acesso_inicial where empresa_id = v_eid),
      'nao_enviados', (select count(*) from cliente_acesso_inicial where empresa_id = v_eid and enviada_em is null and entrou_em is null),
      'enviados', (select count(*) from cliente_acesso_inicial where empresa_id = v_eid and enviada_em is not null and entrou_em is null),
      'entraram', (select count(*) from cliente_acesso_inicial where empresa_id = v_eid and entrou_em is not null),
      'com_horario', (select count(*) from cliente_acesso_inicial a where a.empresa_id = v_eid and a.entrou_em is null and exists (select 1 from agendamentos g where g.cliente_id = a.cliente_id and g.inicio > now() and g.status in ('agendado','confirmado'))),
      'horario_nao_enviado', (select count(*) from cliente_acesso_inicial a where a.empresa_id = v_eid and a.entrou_em is null and a.enviada_em is null and exists (select 1 from agendamentos g where g.cliente_id = a.cliente_id and g.inicio > now() and g.status in ('agendado','confirmado'))),
      'vencidos', (select count(*) from planos_cliente_usos u where u.empresa_id = v_eid and u.status = 'ativo' and u.proximo_vencimento < v_hoje),
      'a_vencer', (select count(*) from planos_cliente_usos u where u.empresa_id = v_eid and u.status = 'ativo' and u.proximo_vencimento between v_hoje and v_hoje + 7),
      'a_gerar', (select count(*) from clientes c where c.empresa_id = v_eid and c.senha_hash is null and c.excluido_em is null and c.whatsapp is not null and length(_fone(c.whatsapp)) in (10, 11)),
      'sem_zap', (select count(*) from clientes c where c.empresa_id = v_eid and c.excluido_em is null and c.senha_hash is null and (c.whatsapp is null or length(_fone(c.whatsapp)) not in (10, 11)))),
    'itens', coalesce((select jsonb_agg(to_jsonb(y) order by y.ordem1, y.ordem2 nulls last, y.nome) from (
      select x.*, case when p_grupo = 'horario' or p_dia <> 'todos' then 0 when x.tem_plano then 0 else 1 end as ordem1,
             case when p_grupo in ('vencidos','a_vencer') then x.venc::timestamptz else x.proximo_inicio end as ordem2 from (
        select c.id, c.nome, c.whatsapp, case when a.entrou_em is null then a.senha end as senha, a.enviada_em, a.entrou_em, c.primeiro_acesso_em,
          (pl.venc is not null or pl.ativo) as tem_plano, pl.nome as plano, pl.venc, pl.cobranca,
          h.inicio as proximo_inicio, h.servico as proximo_servico, h.barbeiro as proximo_barbeiro, (h.inicio is not null) as tem_horario
        from clientes c
        left join cliente_acesso_inicial a on a.cliente_id = c.id
        left join lateral (select true ativo, p.nome, u.proximo_vencimento venc, u.cobranca from planos_cliente_usos u join planos_cliente p on p.id = u.plano_id
                            where u.cliente_id = c.id and u.status = 'ativo' order by u.criado_em desc limit 1) pl on true
        left join lateral (
          select g.inicio, s.nome as servico, pr.nome as barbeiro
            from agendamentos g left join servicos s on s.id = g.servico_id left join profissionais pr on pr.id = g.barbeiro_id
           where g.cliente_id = c.id and g.inicio > now() and g.status in ('agendado','confirmado')
           order by g.inicio limit 1) h on true
        where c.empresa_id = v_eid and c.excluido_em is null
          and (a.cliente_id is not null or p_grupo in ('vencidos','a_vencer'))
          and (coalesce(trim(p_busca), '') = '' or c.nome ilike '%' || trim(p_busca) || '%' or (v_dig <> '' and c.whatsapp like '%' || v_dig || '%'))
      ) x
      where case coalesce(p_status, 'todos')
              when 'nao_enviado' then x.enviada_em is null and x.entrou_em is null and x.senha is not null
              when 'enviado' then x.enviada_em is not null and x.entrou_em is null
              when 'entrou' then x.entrou_em is not null
              else true end
        and case coalesce(p_grupo, 'todos')
              when 'assinantes' then x.tem_plano
              when 'horario' then x.tem_horario
              when 'vencidos' then x.venc < v_hoje
              when 'a_vencer' then x.venc between v_hoje and v_hoje + 7
              else true end
        and case coalesce(p_dia, 'todos')
              when 'hoje' then (x.proximo_inicio at time zone 'America/Sao_Paulo')::date = v_hoje
              when 'amanha' then (x.proximo_inicio at time zone 'America/Sao_Paulo')::date = v_hoje + 1
              when 'semana' then (x.proximo_inicio at time zone 'America/Sao_Paulo')::date between v_hoje and v_hoje + 6
              else true end
      order by ordem1, ordem2 nulls last, nome limit greatest(1, least(coalesce(p_limite, 60), 500))) y), '[]'::jsonb));
end $function$;
