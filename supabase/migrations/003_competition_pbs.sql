-- ============================================================
-- GTR SCP · Personal bests de competição (TR e DMT)
-- Executar depois de 20261218210000_seguranca_e_integridade. Idempotente.
--
-- 1. `athlete_series_versions`: versões imutáveis das séries de um ginasta
--    (F1, F2, 2.º Plano, séries extra). Um PB de competição aponta para a
--    versão usada, por isso alterar a série atual não reescreve o passado.
-- 2. `competition_pbs`: um registo por ginasta, aparelho e slot (F1, F2,
--    F3…). Totais calculados por trigger (TR: tof + dd + exe + hd - pen;
--    DMT: dd + exe - pen), com possibilidade de total manual.
-- 3. Escrita: treinadores/admin e o próprio ginasta, apenas em épocas
--    abertas. As versões só são criadas pela função `ensure_series_version`.
-- 4. A transição de época copia versões e PBs de competição.
-- ============================================================

create schema if not exists gtr_migrations;
create table if not exists gtr_migrations.applied (
  version text primary key,
  applied_at timestamptz not null default now()
);

do $migration$
begin
  if exists (select 1 from gtr_migrations.applied where version = '20261218230000_competition_pbs') then
    raise notice 'Migração 20261218230000_competition_pbs já aplicada: nada a fazer.';
    return;
  end if;

-- ------------------------------------------------------------
-- Versões imutáveis das séries
-- ------------------------------------------------------------
create table if not exists public.athlete_series_versions (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  apparatus text not null check (apparatus in ('TR', 'DMT')),
  slot_key text not null,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  content_hash text not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  check (
    (apparatus = 'TR' and (
      slot_key in ('trF1', 'trF2', 'trPlan2')
      or slot_key ~ '^trExtra[1-9][0-9]*$'
    ))
    or (apparatus = 'DMT' and (
      slot_key in ('dmtF1', 'dmtF2')
      or slot_key ~ '^dmtExtra[1-9][0-9]*$'
    ))
  )
);

comment on table public.athlete_series_versions is
  'Versões imutáveis das séries de um ginasta, usadas como referência dos PBs de competição.';
comment on column public.athlete_series_versions.slot_key is
  'Slot do perfil de origem: trF1/trF2/trPlan2/trExtraN ou dmtF1/dmtF2/dmtExtraN.';
comment on column public.athlete_series_versions.content is
  'Fotografia resolvida da série no momento em que foi ligada ao PB.';

create unique index if not exists athlete_series_versions_unique_content
  on public.athlete_series_versions (athlete_id, apparatus, slot_key, content_hash);
create index if not exists athlete_series_versions_created_by_idx
  on public.athlete_series_versions (created_by);

-- ------------------------------------------------------------
-- PBs de competição (TR e DMT)
-- ------------------------------------------------------------
create table if not exists public.competition_pbs (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  apparatus text not null check (apparatus in ('TR', 'DMT')),
  slot_key text not null check (slot_key ~ '^F[1-9][0-9]*$'),
  position integer not null default 1 check (position >= 1),
  series_version_id uuid references public.athlete_series_versions(id) on delete set null,
  name text not null default '',
  legend text not null default '',
  dd numeric(7,3) check (dd is null or dd >= 0),
  exe numeric(7,3) check (exe is null or exe >= 0),
  tof numeric(7,3) check (tof is null or tof > 0),
  hd numeric(4,1) check (hd is null or (hd >= 0 and hd <= 10)),
  pen numeric(5,1) not null default 0 check (pen >= 0),
  total numeric(7,3),
  total_manual boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (athlete_id, apparatus, slot_key),
  check (apparatus = 'TR' or (tof is null and hd is null)),
  check (not total_manual or total is not null)
);

comment on table public.competition_pbs is
  'Personal bests de competição (TR e DMT) por ginasta, aparelho e slot (F1, F2, F3…).';
comment on column public.competition_pbs.exe is
  'Execução já duplicada (entra uma vez no total).';
comment on column public.competition_pbs.pen is
  'Penalização única da série, em décimas (passo 0,1).';
comment on column public.competition_pbs.total is
  'Total calculado automaticamente ou introduzido manualmente (total_manual = true).';

create index if not exists competition_pbs_series_version_idx
  on public.competition_pbs (series_version_id);
create index if not exists competition_pbs_updated_by_idx
  on public.competition_pbs (updated_by);

-- Total automático, data/hora e autor da última alteração.
create or replace function public.competition_pbs_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), new.updated_by);

  if not new.total_manual then
    if new.apparatus = 'TR' then
      if new.dd is not null
         and new.exe is not null
         and new.tof is not null
         and new.hd is not null then
        new.total := round(new.tof + new.dd + new.exe + new.hd - new.pen, 3);
      else
        new.total := null;
      end if;
    else
      if new.dd is not null and new.exe is not null then
        new.total := round(new.dd + new.exe - new.pen, 3);
      else
        new.total := null;
      end if;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.competition_pbs_touch() from public, anon, authenticated;

drop trigger if exists competition_pbs_touch on public.competition_pbs;
create trigger competition_pbs_touch
  before insert or update on public.competition_pbs
  for each row execute function public.competition_pbs_touch();

-- Cria (ou reutiliza) a versão imutável de uma série do perfil. É a única
-- forma de escrever em `athlete_series_versions`: o cliente não pode alterar
-- nem apagar versões existentes.
create or replace function public.ensure_series_version(
  p_athlete_id uuid,
  p_apparatus text,
  p_slot_key text,
  p_content jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_id uuid;
  v_valid boolean;
begin
  if not (
    public.app_can_write_athlete(p_athlete_id)
    or (
      p_athlete_id = public.app_current_athlete_id()
      and public.app_athlete_is_open(p_athlete_id)
    )
  ) then
    raise exception 'Sem permissão para guardar a série deste ginasta';
  end if;

  if p_content is null or jsonb_typeof(p_content) <> 'object' then
    raise exception 'Conteúdo da série inválido';
  end if;

  v_valid :=
    (p_apparatus = 'TR' and (
      p_slot_key in ('trF1', 'trF2', 'trPlan2')
      or p_slot_key ~ '^trExtra[1-9][0-9]*$'
    ))
    or (p_apparatus = 'DMT' and (
      p_slot_key in ('dmtF1', 'dmtF2')
      or p_slot_key ~ '^dmtExtra[1-9][0-9]*$'
    ));
  if not v_valid then
    raise exception 'Série inválida para o aparelho';
  end if;

  v_hash := md5(p_content::text);

  select id into v_id
  from public.athlete_series_versions
  where athlete_id = p_athlete_id
    and apparatus = p_apparatus
    and slot_key = p_slot_key
    and content_hash = v_hash
  limit 1;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.athlete_series_versions
    (athlete_id, apparatus, slot_key, content, content_hash, created_by)
  values
    (p_athlete_id, p_apparatus, p_slot_key, p_content, v_hash, (select auth.uid()))
  on conflict (athlete_id, apparatus, slot_key, content_hash) do nothing;

  select id into v_id
  from public.athlete_series_versions
  where athlete_id = p_athlete_id
    and apparatus = p_apparatus
    and slot_key = p_slot_key
    and content_hash = v_hash
  limit 1;
  return v_id;
end;
$$;

revoke all on function public.ensure_series_version(uuid, text, text, jsonb) from public, anon;
grant execute on function public.ensure_series_version(uuid, text, text, jsonb) to authenticated;

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
alter table public.athlete_series_versions enable row level security;
alter table public.competition_pbs enable row level security;

drop policy if exists "read series versions" on public.athlete_series_versions;
create policy "read series versions" on public.athlete_series_versions
  for select to authenticated
  using (
    public.app_is_editor()
    or athlete_id = public.app_current_athlete_id()
  );

drop policy if exists "read competition pbs" on public.competition_pbs;
create policy "read competition pbs" on public.competition_pbs
  for select to authenticated
  using (
    public.app_is_editor()
    or athlete_id = public.app_current_athlete_id()
  );

drop policy if exists "writes competition pbs insert" on public.competition_pbs;
create policy "writes competition pbs insert" on public.competition_pbs
  for insert to authenticated
  with check (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );

drop policy if exists "writes competition pbs update" on public.competition_pbs;
create policy "writes competition pbs update" on public.competition_pbs
  for update to authenticated
  using (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  )
  with check (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );

drop policy if exists "writes competition pbs delete" on public.competition_pbs;
create policy "writes competition pbs delete" on public.competition_pbs
  for delete to authenticated
  using (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );

-- ------------------------------------------------------------
-- Privilégios
-- ------------------------------------------------------------
revoke all on public.athlete_series_versions from anon, authenticated;
revoke all on public.competition_pbs from anon;

grant select on public.athlete_series_versions to authenticated;
grant select, insert, update, delete on public.competition_pbs to authenticated;

grant select, insert, update, delete on
  public.athlete_series_versions,
  public.competition_pbs
to service_role;

-- ------------------------------------------------------------
-- Transição de épocas: copia versões e PBs de competição, religando cada PB
-- à versão equivalente do novo registo do ginasta.
-- ------------------------------------------------------------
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
  v_copied_skills integer := 0;
  v_copied_notes integer := 0;
  v_copied_overrides integer := 0;
  v_copied_series_versions integer := 0;
  v_copied_competition_pbs integer := 0;
  v_rows integer := 0;
begin
  if public.app_current_role() is distinct from 'admin' then
    raise exception 'Apenas administradores podem iniciar uma nova época';
  end if;

  select * into v_current
  from public.seasons
  order by start_date desc, created_at desc
  limit 1;

  if v_current.id is null then
    raise exception 'Não há épocas na base de dados';
  end if;

  if current_date < make_date(extract(year from v_current.end_date)::int, 7, 15) then
    raise exception 'A nova época só pode ser criada a partir de 15 de julho de %',
      extract(year from v_current.end_date)::int;
  end if;

  v_year := (split_part(v_current.label, '/', 1))::int + 1;
  v_label := v_year || '/' || substr((v_year + 1)::text, 3, 2);
  v_start := make_date(v_year, 8, 20);
  v_end := make_date(v_year + 1, 7, 31);

  if exists (select 1 from public.seasons where label = v_label) then
    raise exception 'A época % já existe', v_label;
  end if;

  perform set_config('gtr.skip_pb_history', 'on', true);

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

    insert into public.athlete_skills
      (athlete_id, skill_id, to_train, performs, note, updated_at)
    select
      v_new_id, s.skill_id, s.to_train, s.performs, s.note, s.updated_at
    from public.athlete_skills s
    where s.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_skills := v_copied_skills + v_rows;

    insert into public.athlete_skill_notes
      (athlete_id, group_id, notes, updated_at)
    select
      v_new_id, n.group_id, n.notes, n.updated_at
    from public.athlete_skill_notes n
    where n.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_notes := v_copied_notes + v_rows;

    insert into public.athlete_routine_overrides
      (athlete_id, slot, preset_code, custom_data, updated_at)
    select
      v_new_id, o.slot, o.preset_code, o.custom_data, o.updated_at
    from public.athlete_routine_overrides o
    where o.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_overrides := v_copied_overrides + v_rows;

    insert into public.athlete_series_versions
      (athlete_id, apparatus, slot_key, content, content_hash, created_at, created_by)
    select
      v_new_id, sv.apparatus, sv.slot_key, sv.content, sv.content_hash,
      sv.created_at, sv.created_by
    from public.athlete_series_versions sv
    where sv.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_series_versions := v_copied_series_versions + v_rows;

    insert into public.competition_pbs
      (athlete_id, apparatus, slot_key, position, series_version_id, name, legend,
       dd, exe, tof, hd, pen, total, total_manual, updated_at, updated_by)
    select
      v_new_id, pb.apparatus, pb.slot_key, pb.position, nv.id,
      pb.name, pb.legend, pb.dd, pb.exe, pb.tof, pb.hd, pb.pen,
      pb.total, pb.total_manual, pb.updated_at, pb.updated_by
    from public.competition_pbs pb
    left join public.athlete_series_versions ov
      on ov.id = pb.series_version_id
     and ov.athlete_id = v_old.id
    left join public.athlete_series_versions nv
      on nv.athlete_id = v_new_id
     and nv.apparatus = ov.apparatus
     and nv.slot_key = ov.slot_key
     and nv.content_hash = ov.content_hash
    where pb.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_competition_pbs := v_copied_competition_pbs + v_rows;
  end loop;

  return jsonb_build_object(
    'season_id', v_id,
    'label', v_label,
    'start_date', v_start,
    'end_date', v_end,
    'copied', v_copied,
    'copied_pbs', v_copied_pbs,
    'copied_history', v_copied_history,
    'copied_skills', v_copied_skills,
    'copied_notes', v_copied_notes,
    'copied_overrides', v_copied_overrides,
    'copied_series_versions', v_copied_series_versions,
    'copied_competition_pbs', v_copied_competition_pbs
  );
end;
$$;

revoke all on function public.start_new_season() from public;
revoke all on function public.start_new_season() from anon;
grant execute on function public.start_new_season() to authenticated;

notify pgrst, 'reload schema';

  insert into gtr_migrations.applied (version) values ('20261218230000_competition_pbs');
end
$migration$;
