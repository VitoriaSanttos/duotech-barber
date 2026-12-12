-- ═══════════════════════════════════════════════
-- pote-v65.sql · Pote dos assinantes (Thiago Prado Barbearia)
-- Colar no Supabase > SQL Editor > New query > Run. Pode rodar mais de uma vez.
-- ═══════════════════════════════════════════════
alter table servicos add column if not exists fichas integer not null default 0;
alter table profissionais add column if not exists pote_dif_pct numeric not null default 0;
alter table profissionais add column if not exists pote_lider_pct numeric not null default 0;
alter table empresa_ajustes add column if not exists pote_pct numeric not null default 50;

-- valores iguais aos do CashBarber (dá para mudar depois em "Pote dos assinantes > Configurar")
update servicos set fichas = 60 where empresa_id='f16d0c1a-63f3-4313-bd6b-53d0cb7a4532' and lower(nome) in ('corte','corte infantil','corte raspado') and fichas = 0;
update servicos set fichas = 30 where empresa_id='f16d0c1a-63f3-4313-bd6b-53d0cb7a4532' and lower(nome) = 'barba a vapor' and fichas = 0;
update profissionais set pote_dif_pct = 50, pote_lider_pct = 50 where id='a61fcf78-4c05-4c86-8428-d1bad9f4827f' and pote_dif_pct = 0 and pote_lider_pct = 0;
update profissionais set pote_lider_pct = 40 where id='5378f8ff-6020-4b86-bd49-b2a55f0d2b3c' and pote_lider_pct = 0;

create or replace function public.pote_calcular(p_ini date, p_fim date)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v_eid uuid := _eid_fin(); v_ini date := least(p_ini,p_fim); v_fim date := greatest(p_ini,p_fim);
 v_pct numeric; v_receita numeric; v_pote numeric; v_fichas numeric; v_valor numeric; v_barb jsonb; v_serv jsonb; v_pago numeric; v_semficha jsonb;
begin
  if v_fim - v_ini > 400 then return jsonb_build_object('erro','Escolha um período de até 1 ano.'); end if;
  select coalesce((select pote_pct from empresa_ajustes where empresa_id=v_eid), 50) into v_pct;
  -- o que os assinantes pagaram no período
  select coalesce(sum(valor),0) into v_receita from financeiro
   where empresa_id=v_eid and tipo='entrada' and pago and categoria ilike 'plano%' and data between v_ini and v_fim;
  v_pote := round(v_receita * v_pct / 100, 2);

  -- fichas: cada serviço finalizado de cliente com plano ("Corte + Barba a vapor" conta os dois)
  create temp table if not exists _pt (barb uuid, serv text, fichas int) on commit drop;
  truncate _pt;
  insert into _pt
  select g.barbeiro_id, trim(s.parte),
         coalesce((select sv.fichas from servicos sv where sv.empresa_id=v_eid and lower(sv.nome)=lower(trim(s.parte)) limit 1),
                  case when s.n = 1 then (select sv.fichas from servicos sv where sv.id=g.servico_id) end, 0)
  from agendamentos g
  cross join lateral (select x as parte, count(*) over () n from regexp_split_to_table(coalesce(g.servico_nome,''), '\s*\+\s*|,\s*') x where x <> '') s
  where g.empresa_id=v_eid and g.status='concluido' and g.barbeiro_id is not null
    and (g.inicio at time zone 'America/Sao_Paulo')::date between v_ini and v_fim
    and (g.forma_pagamento='plano' or g.plano_cliente_id is not null
         or exists (select 1 from planos_cliente_usos u where u.cliente_id=g.cliente_id and u.empresa_id=v_eid
                    and u.status not in ('cancelado','aguardando_pagamento')
                    and (u.inicio is null or u.inicio <= (g.inicio at time zone 'America/Sao_Paulo')::date)));

  select coalesce(sum(fichas),0) into v_fichas from _pt;
  v_valor := case when v_fichas > 0 then v_pote / v_fichas else 0 end;

  select coalesce(jsonb_agg(x order by (x->>'fichas')::numeric desc),'[]') into v_barb from (
    select jsonb_build_object('id',p.id,'nome',p.nome,'dif',p.pote_dif_pct,'lider',p.pote_lider_pct,
      'servicos',(select count(*) from _pt where barb=p.id),
      'fichas',coalesce((select sum(fichas) from _pt where barb=p.id),0),
      'base', round(coalesce((select sum(fichas) from _pt where barb=p.id),0) * v_valor, 2),
      'pagar', round(coalesce((select sum(fichas) from _pt where barb=p.id),0) * v_valor
               * case when v_pct > 0 then (v_pct + p.pote_dif_pct) / v_pct else 1 end * (1 + p.pote_lider_pct/100), 2)) x
    from profissionais p where p.empresa_id=v_eid and (p.ativo or exists (select 1 from _pt where barb=p.id))) t;

  select coalesce(sum((x->>'pagar')::numeric),0) into v_pago from jsonb_array_elements(v_barb) x;
  select coalesce(jsonb_agg(jsonb_build_object('servico',serv,'vale',fichas,'feitos',q,'fichas',fichas*q) order by fichas*q desc),'[]') into v_serv
   from (select serv, fichas, count(*) q from _pt group by 1,2) t;
  select coalesce(jsonb_agg(distinct serv),'[]') into v_semficha from _pt where fichas = 0;

  return jsonb_build_object('ini',v_ini,'fim',v_fim,'pct',v_pct,'receita',v_receita,'pote',v_pote,'fichas',v_fichas,
    'valor100', round(v_valor*100,2),'pago',v_pago,'empresa', round(v_receita - v_pago, 2),
    'barbeiros',v_barb,'servicos',v_serv,'sem_ficha',v_semficha);
end $f$;

create or replace function public.pote_config()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare v_eid uuid := _eid_fin();
begin
  return jsonb_build_object(
    'pct', coalesce((select pote_pct from empresa_ajustes where empresa_id=v_eid),50),
    'profissionais', coalesce((select jsonb_agg(jsonb_build_object('id',id,'nome',nome,'dif',pote_dif_pct,'lider',pote_lider_pct) order by ordem, nome) from profissionais where empresa_id=v_eid and ativo),'[]'),
    'servicos', coalesce((select jsonb_agg(jsonb_build_object('id',id,'nome',nome,'fichas',fichas) order by ordem, nome) from servicos where empresa_id=v_eid and ativo),'[]'));
end $f$;

create or replace function public.pote_salvar(p_pct numeric, p_prof jsonb, p_serv jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v_eid uuid := _eid_fin(); x jsonb;
begin
  if p_pct is null or p_pct < 0 or p_pct > 100 then return jsonb_build_object('erro','O percentual do pote deve ficar entre 0 e 100.'); end if;
  insert into empresa_ajustes(empresa_id, pote_pct) values (v_eid, p_pct)
   on conflict (empresa_id) do update set pote_pct = excluded.pote_pct;
  for x in select * from jsonb_array_elements(coalesce(p_prof,'[]')) loop
    update profissionais set pote_dif_pct = greatest(coalesce((x->>'dif')::numeric,0),0), pote_lider_pct = greatest(coalesce((x->>'lider')::numeric,0),0)
     where id = (x->>'id')::uuid and empresa_id = v_eid;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p_serv,'[]')) loop
    update servicos set fichas = greatest(coalesce((x->>'fichas')::int,0),0) where id = (x->>'id')::uuid and empresa_id = v_eid;
  end loop;
  return jsonb_build_object('ok', true);
end $f$;

revoke all on function public.pote_calcular(date,date), public.pote_config(), public.pote_salvar(numeric,jsonb,jsonb) from public, anon;
grant execute on function public.pote_calcular(date,date), public.pote_config(), public.pote_salvar(numeric,jsonb,jsonb) to authenticated;
