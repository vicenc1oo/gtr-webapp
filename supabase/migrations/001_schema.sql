-- ============================================================
-- GTR WebApp · Schema completo (baseline consolidado)
--
-- Consolida o schema, políticas RLS, funções e storage necessários
-- para uma instalação nova. Pensado para ser aplicado uma única vez
-- num projeto Supabase vazio (SQL Editor ou `supabase db push`).
-- ============================================================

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

-- Transição de épocas: cria a época seguinte e copia os ginastas ativos.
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
  v_copied integer;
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

  -- Rótulo seguinte: '2026/27' -> '2027/28'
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

  -- Copia apenas ginastas ativos; arquivados ficam no histórico da época.
  -- legacy_key ganha o ano da época para não colidir com a origem.
  insert into public.athletes
    (season_id, legacy_key, name, sex, birth_date, birth_raw,
     index_category, photo_path, row_index)
  select
    v_id,
    a.legacy_key || '-' || v_year,
    a.name, a.sex, a.birth_date, a.birth_raw,
    a.index_category, a.photo_path, a.row_index
  from public.athletes a
  where a.season_id = v_current.id
    and a.archived_at is null;

  get diagnostics v_copied = row_count;

  return jsonb_build_object(
    'season_id', v_id,
    'label', v_label,
    'start_date', v_start,
    'end_date', v_end,
    'copied', v_copied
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
  public.app_role_audit,
  public.jump_catalog,
  public.skill_groups,
  public.skills,
  public.athlete_skills,
  public.athlete_skill_notes
from anon;

grant select on public.app_roles to authenticated;
grant select on public.app_role_audit to authenticated;

grant select, insert, update, delete on
  public.seasons,
  public.athletes,
  public.athlete_profiles,
  public.tr_routines,
  public.dmt_routines,
  public.athlete_routine_overrides,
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

notify pgrst, 'reload schema';
