-- ============================================================
-- GTR SCP · Histórico dos PBs de competição e remoção de colunas de PB
-- Executar depois de 20261218230000_competition_pbs. Idempotente.
--
-- 1. `competition_pb_history`: histórico imutável das alterações aos PBs de
--    competição (insert/update/delete), com fotografia anterior e nova
--    (parâmetros, total e série usada).
-- 2. `delete_personal_best_column`: remove uma coluna extra de PB (TOF),
--    os valores e o histórico dessa coluna (só administradores).
-- 3. Limpeza das colunas "Nota Final - F1/F2" existentes em produção.
-- 4. A transição de época copia o histórico e não gera entradas falsas.
-- ============================================================

create schema if not exists gtr_migrations;
create table if not exists gtr_migrations.applied (
  version text primary key,
  applied_at timestamptz not null default now()
);

do $migration$
begin
  if exists (select 1 from gtr_migrations.applied where version = '20261218233000_competition_pb_history') then
    raise notice 'Migração 20261218233000_competition_pb_history já aplicada: nada a fazer.';
    return;
  end if;

-- ------------------------------------------------------------
-- Histórico imutável dos PBs de competição
-- ------------------------------------------------------------
create table if not exists public.competition_pb_history (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  apparatus text not null check (apparatus in ('TR', 'DMT')),
  slot_key text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  previous_data jsonb,
  new_data jsonb,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);

comment on table public.competition_pb_history is
  'Histórico imutável das alterações aos PBs de competição (TR/DMT).';
comment on column public.competition_pb_history.previous_data is
  'Fotografia do PB antes da alteração (parâmetros, total e série usada).';
comment on column public.competition_pb_history.new_data is
  'Fotografia do PB depois da alteração.';

create index if not exists competition_pb_history_athlete_idx
  on public.competition_pb_history (athlete_id, apparatus, slot_key, changed_at desc);
create index if not exists competition_pb_history_changed_by_idx
  on public.competition_pb_history (changed_by);

-- Fotografia completa de um PB, incluindo o nome/slot da versão da série.
create or replace function public.competition_pb_snapshot(p_pb public.competition_pbs)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', p_pb.name,
    'legend', p_pb.legend,
    'dd', p_pb.dd,
    'exe', p_pb.exe,
    'tof', p_pb.tof,
    'hd', p_pb.hd,
    'pen', p_pb.pen,
    'total', p_pb.total,
    'total_manual', p_pb.total_manual,
    'series_version_id', p_pb.series_version_id,
    'series_slot_key', (
      select sv.slot_key
      from public.athlete_series_versions sv
      where sv.id = p_pb.series_version_id
    ),
    'series_label', (
      select sv.content->>'label'
      from public.athlete_series_versions sv
      where sv.id = p_pb.series_version_id
    )
  );
$$;

revoke all on function public.competition_pb_snapshot(public.competition_pbs) from public, anon, authenticated;

create or replace function public.competition_pb_history_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev jsonb;
  v_next jsonb;
begin
  if coalesce(current_setting('gtr.skip_competition_pb_history', true), '') = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    insert into public.competition_pb_history
      (athlete_id, apparatus, slot_key, action, previous_data, new_data, changed_at, changed_by)
    values
      (old.athlete_id, old.apparatus, old.slot_key, 'delete',
       public.competition_pb_snapshot(old), null, now(),
       coalesce((select auth.uid()), old.updated_by));
    return old;
  end if;

  v_next := public.competition_pb_snapshot(new);

  if tg_op = 'UPDATE' then
    v_prev := public.competition_pb_snapshot(old);
    if v_prev = v_next then
      return new;
    end if;
    insert into public.competition_pb_history
      (athlete_id, apparatus, slot_key, action, previous_data, new_data, changed_at, changed_by)
    values
      (new.athlete_id, new.apparatus, new.slot_key, 'update',
       v_prev, v_next, now(),
       coalesce((select auth.uid()), new.updated_by));
    return new;
  end if;

  insert into public.competition_pb_history
    (athlete_id, apparatus, slot_key, action, previous_data, new_data, changed_at, changed_by)
  values
    (new.athlete_id, new.apparatus, new.slot_key, 'insert',
     null, v_next, now(),
     coalesce((select auth.uid()), new.updated_by));
  return new;
end;
$$;

revoke all on function public.competition_pb_history_log() from public, anon, authenticated;

drop trigger if exists competition_pbs_history on public.competition_pbs;
create trigger competition_pbs_history
  after insert or update or delete on public.competition_pbs
  for each row execute function public.competition_pb_history_log();

alter table public.competition_pb_history enable row level security;

drop policy if exists "read competition pb history" on public.competition_pb_history;
create policy "read competition pb history" on public.competition_pb_history
  for select to authenticated
  using (
    public.app_is_editor()
    or athlete_id = public.app_current_athlete_id()
  );

revoke all on public.competition_pb_history from anon, authenticated;
grant select on public.competition_pb_history to authenticated;
grant select, insert, update, delete on public.competition_pb_history to service_role;

-- ------------------------------------------------------------
-- Remoção de uma coluna extra de PB (TOF): valores + histórico + coluna
-- ------------------------------------------------------------
create or replace function public.delete_personal_best_column(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.app_current_role() is distinct from 'admin' then
    raise exception 'Apenas administradores podem remover colunas de PB';
  end if;
  if p_key is null or btrim(p_key) = '' then
    raise exception 'Coluna inválida';
  end if;

  delete from public.personal_best_history where metric = p_key;
  delete from public.personal_bests where metric = p_key;
  delete from public.personal_best_columns where key = p_key and kind = 'pb';
end;
$$;

revoke all on function public.delete_personal_best_column(text) from public, anon;
grant execute on function public.delete_personal_best_column(text) to authenticated;

-- ------------------------------------------------------------
-- Limpeza das colunas "Nota Final - F1/F2" em produção
-- ------------------------------------------------------------
delete from public.personal_best_history
where metric in ('nota_final_f1', 'nota_final_f2');
delete from public.personal_bests
where metric in ('nota_final_f1', 'nota_final_f2');
delete from public.personal_best_columns
where kind = 'pb' and key in ('nota_final_f1', 'nota_final_f2');

-- ------------------------------------------------------------
-- Transição de épocas: copia também o histórico dos PBs de competição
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
  v_copied_competition_history integer := 0;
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
  perform set_config('gtr.skip_competition_pb_history', 'on', true);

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

    insert into public.competition_pb_history
      (athlete_id, apparatus, slot_key, action, previous_data, new_data,
       changed_at, changed_by)
    select
      v_new_id, h.apparatus, h.slot_key, h.action, h.previous_data, h.new_data,
      h.changed_at, h.changed_by
    from public.competition_pb_history h
    where h.athlete_id = v_old.id;

    get diagnostics v_rows = row_count;
    v_copied_competition_history := v_copied_competition_history + v_rows;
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
    'copied_competition_pbs', v_copied_competition_pbs,
    'copied_competition_history', v_copied_competition_history
  );
end;
$$;

revoke all on function public.start_new_season() from public;
revoke all on function public.start_new_season() from anon;
grant execute on function public.start_new_season() to authenticated;

notify pgrst, 'reload schema';

  insert into gtr_migrations.applied (version) values ('20261218233000_competition_pb_history');
end
$migration$;
