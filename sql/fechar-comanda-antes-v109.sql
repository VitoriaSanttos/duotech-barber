-- Cópia da função barbearia_fechar_comanda ANTES do v109 (banco real em 12/12/2026, md5 7646adb25f110d032a4d87eddccaa5d8).
-- Só rodar se precisar voltar atrás o trecho do plano da v109.
CREATE OR REPLACE FUNCTION public.barbearia_fechar_comanda(p_agendamento uuid, p_forma text, p_desconto numeric DEFAULT 0, p_preco numeric DEFAULT NULL::numeric, p_produtos jsonb DEFAULT '[]'::jsonb, p_forma_extras text DEFAULT NULL::text, p_troca text DEFAULT NULL::text, p_desconto_extras numeric DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
  v_extras := greatest(coalesce(v_extras, 0) - greatest(coalesce(p_desconto_extras, 0), 0), 0);   -- v95: desconto nos serviços extras
  if coalesce(p_desconto_extras, 0) > 0 then v_extras_nome := v_extras_nome || ' (desconto ' || to_char(p_desconto_extras, 'FM999G990D00') || ')'; end if;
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
  elsif coalesce(p_forma_extras, '') in ('dinheiro','pix','cartao_credito','cartao_debito') then v_forma_prod := p_forma_extras;   -- v96: produto de assinante pago no Pix/cartão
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
end $function$

;
