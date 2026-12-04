-- Bat-Sinal do Time Humilde — Schema & Seed (100% Idempotente)
-- Execute no SQL Editor do Supabase (pode rodar múltiplas vezes com segurança).

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. Tabelas
-- ============================================================================

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 30 and char_length(name) <= 30),
  avatar integer not null check (avatar between 1 and 16),
  catchphrase text not null default '' check (char_length(catchphrase) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists public.signals (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  character_name text not null,
  character_avatar integer not null check (character_avatar between 1 and 16),
  character_catchphrase text not null default '',
  reason text not null check (reason in ('jogar', 'call', 'role', 'emergencia')),
  message text not null default '' check (char_length(message) <= 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  ended_at timestamptz
);

create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  signal_id uuid not null references public.signals(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  character_name text not null,
  character_avatar integer not null check (character_avatar between 1 and 16),
  status text not null check (status in ('chegando', 'cinco', 'nao_da')),
  first_responded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (signal_id, member_id)
);

-- ============================================================================
-- 2. Índices
-- ============================================================================

create index if not exists idx_signals_created_at
  on public.signals (created_at desc);

create index if not exists idx_signals_member_created
  on public.signals (member_id, created_at desc);

create index if not exists idx_responses_signal_id
  on public.responses (signal_id);

create index if not exists idx_characters_member_id
  on public.characters (member_id);

create index if not exists idx_push_subscriptions_member_id
  on public.push_subscriptions (member_id);

-- ============================================================================
-- 3. Row Level Security & Permissões
-- ============================================================================

alter table public.members enable row level security;
alter table public.characters enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.signals enable row level security;
alter table public.responses enable row level security;

grant usage on schema public to anon, authenticated, service_role;

revoke all on public.members, public.characters, public.push_subscriptions, public.signals, public.responses
  from anon, authenticated;

grant select on public.members, public.characters, public.signals, public.responses
  to anon, authenticated;

grant all on public.members, public.characters, public.push_subscriptions, public.signals, public.responses
  to service_role;

-- Políticas de leitura pública (anon/authenticated) apenas nas 4 tabelas públicas.
-- push_subscriptions permanece sem políticas e sem grants para o navegador.
drop policy if exists members_select_all on public.members;
create policy members_select_all
  on public.members
  for select
  using (true);

drop policy if exists characters_select_all on public.characters;
create policy characters_select_all
  on public.characters
  for select
  using (true);

drop policy if exists signals_select_all on public.signals;
create policy signals_select_all
  on public.signals
  for select
  using (true);

drop policy if exists responses_select_all on public.responses;
create policy responses_select_all
  on public.responses
  for select
  using (true);

-- ============================================================================
-- 4. Realtime (apenas signals, responses, characters)
-- ============================================================================

do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array['signals', 'responses', 'characters'] loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  end if;
end $$;

-- ============================================================================
-- 5. RPCs Atômicas (somente service_role)
-- ============================================================================

create or replace function public.fire_signal(
  p_member_id uuid,
  p_character_id uuid,
  p_reason text,
  p_message text default ''
)
returns public.signals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_message text;
  v_character public.characters%rowtype;
  v_last_created timestamptz;
  v_elapsed_seconds double precision;
  v_remaining_seconds integer;
  v_signal public.signals%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('bat_sinal_fire_lock'));

  v_message := trim(coalesce(p_message, ''));

  if p_reason is null or p_reason not in ('jogar', 'call', 'role', 'emergencia') then
    raise exception 'INVALID_INPUT' using errcode = 'P0001';
  end if;

  if char_length(v_message) > 80 then
    raise exception 'INVALID_INPUT' using errcode = 'P0001';
  end if;

  select *
  into v_character
  from public.characters
  where id = p_character_id
    and member_id = p_member_id;

  if not found then
    raise exception 'CHARACTER_NOT_OWNED' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.signals
    where ended_at is null
      and expires_at > now()
  ) then
    raise exception 'ACTIVE_SIGNAL' using errcode = 'P0001';
  end if;

  select max(created_at)
  into v_last_created
  from public.signals
  where member_id = p_member_id;

  if v_last_created is not null then
    v_elapsed_seconds := extract(epoch from (now() - v_last_created));
    if v_elapsed_seconds < 120 then
      v_remaining_seconds := greatest(1, ceil(120 - v_elapsed_seconds)::integer);
      raise exception 'COOLDOWN:%', v_remaining_seconds using errcode = 'P0001';
    end if;
  end if;

  insert into public.signals (
    member_id,
    character_id,
    character_name,
    character_avatar,
    character_catchphrase,
    reason,
    message
  )
  values (
    p_member_id,
    v_character.id,
    v_character.name,
    v_character.avatar,
    v_character.catchphrase,
    p_reason,
    v_message
  )
  returning *
  into v_signal;

  return v_signal;
end;
$$;

revoke all on function public.fire_signal(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.fire_signal(uuid, uuid, text, text)
  to service_role;

create or replace function public.delete_character_safe(
  p_member_id uuid,
  p_character_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('char_' || p_member_id::text));

  if not exists (
    select 1
    from public.characters
    where id = p_character_id
      and member_id = p_member_id
  ) then
    raise exception 'CHARACTER_NOT_OWNED' using errcode = 'P0001';
  end if;

  select count(*)
  into v_count
  from public.characters
  where member_id = p_member_id;

  if v_count <= 1 then
    raise exception 'MIN_CHARACTERS' using errcode = 'P0001';
  end if;

  delete from public.characters
  where id = p_character_id
    and member_id = p_member_id;

  return p_character_id;
end;
$$;

revoke all on function public.delete_character_safe(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.delete_character_safe(uuid, uuid)
  to service_role;

-- ============================================================================
-- 6. Seed Idempotente (6 membros + 1 personagem inicial por membro)
-- ============================================================================

insert into public.members (name, sort_order)
values
  ('Renato', 1),
  ('Froner', 2),
  ('Luca Bortoleto', 3),
  ('Miguel', 4),
  ('Lucas Crocco', 5),
  ('Moreti', 6)
on conflict (name) do nothing;

insert into public.characters (member_id, name, avatar, catchphrase)
select
  m.id,
  seed.char_name,
  seed.avatar,
  seed.catchphrase
from (
  values
    ('Renato', 'Renatinho', 1, 'Cheguei. Pode começar a humildade.'),
    ('Froner', 'Hemanzinho', 2, 'Eu tenho a força! (de vontade, às vezes)'),
    ('Luca Bortoleto', 'Seaman', 3, 'Navegando até aí, se a maré deixar.'),
    ('Miguel', 'Meu bebezinho', 4, 'Só vou se tiver lanchinho.'),
    ('Lucas Crocco', 'Chamyto', 5, 'Pequeno no tamanho, gigante na humildade.'),
    ('Moreti', 'Valentino', 6, 'Chego em 5... minutos ou voltas.')
) as seed(member_name, char_name, avatar, catchphrase)
join public.members m
  on m.name = seed.member_name
where not exists (
  select 1
  from public.characters c
  where c.member_id = m.id
);
