-- =====================================================================
--  DuoTech Barber · v113 · Segurança + Backup do sistema
--  Rodar no Supabase → SQL Editor do projeto duotech-barber.
--  Pode rodar mais de uma vez. Não apaga nenhum dado.
--
--  PARTE 1 · Segurança
--    1) Login de barbeiro não altera mais os dados da barbearia
--       (antes conseguia trocar a chave Pix, endereço, horários...)
--    2) Funções internas deixam de poder ser chamadas por quem não entrou
--    3) Tira o direito de "esvaziar tabela" (TRUNCATE) de anon e authenticated
--    4) Três funções auxiliares ganham search_path fixo (aviso do Supabase)
--
--  PARTE 2 · Backup
--    backup_tabelas()          → lista o que entra no backup (só o dono)
--    backup_tabela(tabela, n)  → devolve a página n (1000 linhas) de uma tabela
--    backup_registrar(...)     → anota que o backup foi feito
--    Senhas, tokens, sessões e chaves NUNCA entram no backup.
-- =====================================================================

-- ─────────────────────────── PARTE 1 · SEGURANÇA ───────────────────────────

-- 1) empresas: só o administrador (não o barbeiro) edita a própria barbearia
drop policy if exists "admin edita a propria" on public.empresas;
create policy "admin edita a propria" on public.empresas
  for update using (acesso_empresa(id)) with check (acesso_empresa(id));

-- 2) funções internas
do $$
begin
  -- cria o plano "Permuta" de qualquer barbearia: só pode ser usada por dentro (permuta_criar)
  if to_regprocedure('public._plano_permuta(uuid)') is not null then
    revoke execute on function public._plano_permuta(uuid) from public, anon, authenticated;
  end if;
  -- fechar comanda: só quem entrou no painel
  if to_regprocedure('public.barbearia_fechar_comanda(uuid,text,numeric,numeric,jsonb,text,text,numeric)') is not null then
    grant  execute on function public.barbearia_fechar_comanda(uuid,text,numeric,numeric,jsonb,text,text,numeric) to authenticated;
    revoke execute on function public.barbearia_fechar_comanda(uuid,text,numeric,numeric,jsonb,text,text,numeric) from public, anon;
  end if;
end $$;

-- 3) TRUNCATE / TRIGGER / REFERENCES
do $$
declare t text;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') loop
    execute format('revoke truncate, references, trigger on public.%I from anon', t);
    execute format('revoke truncate on public.%I from authenticated', t);
  end loop;
end $$;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from anon;
alter default privileges for role postgres in schema public revoke truncate on tables from authenticated;

-- 4) search_path fixo
do $$
begin
  if to_regprocedure('public._crm_data(text)')        is not null then alter function public._crm_data(text)        set search_path = pg_catalog, public; end if;
  if to_regprocedure('public._endereco_limpo(jsonb)') is not null then alter function public._endereco_limpo(jsonb) set search_path = pg_catalog, public; end if;
  if to_regprocedure('public._forma_norm(text)')      is not null then alter function public._forma_norm(text)      set search_path = pg_catalog, public; end if;
end $$;

-- ─────────────────────────── PARTE 2 · BACKUP ───────────────────────────

create table if not exists public.backup_registros (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  feito_em   timestamptz not null default now(),
  feito_por  uuid,
  tabelas    int,
  linhas     int
);
create index if not exists backup_registros_emp on public.backup_registros (empresa_id, feito_em desc);
alter table public.backup_registros enable row level security;
drop policy if exists "admin ve os backups" on public.backup_registros;
create policy "admin ve os backups" on public.backup_registros for select using (acesso_empresa(empresa_id));
revoke truncate, references, trigger on public.backup_registros from anon;
revoke truncate on public.backup_registros from authenticated;

-- tabelas que NUNCA entram (senhas, sessões, chaves, avisos de celular)
create or replace function public._backup_fora()
returns text[] language sql immutable set search_path = pg_catalog, public as $$
  select array['cliente_acesso_inicial', 'cliente_sessoes', 'crm_senha', 'empresa_pin', 'empresas_segredos',
               'push_clientes', 'push_inscricoes', 'push_fila']::text[]
$$;

-- colunas que NUNCA entram (em qualquer tabela)
create or replace function public._backup_coluna_secreta(p text)
returns boolean language sql immutable set search_path = pg_catalog, public as $$
  select p ~* '(senha|token_hash|sessao_token|access_token|refresh_token|api_key|apikey|secret|segredo|pin_hash)'
      or lower(p) in ('hash', 'token', 'p256dh', 'auth', 'endpoint', 'obs_duotech')
$$;

-- tabelas da barbearia que entram no backup (todas com empresa_id, menos as de cima)
create or replace function public._backup_lista()
returns setof text language sql stable set search_path = pg_catalog, public as $$
  select c.relname::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'empresa_id' and a.attnum > 0 and not a.attisdropped)
     and c.relname::text <> all (public._backup_fora())
     and c.relname::text !~ '^zz_'
   order by 1
$$;

create or replace function public.backup_tabelas()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_eid uuid := _eid_admin();
  v_t text; v_n bigint; v_lista jsonb := '[]'::jsonb; v_total bigint := 1;
begin
  v_lista := v_lista || jsonb_build_object('tabela', 'empresas', 'linhas', 1);
  for v_t in select * from _backup_lista() loop
    execute format('select count(*) from public.%I where empresa_id = $1', v_t) into v_n using v_eid;
    v_lista := v_lista || jsonb_build_object('tabela', v_t, 'linhas', v_n);
    v_total := v_total + v_n;
  end loop;
  return jsonb_build_object(
    'empresa_id', v_eid,
    'barbearia', (select nome from empresas where id = v_eid),
    'slug', (select slug from empresas where id = v_eid),
    'gerado_em', now(),
    'tabelas', v_lista,
    'total_linhas', v_total,
    'por_pagina', 1000,
    'ultimos', coalesce((select jsonb_agg(jsonb_build_object('feito_em', r.feito_em, 'linhas', r.linhas,
                                 'por', (select nome from perfis p where p.id = r.feito_por)) order by r.feito_em desc)
                         from (select * from backup_registros where empresa_id = v_eid order by feito_em desc limit 5) r), '[]'::jsonb));
end $$;

create or replace function public.backup_tabela(p_tabela text, p_pagina int default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_eid uuid := _eid_admin();
  v_oid oid; v_cols text; v_ordem text; v_rows jsonb;
begin
  if p_pagina is null or p_pagina < 0 then p_pagina := 0; end if;
  if p_tabela = 'empresas' then
    v_oid := 'public.empresas'::regclass;
  elsif exists (select 1 from _backup_lista() t where t = p_tabela) then
    v_oid := to_regclass(format('public.%I', p_tabela));
  else
    raise exception 'Tabela fora do backup: %', p_tabela;
  end if;

  select string_agg(format('%I', a.attname), ', ' order by a.attnum) into v_cols
    from pg_attribute a
   where a.attrelid = v_oid and a.attnum > 0 and not a.attisdropped
     and not _backup_coluna_secreta(a.attname::text);

  -- ordem estável para as páginas: chave primária, senão a posição física
  select string_agg(format('%I', a.attname), ', ' order by array_position(i.indkey::int2[], a.attnum)) into v_ordem
    from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
   where i.indrelid = v_oid and i.indisprimary;
  v_ordem := coalesce(v_ordem, 'ctid');

  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select %s from public.%I where %s = $1 order by %s limit 1000 offset $2) x',
                 v_cols, p_tabela, case when p_tabela = 'empresas' then 'id' else 'empresa_id' end, v_ordem)
    into v_rows using v_eid, p_pagina * 1000;
  return jsonb_build_object('tabela', p_tabela, 'pagina', p_pagina, 'linhas', v_rows, 'mais', jsonb_array_length(v_rows) = 1000);
end $$;

create or replace function public.backup_registrar(p_tabelas int, p_linhas int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_eid uuid := _eid_admin();
begin
  insert into backup_registros (empresa_id, feito_por, tabelas, linhas) values (v_eid, auth.uid(), p_tabelas, p_linhas);
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public._backup_fora()                 from public, anon, authenticated;
revoke execute on function public._backup_coluna_secreta(text)   from public, anon, authenticated;
revoke execute on function public._backup_lista()                from public, anon, authenticated;
revoke execute on function public.backup_tabelas()               from public, anon;
revoke execute on function public.backup_tabela(text, int)       from public, anon;
revoke execute on function public.backup_registrar(int, int)     from public, anon;
grant  execute on function public.backup_tabelas()               to authenticated;
grant  execute on function public.backup_tabela(text, int)       to authenticated;
grant  execute on function public.backup_registrar(int, int)     to authenticated;

notify pgrst, 'reload schema';
