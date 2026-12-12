-- v109 · regras do plano por assinante + quem mais pode usar o plano
-- PROPOSTA: NÃO APLICADA. Aplicar só com o sim da Vitoria.
-- Pode rodar mais de uma vez.
-- Não muda nenhum dado de cliente: só cria colunas vazias, uma tabela nova vazia e funções.
--
-- 1) Em cada assinatura (planos_cliente_usos), três campos opcionais. Vazio = vale a regra do plano.
--    intervalo_dias   : ex. 15 = 1 atendimento a cada 15 dias (plano do Rogério "Zucão")
--    atendimentos_mes : limite de atendimentos no mês só para este assinante
--    regra_obs        : anotação livre que aparece na agenda (ex. "vem a cada 15 dias")
-- 2) Tabela planos_cliente_usuarios: outras pessoas que podem usar o plano do titular
--    (ex. o filho usa os atendimentos que o pai paga). Conta no limite do titular.
-- 3) Fechar comanda "pelo plano" usa o plano escolhido no agendamento ou na comanda
--    (campo "Qual plano"); se nada foi escolhido, acha o plano do próprio cliente ou do titular
--    que liberou essa pessoa. Usa o limite deste assinante e respeita o intervalo.
--    Quando outra pessoa usa o plano, fica anotado no histórico do titular.
--    No mesmo dia pode usar mais de uma vez (pai e filho juntos contam como a mesma visita).

alter table public.planos_cliente_usos
  add column if not exists intervalo_dias int check (intervalo_dias is null or intervalo_dias between 1 and 90),
  add column if not exists atendimentos_mes int check (atendimentos_mes is null or atendimentos_mes between 0 and 60),
  add column if not exists regra_obs text check (regra_obs is null or length(regra_obs) <= 200);

create table if not exists public.planos_cliente_usuarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  assinatura_id uuid not null references public.planos_cliente_usos(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (assinatura_id, cliente_id)
);
create index if not exists planos_cliente_usuarios_cli on public.planos_cliente_usuarios (empresa_id, cliente_id) where ativo;
alter table public.planos_cliente_usuarios enable row level security;
drop policy if exists "acesso empresa leitura" on public.planos_cliente_usuarios;
create policy "acesso empresa leitura" on public.planos_cliente_usuarios for select to authenticated using (acesso_empresa(empresa_id));
revoke all on public.planos_cliente_usuarios from anon;
revoke insert, update, delete on public.planos_cliente_usuarios from authenticated;
grant select on public.planos_cliente_usuarios to authenticated;

-- Salvar as regras deste assinante (só administrador)
create or replace function public.clube_regras_salvar(p_assinatura uuid, p_intervalo int default null,
  p_atendimentos_mes int default null, p_obs text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_u planos_cliente_usos; v_det text;
begin
  select * into v_u from planos_cliente_usos where id = p_assinatura for update;
  if v_u.id is null or not acesso_empresa(v_u.empresa_id) then raise exception 'Sem acesso'; end if;
  if not sou_admin_empresa(v_u.empresa_id) then return jsonb_build_object('erro', 'Só o administrador pode mudar as regras do plano.'); end if;
  if v_u.status not in ('ativo','aguardando_pagamento','pausado') then return jsonb_build_object('erro', 'Este plano já foi encerrado.'); end if;
  if p_intervalo is not null and (p_intervalo < 1 or p_intervalo > 90) then return jsonb_build_object('erro', 'O intervalo vai de 1 a 90 dias.'); end if;
  if p_atendimentos_mes is not null and (p_atendimentos_mes < 0 or p_atendimentos_mes > 60) then return jsonb_build_object('erro', 'O limite do mês vai de 0 a 60.'); end if;
  update planos_cliente_usos set intervalo_dias = p_intervalo, atendimentos_mes = p_atendimentos_mes,
    regra_obs = nullif(trim(coalesce(p_obs, '')), '') where id = v_u.id;
  v_det := 'intervalo ' || coalesce(p_intervalo || ' dias', 'do plano')
        || ' · limite no mês ' || coalesce(p_atendimentos_mes::text, 'do plano')
        || coalesce(' · ' || nullif(trim(coalesce(p_obs, '')), ''), '');
  perform _clube_log(v_u.id, 'Regras do assinante', v_det);
  return jsonb_build_object('ok', true);
end $$;

-- Ligar ou desligar outra pessoa no plano do titular (só administrador)
create or replace function public.clube_usuario(p_assinatura uuid, p_cliente uuid, p_ligar boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_u planos_cliente_usos; v_nome text; v_outro uuid;
begin
  select * into v_u from planos_cliente_usos where id = p_assinatura;
  if v_u.id is null or not acesso_empresa(v_u.empresa_id) then raise exception 'Sem acesso'; end if;
  if not sou_admin_empresa(v_u.empresa_id) then return jsonb_build_object('erro', 'Só o administrador pode mudar quem usa o plano.'); end if;
  select nome into v_nome from clientes where id = p_cliente and empresa_id = v_u.empresa_id and excluido_em is null;
  if v_nome is null then return jsonb_build_object('erro', 'Cliente não encontrado.'); end if;
  if p_cliente = v_u.cliente_id then return jsonb_build_object('erro', 'Esse já é o titular do plano.'); end if;
  if p_ligar then
    if v_u.status not in ('ativo','aguardando_pagamento','pausado') then return jsonb_build_object('erro', 'Este plano já foi encerrado.'); end if;
    select u.id into v_outro from planos_cliente_usos u where u.cliente_id = p_cliente and u.empresa_id = v_u.empresa_id and u.status = 'ativo' limit 1;
    if v_outro is not null then return jsonb_build_object('erro', v_nome || ' já tem plano próprio. Na agenda, o plano dele vem primeiro.'); end if;
    insert into planos_cliente_usuarios (empresa_id, assinatura_id, cliente_id) values (v_u.empresa_id, v_u.id, p_cliente)
      on conflict (assinatura_id, cliente_id) do update set ativo = true;
    perform _clube_log(v_u.id, 'Pode usar o plano', v_nome);
  else
    update planos_cliente_usuarios set ativo = false where assinatura_id = v_u.id and cliente_id = p_cliente;
    perform _clube_log(v_u.id, 'Não usa mais o plano', v_nome);
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.clube_regras_salvar(uuid, int, int, text) from public, anon;
revoke all on function public.clube_usuario(uuid, uuid, boolean) from public, anon;
grant execute on function public.clube_regras_salvar(uuid, int, int, text) to authenticated;
grant execute on function public.clube_usuario(uuid, uuid, boolean) to authenticated;

-- Detalhes do assinante agora trazem as regras e quem mais usa (o resto fica igual)
create or replace function public.clube_assinante(p_assinatura uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_u planos_cliente_usos; v_p planos_cliente;
begin
  select * into v_u from planos_cliente_usos where id = p_assinatura;
  if v_u.id is null or not acesso_empresa(v_u.empresa_id) then raise exception 'Sem acesso'; end if;
  select * into v_p from planos_cliente where id = v_u.plano_id;
  return jsonb_build_object(
    'pagamentos', coalesce((select jsonb_agg(jsonb_build_object('data', data, 'valor', valor, 'forma', forma, 'origem', origem) order by data desc)
        from financeiro where plano_uso_id = v_u.id and tipo = 'entrada' and pago), '[]'::jsonb),
    'historico', coalesce((select jsonb_agg(jsonb_build_object('quando', criado_em, 'acao', acao, 'detalhe', detalhe) order by criado_em desc)
        from clube_historico where assinatura_id = v_u.id), '[]'::jsonb),
    'visitas', coalesce((select jsonb_agg(jsonb_build_object('dia', (inicio at time zone 'America/Sao_Paulo')::date, 'servico', servico_nome,
        'plano', forma_pagamento = 'plano', 'quem', quem) order by inicio desc)
        from (select g.*, case when g.cliente_id = v_u.cliente_id then null else c.nome end quem
                from agendamentos g left join clientes c on c.id = g.cliente_id
               where g.status = 'concluido' and (g.cliente_id = v_u.cliente_id or g.plano_cliente_id = v_u.id)
               order by g.inicio desc limit 12) g), '[]'::jsonb),
    'regras', jsonb_build_object('intervalo_dias', v_u.intervalo_dias, 'atendimentos_mes', v_u.atendimentos_mes, 'obs', v_u.regra_obs,
        'plano_intervalo', v_p.intervalo_dias, 'plano_limite', v_p.cortes_mes, 'plano_regra', v_p.regra_resumo, 'usados_mes', v_u.cortes_usados_mes),
    'usuarios', coalesce((select jsonb_agg(jsonb_build_object('cliente_id', x.cliente_id, 'nome', c.nome) order by c.nome)
        from planos_cliente_usuarios x join clientes c on c.id = x.cliente_id where x.assinatura_id = v_u.id and x.ativo), '[]'::jsonb));
end $$;

-- Fechar comanda: troca só o trecho do plano, o resto da função fica igual.
-- Pode rodar mais de uma vez: cada trecho que já foi trocado é pulado.
-- Se o texto da função tiver mudado, o bloco para com erro e nada é alterado.
do $do$
declare
  v_def text; v_orig text; i int;
  v_antigo text[] := array[
    $a$     where u.empresa_id = v_a.empresa_id and u.cliente_id = v_a.cliente_id and u.status = 'ativo'
     order by u.criado_em desc limit 1 for update;$a$,
    $a$    select cortes_mes into v_limite from planos_cliente where id = v_uso.plano_id;$a$,
    $a$v_extras numeric := 0;$a$,
    $a$    update agendamentos set plano_cliente_id = v_uso.id where id = v_a.id;$a$];
  v_novo text[] := array[
    $b$     where u.empresa_id = v_a.empresa_id and u.status = 'ativo'
       and (u.id = v_a.plano_cliente_id                                     -- v109: plano escolhido no agendamento ou na comanda
            or u.cliente_id = v_a.cliente_id
            or exists (select 1 from planos_cliente_usuarios x
             where x.assinatura_id = u.id and x.cliente_id = v_a.cliente_id and x.ativo))   -- v109: outra pessoa usa o plano do titular
     order by coalesce(u.id = v_a.plano_cliente_id, false) desc, (u.cliente_id = v_a.cliente_id) desc, u.criado_em desc limit 1 for update;$b$,
    $b$    select coalesce(v_uso.atendimentos_mes, cortes_mes) into v_limite from planos_cliente where id = v_uso.plano_id;   -- v109: limite deste assinante
    if v_uso.intervalo_dias is not null then   -- v109: 1 atendimento a cada N dias (no mesmo dia pode usar de novo)
      select max((g.inicio at time zone 'America/Sao_Paulo')::date) into v_ult from agendamentos g
       where g.plano_cliente_id = v_uso.id and g.status = 'concluido' and g.id <> v_a.id
         and (g.inicio at time zone 'America/Sao_Paulo')::date < v_hoje;
      if v_ult is not null and v_hoje < v_ult + v_uso.intervalo_dias then
        return jsonb_build_object('erro', 'Este plano é de 1 atendimento a cada ' || v_uso.intervalo_dias || ' dias. O último foi em '
          || to_char(v_ult, 'DD/MM') || ', o próximo pode ser a partir de ' || to_char(v_ult + v_uso.intervalo_dias, 'DD/MM')
          || '. Feche com outra forma de pagamento ou mude a regra no Clube Gold.');
      end if;
    end if;$b$,
    $b$v_ult date; v_extras numeric := 0;$b$,
    $b$    update agendamentos set plano_cliente_id = v_uso.id where id = v_a.id;
    if v_uso.cliente_id <> v_a.cliente_id then   -- v109: fica no histórico do titular quem usou o plano dele
      perform _clube_log(v_uso.id, 'Usado por outra pessoa', coalesce(v_cli, 'Cliente') || ' · ' || coalesce(v_a.servico_nome, '') || ' · ' || to_char(v_hoje, 'DD/MM'));
    end if;$b$];
  v_nome text[] := array['busca do plano', 'limite do plano', 'declaração', 'uso do plano'];
begin
  select pg_get_functiondef('public.barbearia_fechar_comanda(uuid,text,numeric,numeric,jsonb,text,text,numeric)'::regprocedure) into v_def;
  v_orig := v_def;
  for i in 1 .. array_length(v_novo, 1) loop
    v_antigo[i] := replace(v_antigo[i], chr(13), '');                   -- copiar e colar no Windows pode trazer \r
    v_novo[i]   := replace(v_novo[i], chr(13), '');
    if position(v_novo[i] in v_def) > 0 then continue; end if;          -- este trecho já foi trocado
    if position(v_antigo[i] in v_def) = 0 then
      raise exception 'v109: trecho da % não encontrado, nada foi alterado', v_nome[i];
    end if;
    v_def := replace(v_def, v_antigo[i], v_novo[i]);
  end loop;
  if v_def = v_orig then
    raise notice 'v109: fechar comanda já estava atualizada, nada mudou';
  else
    execute v_def;
  end if;
end $do$;
