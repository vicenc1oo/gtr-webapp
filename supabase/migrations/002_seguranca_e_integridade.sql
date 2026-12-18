-- ============================================================
-- GTR SCP · Segurança e integridade
-- Depois de 001_schema (baseline consolidado).
--
-- Corrige: fotos de todos os ginastas visíveis a qualquer conta; barreira
-- de palavra-passe também na base de dados; guardas de administrador com
-- NULL; último administrador protegido; escrita bloqueada em épocas
-- terminadas e em ginastas arquivados; só administradores apagam ginastas;
-- rollover com saltos a treinar, notas e overrides, sem histórico duplicado
-- e só depois de 15 de julho; cascatas destrutivas; privilégios excessivos.
-- Idempotente (ver gtr_migrations.applied).
-- ============================================================

create schema if not exists gtr_migrations;
create table if not exists gtr_migrations.applied (
  version text primary key,
  applied_at timestamptz not null default now()
);

do $migration$
begin
  if exists (select 1 from gtr_migrations.applied where version = '20261218210000_seguranca_e_integridade') then
    raise notice 'Migração 20261218210000_seguranca_e_integridade já aplicada: nada a fazer.';
    return;
  end if;

-- 2. Papel de administrador e de ginasta só contam com a palavra-passe definida.
--    O próprio utilizador continua a ler a sua linha em app_roles (política own role),
--    por isso mark_password_set e o carregamento do papel funcionam antes disso.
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
    and password_set_at is not null
  limit 1;
$$;

create or replace function public.app_current_athlete_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select athlete_id
  from public.app_roles
  where user_id = (select auth.uid())
    and password_set_at is not null;
$$;

-- 3. Funções auxiliares das políticas de escrita: época e ginasta abertos.
create or replace function public.app_season_is_open(p_season_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.seasons s
    where s.id = p_season_id and s.end_date >= current_date
  );
$$;

create or replace function public.app_athlete_is_open(p_athlete_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.athletes a
    join public.seasons s on s.id = a.season_id
    where a.id = p_athlete_id
      and a.archived_at is null
      and s.end_date >= current_date
  );
$$;

create or replace function public.app_can_write_athlete(p_athlete_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_editor() and public.app_athlete_is_open(p_athlete_id);
$$;

-- Fotografia do próprio ginasta: o caminho guardado em athletes.photo_path
-- (sobrevive ao rollover, porque a foto não se move de pasta).
create or replace function public.app_owns_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.athletes a
    where a.id = public.app_current_athlete_id()
      and a.photo_path = p_name
  );
$$;

-- Escrita de fotos: só em ginastas de épocas abertas e não arquivados.
create or replace function public.app_photo_is_writable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.athletes a
    join public.seasons s on s.id = a.season_id
    where a.id::text = split_part(p_name, '/', 2)
      and a.archived_at is null
      and s.end_date >= current_date
  );
$$;

revoke all on function public.app_season_is_open(uuid) from public, anon;
revoke all on function public.app_athlete_is_open(uuid) from public, anon;
revoke all on function public.app_can_write_athlete(uuid) from public, anon;
revoke all on function public.app_owns_photo(text) from public, anon;
revoke all on function public.app_photo_is_writable(text) from public, anon;
grant execute on function public.app_season_is_open(uuid) to authenticated;
grant execute on function public.app_athlete_is_open(uuid) to authenticated;
grant execute on function public.app_can_write_athlete(uuid) to authenticated;
grant execute on function public.app_owns_photo(text) to authenticated;
grant execute on function public.app_photo_is_writable(text) to authenticated;

-- 4. Storage: o ginasta só vê a sua fotografia; escrita e remoção só para editores.
drop policy if exists "authenticated reads photos" on storage.objects;
drop policy if exists "admins manage photos" on storage.objects;
drop policy if exists "read athlete photos" on storage.objects;
drop policy if exists "insert athlete photos" on storage.objects;
drop policy if exists "update athlete photos" on storage.objects;
drop policy if exists "delete athlete photos" on storage.objects;

create policy "read athlete photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'athlete-photos'
    and (public.app_is_editor() or public.app_owns_photo(name))
  );

create policy "insert athlete photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
    and public.app_photo_is_writable(name)
  );

create policy "update athlete photos" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
    and public.app_photo_is_writable(name)
  )
  with check (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
    and public.app_photo_is_writable(name)
  );

create policy "delete athlete photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'athlete-photos'
    and public.app_is_editor()
    and (storage.foldername(name))[1] = 'athletes'
    and public.app_photo_is_writable(name)
  );

-- 5. Tabelas de ginastas: escrita por editor, com época e ginasta abertos;
--    apagar um ginasta só para administrador. Uma política por comando, para
--    que o SELECT tenha uma única política permissiva.
drop policy if exists "editor writes athletes" on public.athletes;

create policy "editor inserts athletes" on public.athletes
  for insert to authenticated
  with check (public.app_is_editor() and public.app_season_is_open(season_id));

create policy "editor updates athletes" on public.athletes
  for update to authenticated
  using (public.app_is_editor() and public.app_season_is_open(season_id))
  with check (public.app_is_editor() and public.app_season_is_open(season_id));

create policy "admin deletes athletes" on public.athletes
  for delete to authenticated
  using (public.app_current_role() = 'admin');

drop policy if exists "editor writes profiles" on public.athlete_profiles;
create policy "editor inserts profiles" on public.athlete_profiles
  for insert to authenticated with check (public.app_can_write_athlete(athlete_id));
create policy "editor updates profiles" on public.athlete_profiles
  for update to authenticated
  using (public.app_can_write_athlete(athlete_id)) with check (public.app_can_write_athlete(athlete_id));
create policy "editor deletes profiles" on public.athlete_profiles
  for delete to authenticated using (public.app_can_write_athlete(athlete_id));

drop policy if exists "editor writes overrides" on public.athlete_routine_overrides;
create policy "editor inserts overrides" on public.athlete_routine_overrides
  for insert to authenticated with check (public.app_can_write_athlete(athlete_id));
create policy "editor updates overrides" on public.athlete_routine_overrides
  for update to authenticated
  using (public.app_can_write_athlete(athlete_id)) with check (public.app_can_write_athlete(athlete_id));
create policy "editor deletes overrides" on public.athlete_routine_overrides
  for delete to authenticated using (public.app_can_write_athlete(athlete_id));

drop policy if exists "editor writes athlete skills" on public.athlete_skills;
create policy "editor inserts athlete skills" on public.athlete_skills
  for insert to authenticated with check (public.app_can_write_athlete(athlete_id));
create policy "editor updates athlete skills" on public.athlete_skills
  for update to authenticated
  using (public.app_can_write_athlete(athlete_id)) with check (public.app_can_write_athlete(athlete_id));
create policy "editor deletes athlete skills" on public.athlete_skills
  for delete to authenticated using (public.app_can_write_athlete(athlete_id));

drop policy if exists "editor writes athlete skill notes" on public.athlete_skill_notes;
create policy "editor inserts athlete skill notes" on public.athlete_skill_notes
  for insert to authenticated with check (public.app_can_write_athlete(athlete_id));
create policy "editor updates athlete skill notes" on public.athlete_skill_notes
  for update to authenticated
  using (public.app_can_write_athlete(athlete_id)) with check (public.app_can_write_athlete(athlete_id));
create policy "editor deletes athlete skill notes" on public.athlete_skill_notes
  for delete to authenticated using (public.app_can_write_athlete(athlete_id));

drop policy if exists "editor writes personal bests" on public.personal_bests;
drop policy if exists "ginasta writes own personal bests" on public.personal_bests;
create policy "writes personal bests insert" on public.personal_bests
  for insert to authenticated
  with check (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );
create policy "writes personal bests update" on public.personal_bests
  for update to authenticated
  using (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  )
  with check (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );
create policy "writes personal bests delete" on public.personal_bests
  for delete to authenticated
  using (
    public.app_can_write_athlete(athlete_id)
    or (athlete_id = public.app_current_athlete_id() and public.app_athlete_is_open(athlete_id))
  );

-- 6. Rotinas por época: só editores, e só em épocas abertas.
drop policy if exists "editor writes tr routines" on public.tr_routines;
create policy "editor inserts tr routines" on public.tr_routines
  for insert to authenticated
  with check (public.app_is_editor() and public.app_season_is_open(season_id));
create policy "editor updates tr routines" on public.tr_routines
  for update to authenticated
  using (public.app_is_editor() and public.app_season_is_open(season_id))
  with check (public.app_is_editor() and public.app_season_is_open(season_id));
create policy "editor deletes tr routines" on public.tr_routines
  for delete to authenticated
  using (public.app_is_editor() and public.app_season_is_open(season_id));

drop policy if exists "editor writes dmt routines" on public.dmt_routines;
create policy "editor inserts dmt routines" on public.dmt_routines
  for insert to authenticated
  with check (public.app_is_editor() and public.app_season_is_open(season_id));
create policy "editor updates dmt routines" on public.dmt_routines
  for update to authenticated
  using (public.app_is_editor() and public.app_season_is_open(season_id))
  with check (public.app_is_editor() and public.app_season_is_open(season_id));
create policy "editor deletes dmt routines" on public.dmt_routines
  for delete to authenticated
  using (public.app_is_editor() and public.app_season_is_open(season_id));

-- 7. Catálogos e épocas: só administradores (uma política por comando).
drop policy if exists "admin writes seasons" on public.seasons;
create policy "admin inserts seasons" on public.seasons
  for insert to authenticated with check (public.app_current_role() = 'admin');
create policy "admin updates seasons" on public.seasons
  for update to authenticated
  using (public.app_current_role() = 'admin') with check (public.app_current_role() = 'admin');
create policy "admin deletes seasons" on public.seasons
  for delete to authenticated using (public.app_current_role() = 'admin');

drop policy if exists "admin writes skill groups" on public.skill_groups;
create policy "admin inserts skill groups" on public.skill_groups
  for insert to authenticated with check (public.app_current_role() = 'admin');
create policy "admin updates skill groups" on public.skill_groups
  for update to authenticated
  using (public.app_current_role() = 'admin') with check (public.app_current_role() = 'admin');
create policy "admin deletes skill groups" on public.skill_groups
  for delete to authenticated using (public.app_current_role() = 'admin');

drop policy if exists "admin writes skills" on public.skills;
create policy "admin inserts skills" on public.skills
  for insert to authenticated with check (public.app_current_role() = 'admin');
create policy "admin updates skills" on public.skills
  for update to authenticated
  using (public.app_current_role() = 'admin') with check (public.app_current_role() = 'admin');
create policy "admin deletes skills" on public.skills
  for delete to authenticated using (public.app_current_role() = 'admin');

drop policy if exists "admin writes jump catalog" on public.jump_catalog;
create policy "admin inserts jump catalog" on public.jump_catalog
  for insert to authenticated with check (public.app_current_role() = 'admin');
create policy "admin updates jump catalog" on public.jump_catalog
  for update to authenticated
  using (public.app_current_role() = 'admin') with check (public.app_current_role() = 'admin');
create policy "admin deletes jump catalog" on public.jump_catalog
  for delete to authenticated using (public.app_current_role() = 'admin');

drop policy if exists "admin writes personal best columns" on public.personal_best_columns;
create policy "admin inserts personal best columns" on public.personal_best_columns
  for insert to authenticated with check (public.app_current_role() = 'admin');
create policy "admin updates personal best columns" on public.personal_best_columns
  for update to authenticated
  using (public.app_current_role() = 'admin') with check (public.app_current_role() = 'admin');
create policy "admin deletes personal best columns" on public.personal_best_columns
  for delete to authenticated using (public.app_current_role() = 'admin');

-- 8. Administração de papéis: guardas com "is distinct from" (NULL não passa)
--    e lock para o último administrador.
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
  if public.app_current_role() is distinct from 'admin' then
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
  if public.app_current_role() is distinct from 'admin' then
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
begin
  if public.app_current_role() is distinct from 'admin' then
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
    if not exists (
      select 1 from public.athletes where id = p_athlete_id and archived_at is null
    ) then
      raise exception 'Ginasta não encontrado ou arquivado';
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

create or replace function public.app_guard_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('gtr_last_admin'));
  if not exists (
    select 1 from public.app_roles
    where role = 'admin' and user_id <> old.user_id
  ) then
    raise exception 'Não é possível remover o último administrador';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.app_guard_last_admin() from public, anon, authenticated;

drop trigger if exists app_roles_guard_last_admin_delete on public.app_roles;
create trigger app_roles_guard_last_admin_delete
  before delete on public.app_roles
  for each row when (old.role = 'admin')
  execute function public.app_guard_last_admin();

drop trigger if exists app_roles_guard_last_admin_update on public.app_roles;
create trigger app_roles_guard_last_admin_update
  before update of role on public.app_roles
  for each row when (old.role = 'admin' and new.role is distinct from 'admin')
  execute function public.app_guard_last_admin();

-- 9. Histórico de PBs: a cópia do rollover não gera entradas 'insert' fantasma.
create or replace function public.personal_best_history_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('gtr.skip_pb_history', true), '') = 'on' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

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

-- 10. Rollover: 15 de julho no servidor, cópia de marcações, notas e overrides,
--     fotografia e slug mantidos, e histórico copiado sem duplicados.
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
    'copied_overrides', v_copied_overrides
  );
end;
$$;

revoke all on function public.start_new_season() from public;
revoke all on function public.start_new_season() from anon;
grant execute on function public.start_new_season() to authenticated;

-- 11. Funções de trigger não são para chamar pela API.
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 12. Integridade: apagar uma época, um grupo ou um salto não apaga em cascata
--     o trabalho dos ginastas (as apps arquivam, não apagam).
alter table public.athletes
  drop constraint if exists athletes_season_id_fkey,
  add constraint athletes_season_id_fkey
    foreign key (season_id) references public.seasons(id) on delete restrict;

alter table public.tr_routines
  drop constraint if exists tr_routines_season_id_fkey,
  add constraint tr_routines_season_id_fkey
    foreign key (season_id) references public.seasons(id) on delete restrict;

alter table public.dmt_routines
  drop constraint if exists dmt_routines_season_id_fkey,
  add constraint dmt_routines_season_id_fkey
    foreign key (season_id) references public.seasons(id) on delete restrict;

alter table public.skills
  drop constraint if exists skills_group_id_fkey,
  add constraint skills_group_id_fkey
    foreign key (group_id) references public.skill_groups(id) on delete restrict;

alter table public.athlete_skills
  drop constraint if exists athlete_skills_skill_id_fkey,
  add constraint athlete_skills_skill_id_fkey
    foreign key (skill_id) references public.skills(id) on delete restrict;

alter table public.athlete_skill_notes
  drop constraint if exists athlete_skill_notes_group_id_fkey,
  add constraint athlete_skill_notes_group_id_fkey
    foreign key (group_id) references public.skill_groups(id) on delete restrict;

-- 13. Auditoria: apagar a conta de um utilizador mantém o histórico (alvo fica nulo).
alter table public.app_role_audit
  alter column target_user_id drop not null,
  drop constraint if exists app_role_audit_target_user_id_fkey,
  add constraint app_role_audit_target_user_id_fkey
    foreign key (target_user_id) references auth.users(id) on delete set null;

-- 14. Índices para as chaves estrangeiras que estavam sem índice.
create index if not exists personal_bests_metric_idx on public.personal_bests (metric);
create index if not exists personal_bests_updated_by_idx on public.personal_bests (updated_by);
create index if not exists personal_best_history_changed_by_idx on public.personal_best_history (changed_by);
create index if not exists athlete_skill_notes_group_idx on public.athlete_skill_notes (group_id);
create index if not exists app_role_audit_changed_by_idx on public.app_role_audit (changed_by);
create index if not exists app_role_audit_target_user_idx on public.app_role_audit (target_user_id);

-- 15. Privilégios: a API não precisa de TRUNCATE, REFERENCES, TRIGGER nem MAINTAIN,
--     nem os novos objetos os devem receber por omissão.
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

-- 16. Permissões do service_role (importador com a chave secreta). Equivale à
--     migration 013 "service_role_grants" aplicada em produção.
grant usage on schema public to service_role;
grant select, insert, update, delete on
  public.skill_groups, public.skills, public.athlete_skills, public.athlete_skill_notes,
  public.jump_catalog, public.athletes, public.athlete_profiles, public.tr_routines,
  public.dmt_routines, public.athlete_routine_overrides, public.seasons,
  public.personal_bests, public.personal_best_columns, public.personal_best_history,
  public.app_roles
to service_role;

insert into gtr_migrations.applied (version) values ('20261218210000_seguranca_e_integridade');

end
$migration$;

notify pgrst, 'reload schema';
