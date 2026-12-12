-- =====================================================================
-- DuoTech Barber · versão 112 · MEU CLUBE (categorias, pontos, catálogo,
-- presente anual, validade, avisos e custo dos prêmios)
-- Projeto Supabase: duotech-barber (confira o nome no topo antes de rodar)
-- Pode rodar mais de uma vez. Não apaga nem muda pontos antigos.
-- Barbearias que não ligarem o Meu Clube continuam no clube de pontos antigo.
-- =====================================================================

-- 1) CONFIGURAÇÃO ------------------------------------------------------
create table if not exists public.clube_config (
  empresa_id      uuid primary key references public.empresas(id) on delete cascade,
  modo            text not null default 'classico' check (modo in ('classico','meu_clube')),
  inicio          date,                     -- dia em que o Meu Clube começou a valer
  presente_desde  date,                     -- desde quando contam as mensalidades do presente anual
  validade_meses  int  not null default 18 check (validade_meses between 1 and 120),
  meta_custo_pct  numeric not null default 5 check (meta_custo_pct >= 0),
  aviso_perto_pct int  not null default 80 check (aviso_perto_pct between 10 and 99),
  aviso_vencer_dias int not null default 30 check (aviso_vencer_dias between 1 and 180),
  avisos_ativos   boolean not null default true,
  categorias_fin  text[] not null default array['Plano mensal','Atendimento','Atendimento (app)','Sinal','Produto','Produtos','Pacotes','Loja'],
  regulamento     text,
  atualizado_em   timestamptz not null default now()
);

create table if not exists public.clube_categorias (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  codigo         text not null check (codigo in ('normal','gold','platinum','diamond')),
  nome           text not null,
  cor            text not null default '#111111',
  cor2           text,
  multiplicador  numeric not null default 1 check (multiplicador >= 0 and multiplicador <= 10),
  mensal_min     numeric,                   -- mensalidade a partir da qual o assinante entra nesta categoria
  presente_nome  text,
  presente_meses int not null default 12 check (presente_meses between 1 and 60),
  presente_custo numeric not null default 0 check (presente_custo >= 0),
  mensagem       text,
  beneficios     text[] not null default '{}',
  ordem          int not null default 0,
  unique (empresa_id, codigo)
);

create table if not exists public.clube_membros (
  empresa_id       uuid not null references public.empresas(id) on delete cascade,
  cliente_id       uuid not null references public.clientes(id) on delete cascade,
  categoria_manual text check (categoria_manual in ('normal','gold','platinum','diamond')),
  obs              text,
  atualizado_em    timestamptz not null default now(),
  primary key (empresa_id, cliente_id)
);

create table if not exists public.clube_campanhas (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  nome        text not null,
  inicio      date not null,
  fim         date not null,
  fator       numeric not null default 2 check (fator > 0 and fator <= 10),
  categorias  text[],                       -- vazio = vale para todas
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now(),
  check (fim >= inicio)
);

create table if not exists public.clube_presentes (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  cliente_id     uuid not null references public.clientes(id) on delete cascade,
  ciclo          int  not null,
  categoria      text,
  presente_nome  text,
  custo          numeric not null default 0,
  status         text not null default 'disponivel' check (status in ('disponivel','entregue','cancelado','sem_presente')),
  conquistado_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  entregue_em    timestamptz,
  unique (empresa_id, cliente_id, ciclo)
);

-- colunas novas nas tabelas que já existem
alter table public.planos_cliente add column if not exists clube_categoria text;
alter table public.planos_cliente add column if not exists clube_equivalente_id uuid;
alter table public.planos_cliente drop constraint if exists planos_cliente_clube_categoria_check;
alter table public.planos_cliente add constraint planos_cliente_clube_categoria_check
  check (clube_categoria is null or clube_categoria in ('normal','gold','platinum','diamond'));

alter table public.pontos_mov add column if not exists carteira     text not null default 'avulso';
alter table public.pontos_mov add column if not exists vence_em     date;
alter table public.pontos_mov add column if not exists financeiro_id uuid;
alter table public.pontos_mov add column if not exists pedido_id    uuid;
alter table public.pontos_mov add column if not exists resgate_id   uuid;
alter table public.pontos_mov add column if not exists categoria    text;
alter table public.pontos_mov add column if not exists ref_mov      uuid;
alter table public.pontos_mov add column if not exists campanha_id  uuid;
alter table public.pontos_mov add column if not exists base         numeric;
alter table public.pontos_mov drop constraint if exists pontos_mov_tipo_check;
alter table public.pontos_mov add constraint pontos_mov_tipo_check check (tipo = any (array[
  'atendimento','resgate','ajuste','bonus_cadastro','aniversario','ganho','estorno','vencimento','devolucao']));
alter table public.pontos_mov drop constraint if exists pontos_mov_carteira_check;
alter table public.pontos_mov add constraint pontos_mov_carteira_check check (carteira in ('avulso','assinante'));
create index if not exists pontos_mov_fin_idx on public.pontos_mov (financeiro_id) where financeiro_id is not null;
create index if not exists pontos_mov_ped_idx on public.pontos_mov (pedido_id) where pedido_id is not null;
create index if not exists pontos_mov_cli_idx on public.pontos_mov (cliente_id, carteira);

alter table public.recompensas add column if not exists catalogo text not null default 'avulso';
alter table public.recompensas add column if not exists estoque  int;
alter table public.recompensas add column if not exists custo    numeric not null default 0;
alter table public.recompensas drop constraint if exists recompensas_catalogo_check;
alter table public.recompensas add constraint recompensas_catalogo_check check (catalogo in ('avulso','assinante'));

alter table public.resgates add column if not exists carteira     text not null default 'avulso';
alter table public.resgates add column if not exists custo        numeric not null default 0;
alter table public.resgates add column if not exists origem       text;
alter table public.resgates add column if not exists cancelado_em timestamptz;

-- permissões e regras de acesso das tabelas novas
do $$ declare t text; begin
  foreach t in array array['clube_config','clube_categorias','clube_membros','clube_campanhas','clube_presentes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "acesso empresa" on public.%I', t);
    execute format('create policy "acesso empresa" on public.%I for all using (acesso_empresa(empresa_id)) with check (acesso_empresa(empresa_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- 2) FUNÇÕES DE APOIO --------------------------------------------------
-- cria a configuração e as 4 categorias padrão (só o que faltar)
create or replace function public._mc_garantir(p_eid uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  insert into clube_config (empresa_id) values (p_eid) on conflict do nothing;
  insert into clube_categorias (empresa_id, codigo, nome, cor, cor2, multiplicador, mensal_min, presente_nome, presente_custo, mensagem, beneficios, ordem) values
   (p_eid, 'normal',   'Clube Normal',   '#111111', '#333333', 1,   null, null, 0,
    'Olá, {nome}! Cada visita à {barbearia} vira pontos para trocar por serviços.',
    array['1 ponto por real gasto','Troque pontos por serviços'], 1),
   (p_eid, 'gold',     'Clube Gold',     '#C9A84C', '#8C6D1F', 1,   null, null, 0,
    'Olá, {nome}! Como assinante, você acumula pontos nas mensalidades e tem um catálogo só seu.',
    array['1 ponto por real nas mensalidades, produtos e serviços extras','Catálogo exclusivo de assinantes'], 2),
   (p_eid, 'platinum', 'Clube Platinum', '#C0C4C8', '#7E858C', 1.2, null, 'Pomada 70 g', 0,
    'Olá, {nome}! Você faz parte do Clube Platinum. Obrigado por confiar na {barbearia}.',
    array['1,2 ponto por real (20% a mais)','Presente anual: pomada 70 g','Proteção contra reajuste','Identificação exclusiva'], 3),
   (p_eid, 'diamond',  'Clube Diamond',  '#0B0B0B', '#9BD8FF', 1.4, 500, 'Shampoo ou condicionador', 0,
    'Olá, {nome}! Você faz parte do nosso Clube Diamond, uma categoria exclusiva criada para reconhecer sua confiança, sua fidelidade e a importância que você tem para a {barbearia}. Aqui, cada visita representa mais do que um atendimento. Representa uma história que estamos construindo juntos.',
    array['1,4 ponto por real (40% a mais)','Presente anual: shampoo ou condicionador','Atendimento personalizado','Cartão digital exclusivo'], 4)
  on conflict (empresa_id, codigo) do nothing;
end $$;

create or replace function public._mc_cfg(p_eid uuid) returns public.clube_config
language sql stable security definer set search_path to 'public' as $$
  select * from clube_config where empresa_id = p_eid and modo = 'meu_clube' and inicio is not null
$$;

-- assinatura ativa mais recente do cliente
create or replace function public._mc_assinatura(p_eid uuid, p_cliente uuid) returns public.planos_cliente_usos
language sql stable security definer set search_path to 'public' as $$
  select u.* from planos_cliente_usos u
   where u.empresa_id = p_eid and u.cliente_id = p_cliente and u.status = 'ativo'
   order by u.criado_em desc limit 1
$$;

create or replace function public._mc_adimplente(p_eid uuid, u public.planos_cliente_usos) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select u.id is not null and u.status = 'ativo'
     and (u.proximo_vencimento is null
          or u.proximo_vencimento + coalesce((select tolerancia_plano from empresa_ajustes where empresa_id = p_eid), 3) >= _dia_sp())
$$;

-- mensalidade (valor por mês) da assinatura
create or replace function public._mc_mensal(u public.planos_cliente_usos) returns numeric
language sql stable security definer set search_path to 'public' as $$
  select case when u.id is null then 0 else
    (select round(_assin_valor(u, p) / greatest(_assin_periodo(u, p), 1), 2) from planos_cliente p where p.id = u.plano_id) end
$$;

-- categoria do cliente: normal, gold, platinum ou diamond
create or replace function public.mc_categoria(p_eid uuid, p_cliente uuid) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare v_u planos_cliente_usos; v_manual text; v_plano text; v_mensal numeric; v_dmin numeric; v_pmin numeric;
begin
  v_u := _mc_assinatura(p_eid, p_cliente);
  if v_u.id is null then return 'normal'; end if;
  select categoria_manual into v_manual from clube_membros where empresa_id = p_eid and cliente_id = p_cliente;
  if v_manual is not null then return v_manual; end if;
  select clube_categoria into v_plano from planos_cliente where id = v_u.plano_id;
  if v_plano is not null then return v_plano; end if;
  v_mensal := _mc_mensal(v_u);
  select mensal_min into v_dmin from clube_categorias where empresa_id = p_eid and codigo = 'diamond';
  select mensal_min into v_pmin from clube_categorias where empresa_id = p_eid and codigo = 'platinum';
  if v_dmin is not null and v_mensal >= v_dmin then return 'diamond'; end if;
  if v_pmin is not null and v_mensal >= v_pmin then return 'platinum'; end if;
  return 'gold';
end $$;

-- lotes de pontos (mais antigos primeiro) e quanto ainda resta de cada um
create or replace function public._mc_lotes(p_eid uuid, p_cliente uuid, p_carteira text)
returns table (id uuid, criado date, vence date, pontos int, restante int)
language sql stable security definer set search_path to 'public' as $$
  with cfg as (
    select coalesce(c.validade_meses, 18) val, coalesce(c.inicio, _dia_sp()) ini
      from (select 1) x left join clube_config c on c.empresa_id = p_eid
  ), cred as (
    select m.id, (m.criado_em at time zone 'America/Sao_Paulo')::date criado,
           coalesce(m.vence_em, (greatest((m.criado_em at time zone 'America/Sao_Paulo')::date, cfg.ini) + make_interval(months => cfg.val))::date) vence,
           m.pontos + coalesce((select sum(e.pontos) from pontos_mov e where e.ref_mov = m.id and e.tipo = 'estorno'), 0)::int pts
      from pontos_mov m, cfg
     where m.cliente_id = p_cliente and m.empresa_id = p_eid and m.carteira = p_carteira
       and m.pontos > 0 and m.tipo <> 'estorno'
  ), deb as (
    select coalesce(-sum(m.pontos), 0)::int d from pontos_mov m
     where m.cliente_id = p_cliente and m.empresa_id = p_eid and m.carteira = p_carteira
       and m.pontos < 0 and not (m.tipo = 'estorno' and m.ref_mov is not null)
  ), acum as (
    select c.*, sum(greatest(c.pts, 0)) over (order by c.vence, c.criado, c.id) cum from cred c
  )
  select a.id, a.criado, a.vence, greatest(a.pts, 0)::int,
         least(greatest(a.cum - deb.d, 0), greatest(a.pts, 0))::int
    from acum a, deb order by a.vence, a.criado, a.id
$$;

create or replace function public.mc_saldo(p_eid uuid, p_cliente uuid, p_carteira text) returns int
language sql stable security definer set search_path to 'public' as $$
  select coalesce(sum(pontos), 0)::int from pontos_mov
   where empresa_id = p_eid and cliente_id = p_cliente and carteira = p_carteira
$$;

-- sequência de mensalidades pagas sem falha (para o presente anual)
create or replace function public.mc_sequencia(p_eid uuid, p_cliente uuid, p_meses int default 12)
returns table (seguidas int, ciclos int, ultima date)
language plpgsql stable security definer set search_path to 'public' as $$
declare v_cfg clube_config; r record; v_prev date; v_prev_per int; v_seg int := 0; v_cic int := 0;
begin
  select * into v_cfg from clube_config where empresa_id = p_eid;
  for r in
    select f.data, greatest(coalesce(u.periodo_meses, p.periodo_meses, 1), 1) per
      from financeiro f join planos_cliente_usos u on u.id = f.plano_uso_id
      left join planos_cliente p on p.id = u.plano_id
     where f.empresa_id = p_eid and u.cliente_id = p_cliente and f.tipo = 'entrada' and f.pago and f.valor > 0
       and f.data >= coalesce(v_cfg.presente_desde, v_cfg.inicio, _dia_sp())
     order by f.data, f.criado_em
  loop
    if v_prev is not null and r.data > (v_prev + make_interval(months => v_prev_per) + interval '20 days')::date then
      v_seg := 0;                                   -- passou do vencimento: recomeça a contar
    end if;
    v_seg := v_seg + r.per;
    while v_seg >= greatest(p_meses, 1) loop v_cic := v_cic + 1; v_seg := v_seg - greatest(p_meses, 1); end loop;
    v_prev := r.data; v_prev_per := r.per;
  end loop;
  if v_prev is not null and _dia_sp() > (v_prev + make_interval(months => v_prev_per) + interval '20 days')::date then
    v_seg := 0;
  end if;
  seguidas := v_seg; ciclos := v_cic; ultima := v_prev; return next;
end $$;

-- avisos de "perto do prêmio" e "já pode trocar"
create or replace function public._mc_avisar(p_eid uuid, p_cliente uuid, p_carteira text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_cfg clube_config; v_saldo int; v_r recompensas; v_n int; v_pode boolean := false;
begin
  v_cfg := _mc_cfg(p_eid);
  if v_cfg.empresa_id is null or not v_cfg.avisos_ativos then return; end if;
  v_saldo := mc_saldo(p_eid, p_cliente, p_carteira);
  -- prêmio mais caro que já dá para trocar
  select * into v_r from recompensas where empresa_id = p_eid and ativo and catalogo = p_carteira
     and pontos <= v_saldo and (estoque is null or estoque > 0) order by pontos desc limit 1;
  if v_r.id is not null then
    select count(*) into v_n from resgates where cliente_id = p_cliente and recompensa_id = v_r.id;
    perform _push(p_eid, p_cliente, null, 'Você já pode trocar seus pontos',
      format('Você tem %s pontos e já pode trocar por %s.', v_saldo, v_r.nome), 'agendar.html?aba=clube',
      format('mc:pode:%s:%s:%s', p_cliente, v_r.id, v_n));
    v_pode := true;
  end if;
  -- próximo prêmio que ainda não dá
  select * into v_r from recompensas where empresa_id = p_eid and ativo and catalogo = p_carteira
     and pontos > v_saldo order by pontos limit 1;
  if v_r.id is not null and v_saldo >= v_r.pontos * v_cfg.aviso_perto_pct / 100.0 and not v_pode then
    select count(*) into v_n from resgates where cliente_id = p_cliente and recompensa_id = v_r.id;
    perform _push(p_eid, p_cliente, null, 'Falta pouco para o seu prêmio',
      format('Faltam %s pontos para %s.', v_r.pontos - v_saldo, v_r.nome), 'agendar.html?aba=clube',
      format('mc:perto:%s:%s:%s', p_cliente, v_r.id, v_n));
  end if;
exception when others then
  raise warning 'meu clube aviso: %', sqlerrm;
end $$;

-- 3) PONTOS AUTOMÁTICOS ------------------------------------------------
-- ajusta os pontos ligados a um lançamento (financeiro ou pedido) para o valor certo
create or replace function public._mc_acertar(p_eid uuid, p_cliente uuid, p_fin uuid, p_ped uuid, p_alvo int,
  p_carteira text, p_cat text, p_base numeric, p_camp uuid, p_desc text, p_data date, p_agend uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_liq int; v_cfg clube_config; r record; v_falta int;
begin
  select coalesce(sum(pontos), 0) into v_liq from pontos_mov
   where (p_fin is not null and financeiro_id = p_fin) or (p_ped is not null and pedido_id = p_ped);
  if v_liq = coalesce(p_alvo, 0) then return; end if;
  -- desfaz o que havia (estorno ligado a cada ganho)
  if v_liq <> 0 then
    v_falta := v_liq;
    for r in select m.id, m.empresa_id, m.cliente_id, m.carteira, m.agendamento_id,
                    m.pontos + coalesce((select sum(e.pontos) from pontos_mov e where e.ref_mov = m.id), 0) liq
               from pontos_mov m
              where m.tipo = 'ganho' and ((p_fin is not null and m.financeiro_id = p_fin) or (p_ped is not null and m.pedido_id = p_ped))
    loop
      if r.liq > 0 then
        insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira, financeiro_id, pedido_id, ref_mov, agendamento_id)
        values (r.empresa_id, r.cliente_id, -r.liq, 'estorno', 'Estorno: pagamento desfeito ou alterado', r.carteira, p_fin, p_ped, r.id,
                case when exists (select 1 from agendamentos a where a.id = r.agendamento_id) then r.agendamento_id end);
      end if;
    end loop;
  end if;
  if coalesce(p_alvo, 0) > 0 and p_cliente is not null then
    select * into v_cfg from clube_config where empresa_id = p_eid;
    insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira, vence_em, financeiro_id, pedido_id,
                            categoria, base, campanha_id, agendamento_id, criado_em)
    values (p_eid, p_cliente, p_alvo, 'ganho', left(coalesce(nullif(p_desc, ''), 'Compra'), 120), p_carteira,
            (p_data + make_interval(months => coalesce(v_cfg.validade_meses, 18)))::date,
            p_fin, p_ped, p_cat, p_base, p_camp,
            case when exists (select 1 from agendamentos a where a.id = p_agend) then p_agend end, now());
    perform _mc_avisar(p_eid, p_cliente, p_carteira);
  end if;
end $$;

-- calcula pontos de um valor para o cliente (categoria e campanha)
create or replace function public._mc_calcular(p_eid uuid, p_cliente uuid, p_valor numeric, p_data date, p_assinante boolean,
  out pontos int, out carteira text, out categoria text, out campanha uuid)
language plpgsql stable security definer set search_path to 'public' as $$
declare v_mult numeric; v_fator numeric;
begin
  carteira  := case when p_assinante or (_mc_assinatura(p_eid, p_cliente)).id is not null then 'assinante' else 'avulso' end;
  categoria := case when carteira = 'assinante' then mc_categoria(p_eid, p_cliente) else 'normal' end;
  select multiplicador into v_mult from clube_categorias where empresa_id = p_eid and codigo = categoria;
  select c.id, c.fator into campanha, v_fator from clube_campanhas c
   where c.empresa_id = p_eid and c.ativo and p_data between c.inicio and c.fim
     and (c.categorias is null or cardinality(c.categorias) = 0 or categoria = any (c.categorias))
   order by c.fator desc limit 1;
  pontos := floor(greatest(p_valor, 0) * coalesce(v_mult, 1) * coalesce(v_fator, 1))::int;
end $$;

create or replace function public.fn_mc_financeiro() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_row financeiro; v_cfg clube_config; v_cli uuid; v_ok boolean; v_calc record; v_data date;
begin
  v_row := case when tg_op = 'DELETE' then old else new end;
  v_cfg := _mc_cfg(v_row.empresa_id);
  if v_cfg.empresa_id is null then return null; end if;
  if tg_op = 'UPDATE' and (old.valor, old.pago, old.tipo, old.categoria, old.plano_uso_id, old.agendamento_id, old.data, old.forma, old.origem)
        is not distinct from (new.valor, new.pago, new.tipo, new.categoria, new.plano_uso_id, new.agendamento_id, new.data, new.forma, new.origem) then
    return null;
  end if;
  if tg_op = 'DELETE' then
    perform _mc_acertar(old.empresa_id, null, old.id, null, 0, null, null, null, null, null, null, null);
    return null;
  end if;
  v_data := coalesce(new.data, (new.criado_em at time zone 'America/Sao_Paulo')::date);
  if new.plano_uso_id is not null then
    select cliente_id into v_cli from planos_cliente_usos where id = new.plano_uso_id;
  elsif new.agendamento_id is not null then
    select cliente_id into v_cli from agendamentos where id = new.agendamento_id;
  end if;
  v_ok := v_cli is not null and new.tipo = 'entrada' and new.pago and coalesce(new.valor, 0) > 0
      and new.categoria = any (v_cfg.categorias_fin)
      and coalesce(new.origem, '') not like 'cashbarber%'
      and coalesce(new.forma, '') not in ('cortesia','troca','plano','permuta')
      and v_data >= v_cfg.inicio;
  if not v_ok then
    perform _mc_acertar(new.empresa_id, v_cli, new.id, null, 0, null, null, null, null, null, null, null);
    return null;
  end if;
  select * into v_calc from _mc_calcular(new.empresa_id, v_cli, new.valor, v_data, new.plano_uso_id is not null);
  perform _mc_acertar(new.empresa_id, v_cli, new.id, null, v_calc.pontos, v_calc.carteira, v_calc.categoria, new.valor,
                      v_calc.campanha, coalesce(new.descricao, new.categoria), v_data, new.agendamento_id);
  return null;
exception when others then
  raise warning 'meu clube (financeiro): %', sqlerrm;   -- nunca trava o caixa
  return null;
end $$;

drop trigger if exists trg_mc_financeiro on public.financeiro;
create trigger trg_mc_financeiro after insert or update or delete on public.financeiro
  for each row execute function public.fn_mc_financeiro();

create or replace function public.fn_mc_pedido() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_cfg clube_config; v_ok boolean; v_calc record; v_data date; v_valor numeric;
begin
  v_cfg := _mc_cfg(new.empresa_id);
  if v_cfg.empresa_id is null then return null; end if;
  v_data := coalesce((new.pago_em at time zone 'America/Sao_Paulo')::date, (new.criado_em at time zone 'America/Sao_Paulo')::date);
  v_valor := greatest(coalesce(new.total, 0) - coalesce(new.taxa_entrega, 0), 0);
  v_ok := new.cliente_id is not null and new.pago and new.status <> 'cancelado' and v_valor > 0
      and 'Loja' = any (v_cfg.categorias_fin) and v_data >= v_cfg.inicio;
  if not v_ok then
    perform _mc_acertar(new.empresa_id, new.cliente_id, null, new.id, 0, null, null, null, null, null, null, null);
    return null;
  end if;
  select * into v_calc from _mc_calcular(new.empresa_id, new.cliente_id, v_valor, v_data, false);
  perform _mc_acertar(new.empresa_id, new.cliente_id, null, new.id, v_calc.pontos, v_calc.carteira, v_calc.categoria, v_valor,
                      v_calc.campanha, 'Compra na loja', v_data, null);
  return null;
exception when others then
  raise warning 'meu clube (loja): %', sqlerrm;
  return null;
end $$;

drop trigger if exists trg_mc_pedido on public.pedidos_vitrine;
create trigger trg_mc_pedido after insert or update of pago, status, total, taxa_entrega on public.pedidos_vitrine
  for each row execute function public.fn_mc_pedido();

-- no Meu Clube os pontos vêm do caixa; o cálculo antigo pelo agendamento fica só para as outras barbearias
create or replace function public.fn_agendamento_pontos() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_ativo boolean; v_ppr numeric; v_pts int;
begin
  if exists (select 1 from clube_config where empresa_id = new.empresa_id and modo = 'meu_clube') then return new; end if;
  delete from pontos_mov where agendamento_id = new.id and tipo = 'atendimento';
  if new.status = 'concluido' and new.pago and new.cliente_id is not null
     and coalesce(new.forma_pagamento, '') not in ('cortesia','plano') then
    select pontos_ativo, pontos_por_real into v_ativo, v_ppr from empresas where id = new.empresa_id;
    if v_ativo then
      v_pts := floor(greatest(new.preco - new.desconto, 0) * coalesce(v_ppr, 1));
      if v_pts > 0 then
        insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, agendamento_id)
        values (new.empresa_id, new.cliente_id, v_pts, 'atendimento', new.servico_nome, new.id);
      end if;
    end if;
  end if;
  return new;
end $$;

-- 4) ROTINA DIÁRIA: validade, presente anual e avisos ----------------
create or replace function public.mc_rotina() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_cfg clube_config; c record; v_venc int; v_cart text; v_seq record; v_cat text; v_cc clube_categorias;
        v_tem int; v_n int := 0; v_p int := 0; v_hoje date := _dia_sp(); v_pres clube_presentes; v_aviso record;
begin
  for v_cfg in select * from clube_config where modo = 'meu_clube' and inicio is not null loop
    -- pontos vencidos
    for c in select distinct m.cliente_id, m.carteira from pontos_mov m where m.empresa_id = v_cfg.empresa_id loop
      select coalesce(sum(restante), 0) into v_venc from _mc_lotes(v_cfg.empresa_id, c.cliente_id, c.carteira) where vence < v_hoje;
      if v_venc > 0 then
        insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira)
        values (v_cfg.empresa_id, c.cliente_id, -v_venc, 'vencimento', 'Pontos vencidos', c.carteira);
        v_n := v_n + 1;
      end if;
      if v_cfg.avisos_ativos then
        select min(vence) d, sum(restante) p into v_aviso from _mc_lotes(v_cfg.empresa_id, c.cliente_id, c.carteira)
         where restante > 0 and vence between v_hoje and v_hoje + v_cfg.aviso_vencer_dias;
        if coalesce(v_aviso.p, 0) > 0 then
          perform _push(v_cfg.empresa_id, c.cliente_id, null, 'Seus pontos vão vencer',
            format('%s pontos vencem em %s. Troque antes no Meu Clube.', v_aviso.p, to_char(v_aviso.d, 'DD/MM')), 'agendar.html?aba=clube',
            format('mc:vence:%s:%s:%s', c.cliente_id, c.carteira, v_aviso.d));
        end if;
      end if;
    end loop;
    -- presente anual
    for c in select distinct u.cliente_id from planos_cliente_usos u where u.empresa_id = v_cfg.empresa_id and u.status = 'ativo' loop
      v_cat := mc_categoria(v_cfg.empresa_id, c.cliente_id);
      select * into v_cc from clube_categorias where empresa_id = v_cfg.empresa_id and codigo = v_cat;
      select * into v_seq from mc_sequencia(v_cfg.empresa_id, c.cliente_id, coalesce(v_cc.presente_meses, 12));
      select count(*) into v_tem from clube_presentes where empresa_id = v_cfg.empresa_id and cliente_id = c.cliente_id;
      while v_tem < v_seq.ciclos loop
        v_tem := v_tem + 1;
        insert into clube_presentes (empresa_id, cliente_id, ciclo, categoria, presente_nome, custo, status)
        values (v_cfg.empresa_id, c.cliente_id, v_tem, v_cat, v_cc.presente_nome, coalesce(v_cc.presente_custo, 0),
                case when coalesce(v_cc.presente_nome, '') = '' then 'sem_presente' else 'disponivel' end)
        on conflict do nothing returning * into v_pres;
        if v_pres.status = 'disponivel' then
          v_p := v_p + 1;
          if v_cfg.avisos_ativos then
            perform _push(v_cfg.empresa_id, c.cliente_id, null, 'Você ganhou seu presente anual',
              format('Obrigado por mais um ano com a gente. Seu presente: %s. Retire na barbearia.', v_pres.presente_nome),
              'agendar.html?aba=clube', 'mc:presente:' || v_pres.id);
          end if;
        end if;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('vencimentos', v_n, 'presentes', v_p);
end $$;

-- 5) TROCA DE PONTOS ---------------------------------------------------
create or replace function public._mc_trocar(p_eid uuid, p_cliente uuid, p_recompensa uuid, p_origem text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_rec recompensas; v_saldo int; v_cod text; v_cat text; v_u planos_cliente_usos; v_res resgates;
begin
  perform 1 from clientes where id = p_cliente for update;
  select * into v_rec from recompensas where id = p_recompensa and empresa_id = p_eid and ativo for update;
  if v_rec.id is null then return jsonb_build_object('erro', 'Prêmio não encontrado.'); end if;
  if v_rec.estoque is not null and v_rec.estoque <= 0 then return jsonb_build_object('erro', 'Este prêmio está esgotado no momento.'); end if;
  if v_rec.catalogo = 'assinante' then
    v_u := _mc_assinatura(p_eid, p_cliente);
    v_cat := mc_categoria(p_eid, p_cliente);
    if v_u.id is null or v_cat = 'normal' then return jsonb_build_object('erro', 'Este prêmio é do catálogo de assinantes.'); end if;
    if not _mc_adimplente(p_eid, v_u) then return jsonb_build_object('erro', 'Sua assinatura está com pagamento pendente. Regularize para trocar.'); end if;
  end if;
  v_saldo := mc_saldo(p_eid, p_cliente, v_rec.catalogo);
  if v_saldo < v_rec.pontos then
    return jsonb_build_object('erro', format('Faltam %s pontos para este prêmio.', v_rec.pontos - v_saldo));
  end if;
  loop
    v_cod := _codigo_curto();
    exit when not exists (select 1 from resgates where empresa_id = p_eid and codigo = v_cod);
  end loop;
  insert into resgates (empresa_id, cliente_id, recompensa_id, nome, pontos, codigo, carteira, custo, origem)
  values (p_eid, p_cliente, v_rec.id, v_rec.nome, v_rec.pontos, v_cod, v_rec.catalogo, coalesce(v_rec.custo, 0), p_origem)
  returning * into v_res;
  insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira, resgate_id)
  values (p_eid, p_cliente, -v_rec.pontos, 'resgate', v_rec.nome, v_rec.catalogo, v_res.id);
  if v_rec.estoque is not null then update recompensas set estoque = estoque - 1 where id = v_rec.id; end if;
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'saldo', v_saldo - v_rec.pontos, 'carteira', v_rec.catalogo, 'nome', v_rec.nome);
end $$;

-- troca pelo app do cliente (mesmo nome e parâmetros de antes)
create or replace function public.cliente_resgatar(p_slug text, p_token text, p_recompensa uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_e empresas; v_c clientes; v_rec recompensas; v_saldo int; v_cod text;
begin
  v_e := _empresa_link(p_slug);
  v_c := _cliente_token(v_e.id, p_token);
  if v_c.id is null then return jsonb_build_object('erro', 'Entre na sua conta primeiro.', 'sair', true); end if;
  if (_mc_cfg(v_e.id)).empresa_id is not null then
    return _mc_trocar(v_e.id, v_c.id, p_recompensa, 'app');
  end if;
  -- clube de pontos antigo (outras barbearias)
  perform 1 from clientes where id = v_c.id for update;
  select * into v_rec from recompensas where id = p_recompensa and empresa_id = v_e.id and ativo;
  if v_rec.id is null then return jsonb_build_object('erro', 'Prêmio não encontrado.'); end if;
  v_saldo := saldo_pontos(v_c.id);
  if v_saldo < v_rec.pontos then
    return jsonb_build_object('erro', format('Faltam %s pontos para este prêmio.', v_rec.pontos - v_saldo));
  end if;
  loop
    v_cod := _codigo_curto();
    exit when not exists (select 1 from resgates where empresa_id = v_e.id and codigo = v_cod);
  end loop;
  insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao) values (v_e.id, v_c.id, -v_rec.pontos, 'resgate', v_rec.nome);
  insert into resgates (empresa_id, cliente_id, recompensa_id, nome, pontos, codigo) values (v_e.id, v_c.id, v_rec.id, v_rec.nome, v_rec.pontos, v_cod);
  return jsonb_build_object('ok', true, 'codigo', v_cod, 'saldo', v_saldo - v_rec.pontos);
end $$;

-- 6) APP DO CLIENTE ----------------------------------------------------
create or replace function public._mc_premios(p_eid uuid, p_catalogo text) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'descricao', descricao, 'pontos', pontos,
           'esgotado', estoque is not null and estoque <= 0) order by ordem, pontos), '[]'::jsonb)
    from recompensas where empresa_id = p_eid and ativo and catalogo = p_catalogo
$$;

create or replace function public.cliente_meu_clube(p_slug text, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v_e empresas; v_c clientes; v_cfg clube_config; v_cat text; v_cc clube_categorias; v_u planos_cliente_usos;
        v_seq record; v_ven record; v_cart text; v_out jsonb; v_cats jsonb; v_pres jsonb; v_hoje date := _dia_sp();
begin
  v_e := _empresa_link(p_slug);
  if v_e.id is null then return jsonb_build_object('ativo', false); end if;
  v_cfg := _mc_cfg(v_e.id);
  if v_cfg.empresa_id is null then return jsonb_build_object('ativo', false); end if;
  select jsonb_agg(jsonb_build_object('codigo', codigo, 'nome', nome, 'cor', cor, 'cor2', cor2, 'multiplicador', multiplicador,
           'beneficios', beneficios, 'presente', presente_nome) order by ordem) into v_cats
    from clube_categorias where empresa_id = v_e.id;
  v_out := jsonb_build_object('ativo', true, 'barbearia', v_e.nome, 'clube_nome', 'Meu Clube',
    'validade_meses', v_cfg.validade_meses, 'regulamento', v_cfg.regulamento, 'categorias', v_cats,
    'catalogo', jsonb_build_object('avulso', _mc_premios(v_e.id, 'avulso'), 'assinante', _mc_premios(v_e.id, 'assinante')));
  v_c := _cliente_token(v_e.id, p_token);
  if v_c.id is null then return v_out; end if;

  v_u := _mc_assinatura(v_e.id, v_c.id);
  v_cat := mc_categoria(v_e.id, v_c.id);
  select * into v_cc from clube_categorias where empresa_id = v_e.id and codigo = v_cat;
  v_cart := case when v_u.id is not null then 'assinante' else 'avulso' end;
  select min(l.vence) d, sum(l.restante) p into v_ven from (
    select * from _mc_lotes(v_e.id, v_c.id, 'avulso') union all select * from _mc_lotes(v_e.id, v_c.id, 'assinante')) l
   where l.restante > 0 and l.vence >= v_hoje and l.vence <= v_hoje + v_cfg.aviso_vencer_dias;
  if coalesce(v_cc.presente_nome, '') <> '' and v_u.id is not null then
    select * into v_seq from mc_sequencia(v_e.id, v_c.id, v_cc.presente_meses);
    v_pres := jsonb_build_object('nome', v_cc.presente_nome, 'meses', v_cc.presente_meses, 'seguidas', v_seq.seguidas,
      'faltam', v_cc.presente_meses - v_seq.seguidas,
      'disponiveis', (select coalesce(jsonb_agg(jsonb_build_object('nome', presente_nome, 'desde', conquistado_em)), '[]'::jsonb)
                        from clube_presentes where empresa_id = v_e.id and cliente_id = v_c.id and status = 'disponivel'));
  end if;
  return v_out || jsonb_build_object(
    'cliente', jsonb_build_object('nome', split_part(coalesce(v_c.nome, ''), ' ', 1), 'nome_completo', v_c.nome,
       'membro_desde', to_char(coalesce(v_c.criado_em, now()), 'MM/YYYY')),
    'categoria', jsonb_build_object('codigo', v_cat, 'nome', v_cc.nome, 'cor', v_cc.cor, 'cor2', v_cc.cor2,
       'multiplicador', v_cc.multiplicador, 'beneficios', v_cc.beneficios, 'presente', v_cc.presente_nome,
       'mensagem', replace(replace(coalesce(v_cc.mensagem, ''), '{nome}', split_part(coalesce(v_c.nome, ''), ' ', 1)), '{barbearia}', v_e.nome)),
    'assinante', v_u.id is not null,
    'adimplente', _mc_adimplente(v_e.id, v_u),
    'carteira', v_cart,
    'saldos', jsonb_build_object('avulso', mc_saldo(v_e.id, v_c.id, 'avulso'), 'assinante', mc_saldo(v_e.id, v_c.id, 'assinante')),
    'vencer', case when coalesce(v_ven.p, 0) > 0 then jsonb_build_object('pontos', v_ven.p, 'data', v_ven.d) end,
    'presente', v_pres,
    'extrato', (select coalesce(jsonb_agg(x order by x->>'quando' desc), '[]'::jsonb) from (
        select jsonb_build_object('quando', m.criado_em, 'pontos', m.pontos, 'tipo', m.tipo, 'carteira', m.carteira,
                 'descricao', m.descricao, 'vence', m.vence_em) x
          from pontos_mov m where m.empresa_id = v_e.id and m.cliente_id = v_c.id order by m.criado_em desc limit 60) t),
    'resgates', (select coalesce(jsonb_agg(jsonb_build_object('nome', r.nome, 'pontos', r.pontos, 'codigo', r.codigo,
                   'status', r.status, 'quando', r.criado_em, 'usado_em', r.usado_em, 'carteira', r.carteira) order by r.criado_em desc), '[]'::jsonb)
                   from (select * from resgates where empresa_id = v_e.id and cliente_id = v_c.id order by criado_em desc limit 30) r));
end $$;

-- 7) PAINEL (só administrador) ----------------------------------------
create or replace function public.mc_painel() returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_cfg clube_config; v_ini timestamptz; v_hoje date := _dia_sp();
begin
  perform _mc_garantir(v_eid);
  select * into v_cfg from clube_config where empresa_id = v_eid;
  v_ini := date_trunc('month', v_hoje::timestamp) at time zone 'America/Sao_Paulo';
  return jsonb_build_object(
    'config', to_jsonb(v_cfg),
    'ativo', v_cfg.modo = 'meu_clube' and v_cfg.inicio is not null,
    'categorias', (select jsonb_agg(to_jsonb(c) order by c.ordem) from clube_categorias c where c.empresa_id = v_eid),
    'premios', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('trocas',
                  (select count(*) from resgates s where s.recompensa_id = r.id and s.status <> 'cancelado')) order by r.catalogo, r.ordem, r.pontos), '[]'::jsonb)
                  from recompensas r where r.empresa_id = v_eid),
    'campanhas', (select coalesce(jsonb_agg(to_jsonb(c) order by c.inicio desc), '[]'::jsonb) from clube_campanhas c where c.empresa_id = v_eid),
    'planos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'preco', p.preco, 'ativo', p.ativo,
                  'clube_categoria', p.clube_categoria, 'clube_equivalente_id', p.clube_equivalente_id,
                  'assinantes', (select count(*) from planos_cliente_usos u where u.plano_id = p.id and u.status = 'ativo')) order by p.preco desc), '[]'::jsonb)
                 from planos_cliente p where p.empresa_id = v_eid
                  and (p.ativo or exists (select 1 from planos_cliente_usos u where u.plano_id = p.id and u.status = 'ativo'))),
    'kpis', jsonb_build_object(
       'pontos_mes', (select coalesce(sum(pontos), 0) from pontos_mov where empresa_id = v_eid and tipo in ('ganho','atendimento') and criado_em >= v_ini),
       'trocas_mes', (select count(*) from resgates where empresa_id = v_eid and status <> 'cancelado' and criado_em >= v_ini),
       'pendentes', (select count(*) from resgates where empresa_id = v_eid and status = 'pendente'),
       'saldo_aberto', (select coalesce(sum(pontos), 0) from pontos_mov where empresa_id = v_eid),
       'presentes', (select count(*) from clube_presentes where empresa_id = v_eid and status = 'disponivel')),
    'resgates_pendentes', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome, 'codigo', r.codigo, 'pontos', r.pontos,
                  'cliente', c.nome, 'cliente_id', c.id, 'quando', r.criado_em, 'carteira', r.carteira) order by r.criado_em), '[]'::jsonb)
                  from resgates r join clientes c on c.id = r.cliente_id where r.empresa_id = v_eid and r.status = 'pendente'),
    'presentes', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'cliente', c.nome, 'cliente_id', c.id, 'presente', p.presente_nome,
                  'categoria', p.categoria, 'desde', p.conquistado_em) order by p.conquistado_em), '[]'::jsonb)
                  from clube_presentes p join clientes c on c.id = p.cliente_id where p.empresa_id = v_eid and p.status = 'disponivel'));
end $$;

create or replace function public.mc_membros(p_busca text default null, p_categoria text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_q text := nullif(trim(coalesce(p_busca, '')), '');
begin
  return (select coalesce(jsonb_agg(x order by x->>'ordem', x->>'nome'), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'nome', c.nome, 'whatsapp', c.whatsapp, 'categoria', k.cat,
             'ordem', case k.cat when 'diamond' then 1 when 'platinum' then 2 when 'gold' then 3 else 4 end,
             'manual', m.categoria_manual, 'plano', p.nome, 'plano_categoria', p.clube_categoria,
             'mensal', _mc_mensal(u), 'adimplente', _mc_adimplente(v_eid, u),
             'equivalente', (select jsonb_build_object('nome', q.nome, 'preco', q.preco) from planos_cliente q where q.id = p.clube_equivalente_id),
             'avulso', mc_saldo(v_eid, c.id, 'avulso'), 'assinante', mc_saldo(v_eid, c.id, 'assinante')) x
      from clientes c
      left join lateral (select * from _mc_assinatura(v_eid, c.id)) u on true
      left join planos_cliente p on p.id = u.plano_id
      left join clube_membros m on m.empresa_id = v_eid and m.cliente_id = c.id
      cross join lateral (select mc_categoria(v_eid, c.id) cat) k
     where c.empresa_id = v_eid and c.excluido_em is null
       and (u.id is not null or exists (select 1 from pontos_mov pm where pm.cliente_id = c.id) or v_q is not null)
       and (v_q is null or c.nome ilike '%' || v_q || '%' or regexp_replace(coalesce(c.whatsapp, ''), '\D', '', 'g') like '%' || regexp_replace(v_q, '\D', '', 'g') || '%' and regexp_replace(v_q, '\D', '', 'g') <> '')
       and (p_categoria is null or p_categoria = '' or k.cat = p_categoria)
     limit 300) t);
end $$;

create or replace function public.mc_cliente(p_cliente uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_c clientes; v_u planos_cliente_usos; v_cat text; v_cc clube_categorias; v_seq record;
begin
  select * into v_c from clientes where id = p_cliente and empresa_id = v_eid;
  if v_c.id is null then raise exception 'Cliente não encontrado.'; end if;
  v_u := _mc_assinatura(v_eid, v_c.id);
  v_cat := mc_categoria(v_eid, v_c.id);
  select * into v_cc from clube_categorias where empresa_id = v_eid and codigo = v_cat;
  select * into v_seq from mc_sequencia(v_eid, v_c.id, coalesce(v_cc.presente_meses, 12));
  return jsonb_build_object('id', v_c.id, 'nome', v_c.nome, 'whatsapp', v_c.whatsapp, 'categoria', v_cat,
    'manual', (select categoria_manual from clube_membros where empresa_id = v_eid and cliente_id = v_c.id),
    'obs', (select obs from clube_membros where empresa_id = v_eid and cliente_id = v_c.id),
    'plano', (select nome from planos_cliente where id = v_u.plano_id), 'mensal', _mc_mensal(v_u), 'adimplente', _mc_adimplente(v_eid, v_u),
    'saldos', jsonb_build_object('avulso', mc_saldo(v_eid, v_c.id, 'avulso'), 'assinante', mc_saldo(v_eid, v_c.id, 'assinante')),
    'sequencia', jsonb_build_object('seguidas', v_seq.seguidas, 'meses', v_cc.presente_meses, 'presente', v_cc.presente_nome),
    'extrato', (select coalesce(jsonb_agg(to_jsonb(m) order by m.criado_em desc), '[]'::jsonb)
                  from (select criado_em, pontos, tipo, carteira, descricao, vence_em from pontos_mov
                         where cliente_id = v_c.id and empresa_id = v_eid order by criado_em desc limit 120) m),
    'resgates', (select coalesce(jsonb_agg(to_jsonb(r) order by r.criado_em desc), '[]'::jsonb)
                   from (select id, nome, pontos, codigo, status, carteira, criado_em, usado_em from resgates
                          where cliente_id = v_c.id and empresa_id = v_eid order by criado_em desc limit 50) r),
    'presentes', (select coalesce(jsonb_agg(to_jsonb(p) order by p.ciclo), '[]'::jsonb)
                    from (select id, ciclo, presente_nome, status, conquistado_em, entregue_em from clube_presentes
                           where cliente_id = v_c.id and empresa_id = v_eid and status <> 'sem_presente') p),
    'premios', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'pontos', pontos, 'catalogo', catalogo,
                  'esgotado', estoque is not null and estoque <= 0) order by catalogo, pontos), '[]'::jsonb)
                  from recompensas where empresa_id = v_eid and ativo));
end $$;

create or replace function public.mc_config_salvar(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_cfg clube_config;
begin
  perform _mc_garantir(v_eid);
  update clube_config set
    modo            = case when (p ? 'ativo') then case when (p->>'ativo')::boolean then 'meu_clube' else 'classico' end else modo end,
    inicio          = case when (p->>'ativo')::boolean is true then coalesce(nullif(p->>'inicio', '')::date, inicio, _dia_sp())
                           else coalesce(nullif(p->>'inicio', '')::date, inicio) end,
    presente_desde  = case when p ? 'presente_desde' then nullif(p->>'presente_desde', '')::date else presente_desde end,
    validade_meses  = coalesce(nullif(p->>'validade_meses', '')::int, validade_meses),
    meta_custo_pct  = coalesce(nullif(p->>'meta_custo_pct', '')::numeric, meta_custo_pct),
    aviso_perto_pct = coalesce(nullif(p->>'aviso_perto_pct', '')::int, aviso_perto_pct),
    aviso_vencer_dias = coalesce(nullif(p->>'aviso_vencer_dias', '')::int, aviso_vencer_dias),
    avisos_ativos   = coalesce((p->>'avisos_ativos')::boolean, avisos_ativos),
    categorias_fin  = case when jsonb_typeof(p->'categorias_fin') = 'array'
                           then array(select jsonb_array_elements_text(p->'categorias_fin')) else categorias_fin end,
    regulamento     = case when p ? 'regulamento' then nullif(p->>'regulamento', '') else regulamento end,
    atualizado_em   = now()
  where empresa_id = v_eid returning * into v_cfg;
  return jsonb_build_object('ok', true, 'config', to_jsonb(v_cfg));
end $$;

create or replace function public.mc_categoria_salvar(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_c clube_categorias;
begin
  perform _mc_garantir(v_eid);
  update clube_categorias set
    nome = coalesce(nullif(trim(p->>'nome'), ''), nome),
    cor  = coalesce(nullif(p->>'cor', ''), cor),
    cor2 = case when p ? 'cor2' then nullif(p->>'cor2', '') else cor2 end,
    multiplicador  = coalesce(nullif(p->>'multiplicador', '')::numeric, multiplicador),
    mensal_min     = case when p ? 'mensal_min' then nullif(p->>'mensal_min', '')::numeric else mensal_min end,
    presente_nome  = case when p ? 'presente_nome' then nullif(trim(p->>'presente_nome'), '') else presente_nome end,
    presente_meses = coalesce(nullif(p->>'presente_meses', '')::int, presente_meses),
    presente_custo = coalesce(nullif(p->>'presente_custo', '')::numeric, presente_custo),
    mensagem       = case when p ? 'mensagem' then p->>'mensagem' else mensagem end,
    beneficios     = case when jsonb_typeof(p->'beneficios') = 'array'
                          then array(select trim(x) from jsonb_array_elements_text(p->'beneficios') x where trim(x) <> '') else beneficios end
  where empresa_id = v_eid and codigo = p->>'codigo' returning * into v_c;
  if v_c.id is null then raise exception 'Categoria não encontrada.'; end if;
  return jsonb_build_object('ok', true, 'categoria', to_jsonb(v_c));
end $$;

create or replace function public.mc_recompensa_salvar(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_r recompensas; v_id uuid := nullif(p->>'id', '')::uuid;
begin
  if coalesce(nullif(p->>'pontos', '')::int, 0) <= 0 then raise exception 'Informe quantos pontos o prêmio custa.'; end if;
  if coalesce(trim(p->>'nome'), '') = '' then raise exception 'Informe o nome do prêmio.'; end if;
  if v_id is null then
    insert into recompensas (empresa_id, nome, descricao, pontos, ativo, ordem, catalogo, estoque, custo)
    values (v_eid, trim(p->>'nome'), nullif(p->>'descricao', ''), (p->>'pontos')::int, coalesce((p->>'ativo')::boolean, true),
            coalesce(nullif(p->>'ordem', '')::int, 0), coalesce(nullif(p->>'catalogo', ''), 'avulso'),
            nullif(p->>'estoque', '')::int, coalesce(nullif(p->>'custo', '')::numeric, 0))
    returning * into v_r;
  else
    update recompensas set nome = trim(p->>'nome'), descricao = nullif(p->>'descricao', ''), pontos = (p->>'pontos')::int,
           ativo = coalesce((p->>'ativo')::boolean, ativo), ordem = coalesce(nullif(p->>'ordem', '')::int, ordem),
           catalogo = coalesce(nullif(p->>'catalogo', ''), catalogo), estoque = nullif(p->>'estoque', '')::int,
           custo = coalesce(nullif(p->>'custo', '')::numeric, custo)
     where id = v_id and empresa_id = v_eid returning * into v_r;
    if v_r.id is null then raise exception 'Prêmio não encontrado.'; end if;
  end if;
  return jsonb_build_object('ok', true, 'premio', to_jsonb(v_r));
end $$;

create or replace function public.mc_campanha_salvar(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_c clube_campanhas; v_id uuid := nullif(p->>'id', '')::uuid; v_cats text[];
begin
  v_cats := case when jsonb_typeof(p->'categorias') = 'array' then array(select jsonb_array_elements_text(p->'categorias')) end;
  if v_id is null then
    insert into clube_campanhas (empresa_id, nome, inicio, fim, fator, categorias, ativo)
    values (v_eid, coalesce(nullif(trim(p->>'nome'), ''), 'Campanha'), (p->>'inicio')::date, (p->>'fim')::date,
            coalesce(nullif(p->>'fator', '')::numeric, 2), v_cats, coalesce((p->>'ativo')::boolean, true))
    returning * into v_c;
  else
    update clube_campanhas set nome = coalesce(nullif(trim(p->>'nome'), ''), nome), inicio = coalesce((p->>'inicio')::date, inicio),
           fim = coalesce((p->>'fim')::date, fim), fator = coalesce(nullif(p->>'fator', '')::numeric, fator),
           categorias = case when p ? 'categorias' then v_cats else categorias end, ativo = coalesce((p->>'ativo')::boolean, ativo)
     where id = v_id and empresa_id = v_eid returning * into v_c;
    if v_c.id is null then raise exception 'Campanha não encontrada.'; end if;
  end if;
  return jsonb_build_object('ok', true, 'campanha', to_jsonb(v_c));
end $$;

create or replace function public.mc_membro_salvar(p_cliente uuid, p_categoria text, p_obs text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin();
begin
  if not exists (select 1 from clientes where id = p_cliente and empresa_id = v_eid) then raise exception 'Cliente não encontrado.'; end if;
  insert into clube_membros (empresa_id, cliente_id, categoria_manual, obs)
  values (v_eid, p_cliente, nullif(p_categoria, ''), nullif(p_obs, ''))
  on conflict (empresa_id, cliente_id) do update set categoria_manual = excluded.categoria_manual, obs = excluded.obs, atualizado_em = now();
  return jsonb_build_object('ok', true, 'categoria', mc_categoria(v_eid, p_cliente));
end $$;

create or replace function public.mc_plano_salvar(p_plano uuid, p_categoria text, p_equivalente uuid default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin();
begin
  update planos_cliente set clube_categoria = nullif(p_categoria, ''), clube_equivalente_id = p_equivalente
   where id = p_plano and empresa_id = v_eid;
  if not found then raise exception 'Plano não encontrado.'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.mc_ajustar(p_cliente uuid, p_carteira text, p_pontos int, p_motivo text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_cfg clube_config;
begin
  if not exists (select 1 from clientes where id = p_cliente and empresa_id = v_eid) then raise exception 'Cliente não encontrado.'; end if;
  if coalesce(p_pontos, 0) = 0 then raise exception 'Informe os pontos.'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escreva o motivo do ajuste.'; end if;
  select * into v_cfg from clube_config where empresa_id = v_eid;
  insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira, vence_em)
  values (v_eid, p_cliente, p_pontos, 'ajuste', left(trim(p_motivo), 120), coalesce(nullif(p_carteira, ''), 'avulso'),
          case when p_pontos > 0 then (_dia_sp() + make_interval(months => coalesce(v_cfg.validade_meses, 18)))::date end);
  return jsonb_build_object('ok', true, 'saldo', mc_saldo(v_eid, p_cliente, coalesce(nullif(p_carteira, ''), 'avulso')));
end $$;

create or replace function public.mc_resgatar_balcao(p_cliente uuid, p_recompensa uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin();
begin
  if not exists (select 1 from clientes where id = p_cliente and empresa_id = v_eid) then raise exception 'Cliente não encontrado.'; end if;
  return _mc_trocar(v_eid, p_cliente, p_recompensa, 'balcao');
end $$;

create or replace function public.mc_resgate_cancelar(p_resgate uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_r resgates; v_cfg clube_config;
begin
  update resgates set status = 'cancelado', cancelado_em = now()
   where id = p_resgate and empresa_id = v_eid and status = 'pendente' returning * into v_r;
  if v_r.id is null then return jsonb_build_object('erro', 'Só dá para cancelar troca que ainda não foi usada.'); end if;
  select * into v_cfg from clube_config where empresa_id = v_eid;
  insert into pontos_mov (empresa_id, cliente_id, pontos, tipo, descricao, carteira, resgate_id, vence_em)
  values (v_eid, v_r.cliente_id, v_r.pontos, 'devolucao', 'Troca cancelada: ' || v_r.nome, v_r.carteira, v_r.id,
          (_dia_sp() + make_interval(months => coalesce(v_cfg.validade_meses, 18)))::date);
  update recompensas set estoque = estoque + 1 where id = v_r.recompensa_id and estoque is not null;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.mc_presente_entregar(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin();
begin
  update clube_presentes set status = 'entregue', entregue_em = now() where id = p_id and empresa_id = v_eid and status = 'disponivel';
  if not found then return jsonb_build_object('erro', 'Presente não encontrado ou já entregue.'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- 8) CUSTO DOS PRÊMIOS -------------------------------------------------
create or replace function public.mc_custos(p_mes date default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_eid uuid := _eid_admin(); v_cfg clube_config; v_mes date; v_serie jsonb; v_atual jsonb;
begin
  perform _mc_garantir(v_eid);
  select * into v_cfg from clube_config where empresa_id = v_eid;
  v_mes := date_trunc('month', coalesce(p_mes, _dia_sp()))::date;
  with meses as (
    select (v_mes - make_interval(months => g))::date m from generate_series(0, 5) g
  ), calc as (
    select m,
      (select coalesce(sum(valor), 0) from financeiro f where f.empresa_id = v_eid and f.tipo = 'entrada' and f.pago
          and f.categoria = any (v_cfg.categorias_fin) and f.data >= m and f.data < (m + interval '1 month')::date) receita,
      (select coalesce(sum(r.custo), 0) from resgates r where r.empresa_id = v_eid and r.status = 'usado'
          and (r.usado_em at time zone 'America/Sao_Paulo')::date >= m and (r.usado_em at time zone 'America/Sao_Paulo')::date < (m + interval '1 month')::date) premios,
      (select coalesce(sum(p.custo), 0) from clube_presentes p where p.empresa_id = v_eid and p.status = 'entregue'
          and (p.entregue_em at time zone 'America/Sao_Paulo')::date >= m and (p.entregue_em at time zone 'America/Sao_Paulo')::date < (m + interval '1 month')::date) presentes,
      (select count(*) from resgates r where r.empresa_id = v_eid and r.status = 'usado'
          and (r.usado_em at time zone 'America/Sao_Paulo')::date >= m and (r.usado_em at time zone 'America/Sao_Paulo')::date < (m + interval '1 month')::date) trocas
    from meses
  )
  select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'), 'receita', receita, 'premios', premios, 'presentes', presentes,
           'trocas', trocas, 'custo', premios + presentes,
           'pct', case when receita > 0 then round((premios + presentes) * 100 / receita, 2) end) order by m)
    into v_serie from calc;
  v_atual := v_serie -> (jsonb_array_length(v_serie) - 1);
  return jsonb_build_object('mes', to_char(v_mes, 'YYYY-MM'), 'meta_pct', v_cfg.meta_custo_pct, 'atual', v_atual, 'serie', v_serie,
    'comprometido', jsonb_build_object(
       'trocas_pendentes', (select coalesce(sum(custo), 0) from resgates where empresa_id = v_eid and status = 'pendente'),
       'presentes_a_entregar', (select coalesce(sum(custo), 0) from clube_presentes where empresa_id = v_eid and status = 'disponivel')),
    'sem_custo', (select coalesce(jsonb_agg(nome order by nome), '[]'::jsonb) from recompensas where empresa_id = v_eid and ativo and coalesce(custo, 0) = 0),
    'por_premio', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'trocas', n, 'custo', c) order by c desc), '[]'::jsonb) from (
        select r.nome, count(*) n, sum(r.custo) c from resgates r where r.empresa_id = v_eid and r.status = 'usado'
           and (r.usado_em at time zone 'America/Sao_Paulo')::date >= v_mes
           and (r.usado_em at time zone 'America/Sao_Paulo')::date < (v_mes + interval '1 month')::date group by r.nome) t));
end $$;

-- 9) PERMISSÕES DAS FUNÇÕES -------------------------------------------
do $$ declare f text; begin
  foreach f in array array[
    'public._mc_garantir(uuid)','public._mc_cfg(uuid)','public._mc_assinatura(uuid,uuid)','public._mc_adimplente(uuid,public.planos_cliente_usos)',
    'public._mc_mensal(public.planos_cliente_usos)','public.mc_categoria(uuid,uuid)','public._mc_lotes(uuid,uuid,text)','public.mc_saldo(uuid,uuid,text)',
    'public.mc_sequencia(uuid,uuid,int)','public._mc_avisar(uuid,uuid,text)',
    'public._mc_acertar(uuid,uuid,uuid,uuid,int,text,text,numeric,uuid,text,date,uuid)','public._mc_calcular(uuid,uuid,numeric,date,boolean)',
    'public.fn_mc_financeiro()','public.fn_mc_pedido()','public.mc_rotina()','public._mc_trocar(uuid,uuid,uuid,text)','public._mc_premios(uuid,text)']
  loop execute format('revoke execute on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array[
    'public.mc_painel()','public.mc_membros(text,text)','public.mc_cliente(uuid)','public.mc_config_salvar(jsonb)','public.mc_categoria_salvar(jsonb)',
    'public.mc_recompensa_salvar(jsonb)','public.mc_campanha_salvar(jsonb)','public.mc_membro_salvar(uuid,text,text)','public.mc_plano_salvar(uuid,text,uuid)',
    'public.mc_ajustar(uuid,text,int,text)','public.mc_resgatar_balcao(uuid,uuid)','public.mc_resgate_cancelar(uuid)',
    'public.mc_presente_entregar(uuid)','public.mc_custos(date)']
  loop execute format('revoke execute on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
  foreach f in array array['public.cliente_meu_clube(text,text)','public.cliente_resgatar(text,text,uuid)'] loop
    execute format('revoke execute on function %s from public', f); execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
  execute 'grant execute on function public.mc_rotina() to service_role';
end $$;

-- 10) ROTINA TODO DIA ÀS 6h07 (horário de Brasília) -------------------
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'meu-clube-diario';
    perform cron.schedule('meu-clube-diario', '7 9 * * *', 'select public.mc_rotina()');
  end if;
end $$;

-- pronto. Para ligar o Meu Clube numa barbearia: painel > Meu Clube > Regras > Ligar.
