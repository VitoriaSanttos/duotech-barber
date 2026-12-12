-- v37 · Painel do barbeiro + logins criados pelo Thiago (pode rodar mais de uma vez)
create or replace function public.sou_barbeiro() returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from perfis where id = auth.uid() and ativo and tipo = 'admin' and profissional_id is not null);
$$;

-- barbeiro nunca lê as tabelas direto (só pelas funções do painel dele)
create or replace function public.acesso_empresa(v_eid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(sou_super() or (v_eid is not null and v_eid = minha_empresa() and not sou_barbeiro()), false);
$$;
drop policy if exists "perfis admin ve a equipe" on public.perfis;
create policy "perfis admin ve a equipe" on public.perfis for select using (empresa_id = minha_empresa() and not sou_barbeiro());

create or replace function public._barb(out eid uuid, out pid uuid, out pct numeric, out nome text) language plpgsql stable security definer set search_path=public as $$
begin
  select p.empresa_id, p.profissional_id, coalesce(b.comissao_pct, 0), coalesce(b.nome, p.nome) into eid, pid, pct, nome
    from perfis p join profissionais b on b.id = p.profissional_id
   where p.id = auth.uid() and p.ativo and p.tipo = 'admin' and p.profissional_id is not null and b.ativo;
  if eid is null then raise exception 'Este acesso não é de barbeiro.'; end if;
end $$;

create or replace function public.barbeiro_eu() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare r record;
begin
  if not sou_barbeiro() then return jsonb_build_object('barbeiro', false); end if;
  select * into r from _barb();
  return jsonb_build_object('barbeiro', true, 'nome', r.nome, 'pct', r.pct, 'profissional_id', r.pid);
end $$;

create or replace function public.barbeiro_agenda(p_ini date, p_fim date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare r record; v_ini date := least(p_ini, p_fim); v_fim date := least(greatest(p_ini, p_fim), least(p_ini, p_fim) + 31);
begin
  select * into r from _barb();
  return jsonb_build_object('ini', v_ini, 'fim', v_fim,
   'itens', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'inicio', a.inicio, 'fim', a.fim, 'cliente', c.nome, 'servico', a.servico_nome,
        'preco', a.preco, 'status', a.status, 'confirmou', a.confirmado_cliente_em is not null, 'obs', a.observacoes, 'origem', a.origem, 'pago', a.pago) order by a.inicio)
      from agendamentos a left join clientes c on c.id = a.cliente_id
      where a.empresa_id = r.eid and a.barbeiro_id = r.pid and a.status <> 'cancelado'
        and (a.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim), '[]'::jsonb),
   'bloqueios', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'inicio', b.inicio, 'fim', b.fim, 'motivo', b.motivo) order by b.inicio)
      from bloqueios b where b.empresa_id = r.eid and b.barbeiro_id = r.pid
        and (b.fim at time zone 'America/Sao_Paulo')::date >= v_ini and (b.inicio at time zone 'America/Sao_Paulo')::date <= v_fim), '[]'::jsonb));
end $$;

create or replace function public.barbeiro_status(p_id uuid, p_status text) returns jsonb language plpgsql security definer set search_path=public as $$
declare r record; a record;
begin
  select * into r from _barb();
  if p_status not in ('agendado', 'em_atendimento', 'faltou') then raise exception 'Ação não permitida.'; end if;
  select * into a from agendamentos where id = p_id and empresa_id = r.eid and barbeiro_id = r.pid;
  if a.id is null then raise exception 'Horário não encontrado.'; end if;
  if a.status in ('concluido', 'cancelado') then raise exception 'Esse atendimento já foi fechado.'; end if;
  if p_status <> 'agendado' and (a.inicio at time zone 'America/Sao_Paulo')::date > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Só dá para mexer em horários de hoje ou de dias que já passaram.'; end if;
  update agendamentos set status = p_status where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.barbeiro_bloquear(p_inicio timestamptz, p_fim timestamptz, p_motivo text) returns jsonb language plpgsql security definer set search_path=public as $$
declare r record;
begin
  select * into r from _barb();
  if p_fim <= p_inicio then raise exception 'O fim precisa ser depois do início.'; end if;
  if p_fim - p_inicio > interval '16 days' then raise exception 'Bloqueio muito longo. Fale com o Thiago.'; end if;
  insert into bloqueios(empresa_id, barbeiro_id, inicio, fim, motivo) values (r.eid, r.pid, p_inicio, p_fim, nullif(trim(p_motivo), ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.barbeiro_desbloquear(p_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare r record;
begin
  select * into r from _barb();
  delete from bloqueios where id = p_id and empresa_id = r.eid and barbeiro_id = r.pid;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.barbeiro_ganhos(p_ini date, p_fim date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare r record; v_ini date := least(p_ini, p_fim); v_fim date := least(greatest(p_ini, p_fim), least(p_ini, p_fim) + 400);
  v_com numeric; v_vale numeric; v_pago numeric;
begin
  select * into r from _barb();
  select coalesce(sum(comissao_valor), 0) into v_com from financeiro f where f.empresa_id = r.eid and f.barbeiro_id = r.pid and f.pago and f.tipo = 'entrada' and f.data between v_ini and v_fim;
  select coalesce(sum(valor), 0) into v_vale from financeiro f where f.empresa_id = r.eid and f.barbeiro_id = r.pid and f.pago and f.tipo = 'saida' and f.categoria = 'Vale' and f.data between v_ini and v_fim;
  select coalesce(sum(valor), 0) into v_pago from financeiro f where f.empresa_id = r.eid and f.barbeiro_id = r.pid and f.pago and f.tipo = 'saida' and f.categoria in ('Comissão', 'Comissao') and f.data between v_ini and v_fim;
  return jsonb_build_object('ini', v_ini, 'fim', v_fim, 'pct', r.pct,
    'atendimentos', (select count(*) from agendamentos g where g.barbeiro_id = r.pid and g.status = 'concluido' and (g.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim),
    'clientes', (select count(distinct g.cliente_id) from agendamentos g where g.barbeiro_id = r.pid and g.status = 'concluido' and (g.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim),
    'faltas', (select count(*) from agendamentos g where g.barbeiro_id = r.pid and g.status = 'faltou' and (g.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim),
    'faturado', coalesce((select sum(valor) from financeiro f where f.barbeiro_id = r.pid and f.pago and f.tipo = 'entrada' and f.data between v_ini and v_fim), 0),
    'comissao', v_com, 'vales', v_vale, 'pagos', v_pago, 'falta_pagar', v_com - v_vale - v_pago,
    'previsto', coalesce((select sum(g.preco * r.pct / 100) from agendamentos g where g.barbeiro_id = r.pid and g.status = 'concluido'
        and (g.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim
        and not exists (select 1 from financeiro f where f.agendamento_id = g.id)), 0),
    'lancamentos', coalesce((select jsonb_agg(x order by (x->>'data') desc) from (
        select jsonb_build_object('data', f.data, 'tipo', f.tipo, 'categoria', f.categoria, 'descricao', f.descricao, 'valor', f.valor, 'comissao', f.comissao_valor) x
          from financeiro f where f.empresa_id = r.eid and f.barbeiro_id = r.pid and f.pago and f.data between v_ini and v_fim
           and (f.tipo = 'entrada' or f.categoria in ('Vale', 'Comissão', 'Comissao')) order by f.data desc limit 120) t), '[]'::jsonb));
end $$;

-- lado do Thiago (admin): quem já tem login
create or replace function public.equipe_acessos() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v uuid := _eid_admin();
begin
  return jsonb_build_object('eid', v, 'itens', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'nome', b.nome, 'ativo', b.ativo, 'pct', b.comissao_pct,
      'login_id', p.id, 'email', p.email, 'login_ativo', p.ativo, 'criado_em', p.criado_em) order by b.ordem, b.nome)
    from profissionais b left join perfis p on p.profissional_id = b.id and p.empresa_id = b.empresa_id and p.tipo = 'admin'
    where b.empresa_id = v and b.ativo), '[]'::jsonb));
end $$;

create or replace function public.equipe_acesso_ativar(p_prof uuid, p_ativo boolean) returns jsonb language plpgsql security definer set search_path=public as $$
declare v uuid := _eid_admin();
begin
  update perfis set ativo = p_ativo where profissional_id = p_prof and empresa_id = v and tipo = 'admin';
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.barbeiro_eu(), public.barbeiro_agenda(date,date), public.barbeiro_status(uuid,text), public.barbeiro_bloquear(timestamptz,timestamptz,text),
  public.barbeiro_desbloquear(uuid), public.barbeiro_ganhos(date,date), public.equipe_acessos(), public.equipe_acesso_ativar(uuid,boolean), public._barb(), public.sou_barbeiro() from public, anon;
grant execute on function public.barbeiro_eu(), public.barbeiro_agenda(date,date), public.barbeiro_status(uuid,text), public.barbeiro_bloquear(timestamptz,timestamptz,text),
  public.barbeiro_desbloquear(uuid), public.barbeiro_ganhos(date,date), public.equipe_acessos(), public.equipe_acesso_ativar(uuid,boolean), public.sou_barbeiro() to authenticated;
