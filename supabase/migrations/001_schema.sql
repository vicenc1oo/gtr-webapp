-- ============================================================
-- GTR WebApp · Schema completo (baseline consolidado)
--
-- Consolida o schema, políticas RLS, funções e storage necessários
-- para uma instalação nova. Pensado para ser aplicado uma única vez
-- num projeto Supabase vazio (SQL Editor ou `supabase db push`).
-- ============================================================

create schema if not exists gtr_migrations;
create table if not exists gtr_migrations.applied (
  version text primary key,
  applied_at timestamptz not null default now()
);

do $migration$
begin
  if exists (select 1 from gtr_migrations.applied where version = '001_schema') then
    raise notice 'Migração 001_schema já aplicada: nada a fazer.';
    return;
  end if;

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Tipos
-- ------------------------------------------------------------

do $$
begin
  create type public.app_role as enum ('admin', 'ginasta', 'treinador');
exception
  when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- Tabelas
-- ------------------------------------------------------------

-- Papéis dos utilizadores (só o dashboard/service_role escreve aqui)
create table if not exists public.app_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'ginasta',
  athlete_id uuid,
  password_set_at timestamptz,
  created_at timestamptz not null default now()
);

-- Época
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now()
);

insert into public.seasons (label, start_date, end_date)
values ('2026/27', '2026-09-01', '2027-07-31')
on conflict (label) do nothing;

-- Ginastas (valores brutos do índice preservados)
create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  legacy_key text,
  slug text not null,
  name text not null,
  sex char(1) not null check (sex in ('M','F')),
  birth_date date,
  birth_raw text,
  age_at_season smallint,
  index_category text not null check (index_category in ('Infantis','Iniciados','Juvenis','Juniores','Seniores')),
  trs text,
  dmt1_raw text,
  dmt2_raw text,
  tr1_raw text,
  tr2_raw text,
  tr_team_number text,
  dmt_team_number text,
  photo_path text,
  archived_at timestamptz,
  row_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists athletes_season_idx on public.athletes(season_id);
create index if not exists athletes_archived_at_idx on public.athletes(archived_at);
create unique index if not exists athletes_season_slug_idx
  on public.athletes (season_id, slug);

comment on column public.athletes.tr_team_number is
  'Número da equipa de Trampolim (definido manualmente pelo admin)';
comment on column public.athletes.dmt_team_number is
  'Número da equipa de Duplo-Mini-Trampolim (definido manualmente pelo admin)';
comment on column public.athletes.archived_at is
  'Ginasta arquivado: desaparece do Mapa Geral, mas perfil, séries e fotografia são mantidos.';

-- Dados editáveis da ficha individual
create table if not exists public.athlete_profiles (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  observations text not null default '',
  links jsonb not null default '[]'::jsonb,
  tr_progress jsonb not null default '[]'::jsonb,
  dmt_progress jsonb not null default '[]'::jsonb,
  dmt_extra_passes jsonb not null default '[]'::jsonb,
  dmt_extra_series jsonb not null default '[]'::jsonb,
  tr_extra_series jsonb not null default '[]'::jsonb,
  dmt_target_score text,
  updated_at timestamptz not null default now()
);

comment on column public.athlete_profiles.dmt_target_score is
  'Nota final alvo do ginasta no DMT; substitui a meta do preset.';

-- Séries oficiais TR (+ presets personalizados do catálogo)
create table if not exists public.tr_routines (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  division text not null check (division in ('Base','1ª')),
  category text not null,
  code text not null,
  label text not null,
  dd text,
  exec_target text,
  note text,
  elements jsonb not null default '[]'::jsonb,
  is_custom boolean not null default false,
  slot text check (slot is null or slot in ('trF1', 'trF2', 'trPlan2')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  notes text,
  updated_at timestamptz not null default now(),
  score jsonb not null default '{}'::jsonb,
  unique (season_id, division, category, code)
);

create index if not exists tr_routines_active_idx
  on public.tr_routines (season_id, division, category, is_active, sort_order);

comment on column public.tr_routines.elements is
  'Elementos TR: [{name, code, dd, direction}]; a DD da série é recalculada por ginasta.';
comment on column public.tr_routines.score is
  'Dados de voo por omissão: {tof, tofCrono, hd, finalScoreManual}.';

-- Séries oficiais DMT (+ presets personalizados do catálogo)
create table if not exists public.dmt_routines (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  division text not null check (division in ('Base','1ª')),
  category text not null,
  pass text not null check (pass in ('F1','F2')),
  code text not null,
  label text not null,
  meta text,
  mount text,
  spotter text,
  dismount text,
  dd text,
  exec text,
  total text,
  elements jsonb not null default '[]'::jsonb,
  is_custom boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  notes text,
  updated_at timestamptz not null default now(),
  unique (season_id, division, category, pass, code)
);

create index if not exists dmt_routines_active_idx
  on public.dmt_routines (season_id, division, category, pass, is_active, sort_order);

comment on column public.dmt_routines.elements is
  'Elementos DMT: [{key: mount|spotter|dismount, name, code, dd}].';

-- Alterações do admin a séries de um ginasta específico
create table if not exists public.athlete_routine_overrides (
  athlete_id uuid references public.athletes(id) on delete cascade,
  slot text not null check (slot in ('trF1','trF2','trPlan2','dmtF1','dmtF2')),
  preset_code text,
  custom_data jsonb,
  updated_at timestamptz not null default now(),
  primary key (athlete_id, slot)
);

-- Colunas configuráveis da tabela de personal bests
create table if not exists public.personal_best_columns (
  key text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  kind text not null check (kind in ('athlete', 'pb')),
  label text not null check (btrim(label) <> ''),
  field text,
  apparatus text check (apparatus is null or apparatus in ('TR', 'DMT')),
  unit text,
  decimals smallint not null default 3 check (decimals between 0 and 3),
  sort_order integer not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'athlete' and field in ('name', 'category', 'sex', 'updated_at') and apparatus is null)
    or (kind = 'pb' and field is null and apparatus is not null)
  )
);

insert into public.personal_best_columns
  (key, kind, label, field, apparatus, unit, decimals, sort_order, visible)
values
  ('name', 'athlete', 'Ginasta', 'name', null, null, 3, 10, true),
  ('category', 'athlete', 'Escalão', 'category', null, null, 3, 20, true),
  ('sex', 'athlete', 'Género', 'sex', null, null, 3, 30, true),
  ('tof_real', 'pb', 'TOF real', null, 'TR', null, 3, 40, true),
  ('tof_crono', 'pb', 'Cronómetro', null, 'TR', null, 3, 50, true)
on conflict (key) do nothing;

-- Personal bests por ginasta e época
create table if not exists public.personal_bests (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  apparatus text not null default 'TR' check (apparatus in ('TR', 'DMT')),
  metric text not null references public.personal_best_columns(key)
    on update cascade,
  value numeric(7,3) not null check (value > 0),
  achieved_on date,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (athlete_id, apparatus, metric)
);

-- Histórico imutável das alterações aos personal bests
create table if not exists public.personal_best_history (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  apparatus text not null,
  metric text not null,
  previous_value numeric(7,3),
  value numeric(7,3),
  achieved_on date,
  action text not null check (action in ('insert', 'update', 'delete')),
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);

create index if not exists personal_best_history_athlete_idx
  on public.personal_best_history (athlete_id, metric, changed_at desc);

-- Catálogo de saltos com DD fixa
create table if not exists public.jump_catalog (
  id uuid primary key default gen_random_uuid(),
  apparatus text not null default 'TR' check (apparatus in ('TR', 'DMT')),
  code text not null,
  code_key text not null,
  name text,
  dd numeric(4, 2) not null check (dd >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (apparatus, code_key)
);

create index if not exists jump_catalog_apparatus_code_idx
  on public.jump_catalog (apparatus, code_key);

-- Catálogo de saltos a treinar (progressão de skills)
create table if not exists public.skill_groups (
  id uuid primary key default gen_random_uuid(),
  apparatus text not null default 'TR' check (apparatus in ('TR', 'DMT')),
  code text not null,
  label text not null,
  category text not null default ''
    check (category in ('', 'simples', 'multiplo', 'triplo')),
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (apparatus, code)
);

comment on column public.skill_groups.category is
  'Categoria manual dos saltos: simples, multiplo, triplo ou vazio (por classificar).';

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.skill_groups(id) on delete cascade,
  code text not null,
  code_key text not null,
  label text not null default '',
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, code_key)
);

create table if not exists public.athlete_skills (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  to_train boolean not null default false,
  performs boolean not null default false,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (athlete_id, skill_id)
);

create table if not exists public.athlete_skill_notes (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  group_id uuid not null references public.skill_groups(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (athlete_id, group_id)
);

create index if not exists skill_groups_apparatus_sort_idx
  on public.skill_groups (apparatus, sort_order, label);
create index if not exists skill_groups_category_sort_idx
  on public.skill_groups (category, sort_order, label);
create index if not exists skills_group_sort_idx
  on public.skills (group_id, sort_order, code);
create index if not exists athlete_skills_athlete_idx
  on public.athlete_skills (athlete_id);
create index if not exists athlete_skills_skill_idx
  on public.athlete_skills (skill_id);
create index if not exists athlete_skill_notes_athlete_idx
  on public.athlete_skill_notes (athlete_id);

-- Auditoria de papéis
create table if not exists public.app_role_audit (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references auth.users(id) on delete cascade,
  target_email text not null,
  old_role public.app_role,
  new_role public.app_role not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_by_email text,
  changed_at timestamptz not null default now()
);

-- Vínculo conta ↔ ginasta
alter table public.app_roles
  drop constraint if exists app_roles_athlete_id_fkey;

alter table public.app_roles
  add constraint app_roles_athlete_id_fkey
  foreign key (athlete_id) references public.athletes(id) on delete set null;

create index if not exists app_roles_athlete_idx
  on public.app_roles (athlete_id);

create unique index if not exists app_roles_one_account_per_athlete
  on public.app_roles (athlete_id)
  where athlete_id is not null;

-- ------------------------------------------------------------
-- Funções
-- ------------------------------------------------------------

-- Papel do utilizador autenticado.
-- security definer + search_path='' evita recursão com RLS em app_roles.
create or replace function public.app_current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role::text
  from public.app_roles
  where user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.app_current_role() from public;
grant execute on function public.app_current_role() to authenticated;

-- Pode editar dados de ginastas (admin ou treinador)?
create or replace function public.app_is_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.app_current_role(), '') in ('admin', 'treinador');
$$;

revoke all on function public.app_is_editor() from public;
grant execute on function public.app_is_editor() to authenticated;

-- Ginasta associado ao utilizador autenticado (null para admin/treinador).
create or replace function public.app_current_athlete_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select athlete_id
  from public.app_roles
  where user_id = (select auth.uid());
$$;

revoke all on function public.app_current_athlete_id() from public;
grant execute on function public.app_current_athlete_id() to authenticated;

-- Slug legível do ginasta (único por época, derivado do nome).
create or replace function public.athlete_slugify(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      trim(both '-' from regexp_replace(
        translate(
          lower(coalesce(p_name, '')),
          'áàâãäéèêëíìîïóòôõöúùûüçñ',
          'aaaaaeeeeiiiiooooouuuucn'
        ),
        '[^a-z0-9]+',
        '-',
        'g'
      )),
      ''
    ),
    'ginasta'
  );
$$;

revoke all on function public.athlete_slugify(text) from public;

create or replace function public.athletes_set_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix integer := 2;
begin
  if new.slug is null or btrim(new.slug) = '' then
    v_base := public.athlete_slugify(new.name);
    v_candidate := v_base;
    while exists (
      select 1
      from public.athletes a
      where a.season_id = new.season_id
        and a.slug = v_candidate
        and a.id <> new.id
    ) loop
      v_candidate := v_base || '-' || v_suffix;
      v_suffix := v_suffix + 1;
    end loop;
    new.slug := v_candidate;
  end if;
  return new;
end;
$$;

revoke all on function public.athletes_set_slug() from public;

drop trigger if exists athletes_set_slug on public.athletes;
create trigger athletes_set_slug
  before insert or update on public.athletes
  for each row execute function public.athletes_set_slug();

-- Auditoria e histórico dos personal bests.
create or replace function public.personal_bests_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

revoke all on function public.personal_bests_touch() from public;

drop trigger if exists personal_bests_touch on public.personal_bests;
create trigger personal_bests_touch
  before insert or update on public.personal_bests
  for each row execute function public.personal_bests_touch();

create or replace function public.personal_best_history_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.personal_best_history
      (athlete_id, apparatus, metric, previous_value, value, achieved_on, action, changed_at, changed_by)
    values
      (old.athlete_id, old.apparatus, old.metric, old.value, null, old.achieved_on,
       'delete', now(), coalesce((select auth.uid()), old.updated_by));
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.value is not distinct from new.value
       and old.achieved_on is not distinct from new.achieved_on then
      return new;
    end if;
    insert into public.personal_best_history
      (athlete_id, apparatus, metric, previous_value, value, achieved_on, action, changed_at, changed_by)
    values
      (new.athlete_id, new.apparatus, new.metric, old.value, new.value, new.achieved_on,
       'update', now(), coalesce(new.updated_by, (select auth.uid())));
    return new;
  end if;

  insert into public.personal_best_history
    (athlete_id, apparatus, metric, previous_value, value, achieved_on, action, changed_at, changed_by)
  values
    (new.athlete_id, new.apparatus, new.metric, null, new.value, new.achieved_on,
     'insert', now(), coalesce(new.updated_by, (select auth.uid())));
  return new;
end;
$$;

revoke all on function public.personal_best_history_log() from public;

drop trigger if exists personal_bests_history on public.personal_bests;
create trigger personal_bests_history
  after insert or update or delete on public.personal_bests
  for each row execute function public.personal_best_history_log();

-- Todo o utilizador novo (convite ou signup) entra como ginasta.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.app_roles (user_id, role)
  values (new.id, 'ginasta'::public.app_role)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Atribuição de papel + ginasta, com auditoria e validação do vínculo.
create or replace function public.set_user_role_by_email(
  p_email text,
  p_role public.app_role,
  p_athlete_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target uuid;
  v_email text;
  v_actor_email text;
  v_old public.app_role;
  v_old_athlete uuid;
  v_admins integer;
begin
  if public.app_current_role() <> 'admin' then
    raise exception 'Apenas administradores podem alterar papéis';
  end if;

  select id, email into v_target, v_email
  from auth.users
  where lower(email) = lower(btrim(p_email));

  if v_target is null then
    raise exception 'Utilizador não encontrado';
  end if;

  if p_role = 'ginasta' then
    if p_athlete_id is null then
      raise exception 'Escolhe o ginasta associado a esta conta';
    end if;

    if not exists (select 1 from public.athletes where id = p_athlete_id) then
      raise exception 'Ginasta não encontrado';
    end if;

    if exists (
      select 1 from public.app_roles
      where athlete_id = p_athlete_id and user_id <> v_target
    ) then
      raise exception 'Este ginasta já está associado a outra conta';
    end if;
  else
    p_athlete_id := null;
  end if;

  select role, athlete_id into v_old, v_old_athlete
  from public.app_roles
  where user_id = v_target;

  if v_old is not distinct from p_role
     and v_old_athlete is not distinct from p_athlete_id then
    return;
  end if;

  -- Nunca deixar a aplicação sem administrador.
  if p_role <> 'admin' then
    select count(*) into v_admins
    from public.app_roles
    where role = 'admin';

    if v_admins = 1 and v_old = 'admin' then
      raise exception 'Não é possível remover o último administrador';
    end if;
  end if;

  select email::text into v_actor_email
  from auth.users
  where id = (select auth.uid());

  insert into public.app_role_audit (
    target_user_id, target_email, old_role, new_role, changed_by, changed_by_email
  )
  values (
    v_target, v_email, v_old, p_role, (select auth.uid()), v_actor_email
  );

  insert into public.app_roles (user_id, role, athlete_id)
  values (v_target, p_role, p_athlete_id)
  on conflict (user_id) do update
    set role = excluded.role,
        athlete_id = excluded.athlete_id;
end;
$$;

revoke all on function public.set_user_role_by_email(text, public.app_role, uuid) from public;
grant execute on function public.set_user_role_by_email(text, public.app_role, uuid) to authenticated;

-- Listagem de utilizadores com papel, ginasta associado e estado da palavra-passe.
create or replace function public.list_users_with_roles()
returns table (
  user_id uuid,
  email text,
  role public.app_role,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  athlete_id uuid,
  athlete_name text,
  password_set_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.app_current_role() <> 'admin' then
    raise exception 'Apenas administradores podem listar utilizadores';
  end if;

  return query
  select
    u.id,
    u.email::text,
    r.role,
    r.created_at,
    u.last_sign_in_at,
    r.athlete_id,
    a.name,
    r.password_set_at
  from auth.users u
  join public.app_roles r on r.user_id = u.id
  left join public.athletes a on a.id = r.athlete_id
  order by lower(u.email);
end;
$$;

revoke all on function public.list_users_with_roles() from public;
grant execute on function public.list_users_with_roles() to authenticated;

-- Auditoria de papéis (legível mesmo depois de a conta do autor ser apagada).
create or replace function public.get_role_audit(p_limit integer default 20)
returns table (
  id uuid,
  target_email text,
  old_role public.app_role,
  new_role public.app_role,
  changed_by_email text,
  changed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.app_current_role() <> 'admin' then
    raise exception 'Apenas administradores podem ler a auditoria';
  end if;

  return query
  select
    a.id,
    a.target_email,
    a.old_role,
    a.new_role,
    coalesce(a.changed_by_email, u.email::text, '—') as changed_by_email,
    a.changed_at
  from public.app_role_audit a
  left join auth.users u on u.id = a.changed_by
  order by a.changed_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
end;
$$;

revoke all on function public.get_role_audit(integer) from public;
grant execute on function public.get_role_audit(integer) to authenticated;

-- Marca a palavra-passe como definida para o utilizador autenticado.
create or replace function public.mark_password_set()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.app_roles
  set password_set_at = now()
  where user_id = (select auth.uid())
    and password_set_at is null;
$$;

revoke all on function public.mark_password_set() from public;
grant execute on function public.mark_password_set() to authenticated;

-- Transição de épocas: copia ginastas ativos, slug, PBs e histórico, e
-- religa as contas de ginasta ao novo registo da época.
create or replace function public.start_new_season()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.seasons;
  v_year integer;
  v_label text;
  v_start date;
  v_end date;
  v_id uuid;
  v_old public.athletes;
  v_new_id uuid;
  v_copied integer := 0;
  v_copied_pbs integer := 0;
  v_copied_history integer := 0;
  v_rows integer := 0;
begin
  if public.app_current_role() <> 'admin' then
    raise exception 'Apenas administradores podem iniciar uma nova época';
  end if;

  select * into v_current
  from public.seasons
  order by start_date desc, created_at desc
  limit 1;

  if v_current.id is null then
    raise exception 'Não há épocas na base de dados';
  end if;

  v_year := (split_part(v_current.label, '/', 1))::int + 1;
  v_label := v_year || '/' || substr((v_year + 1)::text, 3, 2);
  v_start := make_date(v_year, 8, 20);
  v_end := make_date(v_year + 1, 7, 31);

  if exists (select 1 from public.seasons where label = v_label) then
    raise exception 'A época % já existe', v_label;
  end if;

  insert into public.seasons (label, start_date, end_date)
  values (v_label, v_start, v_end)
  returning id into v_id;

  for v_old in
    select *
    from public.athletes a
    where a.season_id = v_current.id
      and a.archived_at is null
    order by a.row_index, a.created_at
  loop
    insert into public.athletes
      (season_id, legacy_key, slug, name, sex, birth_date, birth_raw,
       index_category, photo_path, row_index)
    values
      (v_id,
       v_old.legacy_key || '-' || v_year,
       v_old.slug,
       v_old.name, v_old.sex, v_old.birth_date, v_old.birth_raw,
       v_old.index_category, v_old.photo_path, v_old.row_index)
    returning id into v_new_id;

    v_copied := v_copied + 1;

    update public.app_roles
    set athlete_id = v_new_id
    where athlete_id = v_old.id;

    insert into public.personal_bests
      (athlete_id, apparatus, metric, value, achieved_on)
    select
      v_new_id, pb.apparatus, pb.metric, pb.value, pb.achieved_on
    from public.personal_bests pb
    where pb.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_pbs := v_copied_pbs + v_rows;

    insert into public.personal_best_history
      (athlete_id, apparatus, metric, previous_value, value, achieved_on,
       action, changed_at, changed_by)
    select
      v_new_id, h.apparatus, h.metric, h.previous_value, h.value, h.achieved_on,
      h.action, h.changed_at, h.changed_by
    from public.personal_best_history h
    where h.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_history := v_copied_history + v_rows;
  end loop;

  return jsonb_build_object(
    'season_id', v_id,
    'label', v_label,
    'start_date', v_start,
    'end_date', v_end,
    'copied', v_copied,
    'copied_pbs', v_copied_pbs,
    'copied_history', v_copied_history
  );
end;
$$;

revoke all on function public.start_new_season() from public;
revoke all on function public.start_new_season() from anon;
grant execute on function public.start_new_season() to authenticated;

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------

alter table public.app_roles enable row level security;
alter table public.seasons enable row level security;
alter table public.athletes enable row level security;
alter table public.athlete_profiles enable row level security;
alter table public.tr_routines enable row level security;
alter table public.dmt_routines enable row level security;
alter table public.athlete_routine_overrides enable row level security;
alter table public.personal_best_columns enable row level security;
alter table public.personal_bests enable row level security;
alter table public.personal_best_history enable row level security;
alter table public.app_role_audit enable row level security;
alter table public.jump_catalog enable row level security;
alter table public.skill_groups enable row level security;
alter table public.skills enable row level security;
alter table public.athlete_skills enable row level security;
alter table public.athlete_skill_notes enable row level security;

-- app_roles: cada utilizador lê apenas o seu próprio papel
create policy "own role" on public.app_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

-- seasons: leitura autenticada; escrita só admin
create policy "read seasons" on public.seasons
  for select to authenticated using (true);
create policy "admin writes seasons" on public.seasons
  for all to authenticated
  using (public.app_current_role() = 'admin')
  with check (public.app_current_role() = 'admin');

-- athletes: editores veem todos; ginasta só o próprio
create policy "read athletes" on public.athletes
  for select to authenticated
  using (public.app_is_editor() or id = public.app_current_athlete_id());
create policy "editor writes athletes" on public.athletes
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- athlete_profiles
create policy "read profiles" on public.athlete_profiles
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());
create policy "editor writes profiles" on public.athlete_profiles
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- tr_routines
create policy "read tr routines" on public.tr_routines
  for select to authenticated using (true);
create policy "editor writes tr routines" on public.tr_routines
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- dmt_routines
create policy "read dmt routines" on public.dmt_routines
  for select to authenticated using (true);
create policy "editor writes dmt routines" on public.dmt_routines
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- athlete_routine_overrides
create policy "read overrides" on public.athlete_routine_overrides
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());
create policy "editor writes overrides" on public.athlete_routine_overrides
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- personal_best_columns: leitura autenticada; configuração só admin
create policy "read personal best columns" on public.personal_best_columns
  for select to authenticated using (true);
create policy "admin writes personal best columns" on public.personal_best_columns
  for all to authenticated
  using (public.app_current_role() = 'admin')
  with check (public.app_current_role() = 'admin');

-- personal_bests: editores todos; ginasta só os próprios
create policy "read personal bests" on public.personal_bests
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());
create policy "editor writes personal bests" on public.personal_bests
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());
create policy "ginasta writes own personal bests" on public.personal_bests
  for all to authenticated
  using (athlete_id = public.app_current_athlete_id())
  with check (athlete_id = public.app_current_athlete_id());

-- personal_best_history: leitura; escrita só pelo trigger
create policy "read personal best history" on public.personal_best_history
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());

-- app_role_audit
create policy "admin reads role audit" on public.app_role_audit
  for select to authenticated
  using (public.app_current_role() = 'admin');

-- jump_catalog
create policy "read jump catalog" on public.jump_catalog
  for select to authenticated using (true);
create policy "admin writes jump catalog" on public.jump_catalog
  for all to authenticated
  using (public.app_current_role() = 'admin')
  with check (public.app_current_role() = 'admin');

-- skill_groups / skills: leitura autenticada; catálogo só admin
create policy "read skill groups" on public.skill_groups
  for select to authenticated using (true);
create policy "admin writes skill groups" on public.skill_groups
  for all to authenticated
  using (public.app_current_role() = 'admin')
  with check (public.app_current_role() = 'admin');

create policy "read skills" on public.skills
  for select to authenticated using (true);
create policy "admin writes skills" on public.skills
  for all to authenticated
  using (public.app_current_role() = 'admin')
  with check (public.app_current_role() = 'admin');

-- athlete_skills / athlete_skill_notes: ginasta só as próprias; editores escrevem
create policy "read athlete skills" on public.athlete_skills
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());
create policy "editor writes athlete skills" on public.athlete_skills
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

create policy "read athlete skill notes" on public.athlete_skill_notes
  for select to authenticated
  using (public.app_is_editor() or athlete_id = public.app_current_athlete_id());
create policy "editor writes athlete skill notes" on public.athlete_skill_notes
  for all to authenticated
  using (public.app_is_editor())
  with check (public.app_is_editor());

-- ------------------------------------------------------------
-- Permissões de tabelas e funções
-- ------------------------------------------------------------

revoke all on
  public.app_roles,
  public.seasons,
  public.athletes,
  public.athlete_profiles,
  public.tr_routines,
  public.dmt_routines,
  public.athlete_routine_overrides,
  public.personal_best_columns,
  public.personal_bests,
  public.personal_best_history,
  public.app_role_audit,
  public.jump_catalog,
  public.skill_groups,
  public.skills,
  public.athlete_skills,
  public.athlete_skill_notes
from anon;

grant select on public.app_roles to authenticated;
grant select on public.app_role_audit to authenticated;
grant select on public.personal_best_history to authenticated;

grant select, insert, update, delete on
  public.seasons,
  public.athletes,
  public.athlete_profiles,
  public.tr_routines,
  public.dmt_routines,
  public.athlete_routine_overrides,
  public.personal_best_columns,
  public.personal_bests,
  public.jump_catalog,
  public.skill_groups,
  public.skills,
  public.athlete_skills,
  public.athlete_skill_notes
to authenticated;

grant select, insert, update, delete on
  public.seasons,
  public.athletes,
  public.athlete_profiles,
  public.tr_routines,
  public.dmt_routines,
  public.athlete_routine_overrides,
  public.personal_best_columns,
  public.personal_bests,
  public.personal_best_history,
  public.app_roles,
  public.app_role_audit,
  public.jump_catalog,
  public.skill_groups,
  public.skills,
  public.athlete_skills,
  public.athlete_skill_notes
to service_role;

-- ------------------------------------------------------------
-- Storage: fotografias dos ginastas (bucket privado)
-- ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'athlete-photos',
  'athlete-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Leitura: editores veem todas; ginasta só a sua pasta (athletes/<id>/...).
create policy "read athlete photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'athlete-photos'
    and (
      public.app_is_editor()
      or (storage.foldername(name))[2] = public.app_current_athlete_id()::text
    )
  );

drop policy if exists "insert athlete photos" on storage.objects;
create policy "insert athlete photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
  );

drop policy if exists "update athlete photos" on storage.objects;
create policy "update athlete photos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
  )
  with check (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
  );

drop policy if exists "delete athlete photos" on storage.objects;
create policy "delete athlete photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
  );

  insert into gtr_migrations.applied (version) values ('001_schema');
end
$migration$;

notify pgrst, 'reload schema';
