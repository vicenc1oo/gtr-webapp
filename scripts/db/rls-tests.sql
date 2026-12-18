-- ============================================================
-- GTR SCP · Testes de acesso (RLS, storage, RPCs e rollover)
-- Só para uma base de teste vazia e já migrada (ver test-db.sh).
-- Tudo corre numa transação que termina em ROLLBACK: não deixa dados.
-- Falha com "FALHOU: ..." na primeira verificação que não cumpre.
-- ============================================================

begin;

create or replace function pg_temp.check(p_name text, p_ok boolean)
returns void
language plpgsql
as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'FALHOU: %', p_name;
  end if;
  raise notice 'ok - %', p_name;
end;
$$;

create or replace function pg_temp.expect_error(p_name text, p_sql text, p_state text)
returns void
language plpgsql
as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate <> p_state then
      raise exception 'FALHOU: % (erro % em vez de %: %)', p_name, sqlstate, p_state, sqlerrm;
    end if;
    raise notice 'ok - %', p_name;
    return;
  end;
  raise exception 'FALHOU: % (não houve erro)', p_name;
end;
$$;

create or replace function pg_temp.as_user(p_uid uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid::text, 'role', 'authenticated')::text, true);
  execute 'set role authenticated';
end;
$$;

create or replace function pg_temp.as_postgres()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'reset role';
end;
$$;

-- ---------- Fixtures (como postgres) ----------
delete from public.seasons;

insert into public.seasons (id, label, start_date, end_date) values
  ('50000000-0000-0000-0000-000000000001', '2026/27', '2026-09-01', '2099-07-31'),
  ('50000000-0000-0000-0000-000000000002', '2024/25', '2024-09-01', '2025-07-31');

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'admin@teste.pt'),
  ('10000000-0000-0000-0000-000000000002', 'treinador@teste.pt'),
  ('10000000-0000-0000-0000-000000000003', 'ginasta.a@teste.pt'),
  ('10000000-0000-0000-0000-000000000004', 'ginasta.b@teste.pt'),
  ('10000000-0000-0000-0000-000000000005', 'sem.palavra@teste.pt'),
  ('10000000-0000-0000-0000-000000000006', 'admin2@teste.pt');

insert into public.athletes (id, season_id, name, sex, index_category, row_index, photo_path) values
  ('a0000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'Ana', 'F', 'Infantis', 1,
   'athletes/a0000000-0000-0000-0000-000000000001/profile.webp'),
  ('a0000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 'Beatriz', 'F', 'Infantis', 2,
   'athletes/a0000000-0000-0000-0000-000000000002/profile.webp'),
  ('a0000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000002', 'Carla', 'F', 'Juvenis', 3, null),
  ('a0000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000001', 'Diana', 'F', 'Juvenis', 4, null);

insert into storage.objects (bucket_id, name) values
  ('athlete-photos', 'athletes/a0000000-0000-0000-0000-000000000001/profile.webp'),
  ('athlete-photos', 'athletes/a0000000-0000-0000-0000-000000000002/profile.webp'),
  ('athlete-photos', 'athletes/a0000000-0000-0000-0000-000000000003/profile.webp');

insert into public.app_roles (user_id, role, athlete_id, password_set_at) values
  ('10000000-0000-0000-0000-000000000001', 'admin', null, now()),
  ('10000000-0000-0000-0000-000000000002', 'treinador', null, now()),
  ('10000000-0000-0000-0000-000000000003', 'ginasta', 'a0000000-0000-0000-0000-000000000001', now()),
  ('10000000-0000-0000-0000-000000000004', 'ginasta', 'a0000000-0000-0000-0000-000000000002', now()),
  ('10000000-0000-0000-0000-000000000005', 'treinador', null, null),
  ('10000000-0000-0000-0000-000000000006', 'treinador', null, now())
on conflict (user_id) do update
  set role = excluded.role,
      athlete_id = excluded.athlete_id,
      password_set_at = excluded.password_set_at;

-- ---------- 1. Ginasta A: só a sua fotografia e a sua ficha ----------
select pg_temp.as_user('10000000-0000-0000-0000-000000000003');

do $$
declare n integer;
begin
  select count(*) into n from storage.objects where bucket_id = 'athlete-photos';
  perform pg_temp.check('ginasta A vê 1 fotografia (a sua)', n = 1);

  select count(*) into n from storage.objects
  where bucket_id = 'athlete-photos' and name = 'athletes/a0000000-0000-0000-0000-000000000001/profile.webp';
  perform pg_temp.check('ginasta A vê a sua fotografia', n = 1);

  select count(*) into n from public.athletes;
  perform pg_temp.check('ginasta A vê só a sua ficha', n = 1);
end $$;

do $$
declare n integer;
begin
  update public.athletes set name = 'X' where id = 'a0000000-0000-0000-0000-000000000002';
  get diagnostics n = row_count;
  perform pg_temp.check('ginasta A não altera ficha alheia (0 linhas)', n = 0);

  insert into public.personal_bests (athlete_id, apparatus, metric, value)
  values ('a0000000-0000-0000-0000-000000000001', 'TR',
          (select key from public.personal_best_columns where kind = 'pb' order by sort_order limit 1), 12.5);
  raise notice 'ok - ginasta A regista PB na sua época aberta';
end $$;

select pg_temp.expect_error(
  'ginasta A não regista PB de B',
  $q$ insert into public.personal_bests (athlete_id, apparatus, metric, value)
      values ('a0000000-0000-0000-0000-000000000002', 'TR',
              (select key from public.personal_best_columns where kind = 'pb' order by sort_order limit 1), 9) $q$,
  '42501');

select pg_temp.as_postgres();

-- ---------- 2. Ginasta B não vê a fotografia de A ----------
select pg_temp.as_user('10000000-0000-0000-0000-000000000004');

do $$
declare n integer;
begin
  select count(*) into n from storage.objects
  where bucket_id = 'athlete-photos' and name = 'athletes/a0000000-0000-0000-0000-000000000001/profile.webp';
  perform pg_temp.check('ginasta B não vê a fotografia de A', n = 0);
end $$;

select pg_temp.as_postgres();

-- ---------- 3. Treinador: lê tudo, edita época aberta, não apaga, não mexe em época fechada ----------
select pg_temp.as_user('10000000-0000-0000-0000-000000000002');

do $$
declare n integer;
begin
  select count(*) into n from storage.objects where bucket_id = 'athlete-photos';
  perform pg_temp.check('treinador vê as 3 fotografias', n = 3);

  update public.athletes set name = 'Ana M.' where id = 'a0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  perform pg_temp.check('treinador edita ginasta de época aberta', n = 1);
end $$;

do $$
declare n integer;
begin
  delete from public.athletes where id = 'a0000000-0000-0000-0000-000000000004';
  get diagnostics n = row_count;
  perform pg_temp.check('treinador não apaga ginastas (0 linhas)', n = 0);

  update public.athletes set name = 'Y' where id = 'a0000000-0000-0000-0000-000000000003';
  get diagnostics n = row_count;
  perform pg_temp.check('treinador não altera ginasta de época fechada (0 linhas)', n = 0);
end $$;

select pg_temp.expect_error(
  'treinador não insere ginasta numa época fechada',
  $q$ insert into public.athletes (season_id, name, sex, index_category, row_index)
      values ('50000000-0000-0000-0000-000000000002', 'Nova', 'F', 'Juvenis', 9) $q$,
  '42501');

select pg_temp.expect_error(
  'treinador não escreve foto de ginasta de época fechada',
  $q$ insert into storage.objects (bucket_id, name)
      values ('athlete-photos', 'athletes/a0000000-0000-0000-0000-000000000003/outra.webp') $q$,
  '42501');

select pg_temp.expect_error(
  'treinador não chama RPC de administração',
  $q$ select * from public.list_users_with_roles() $q$,
  'P0001');

do $$
begin
  perform pg_temp.check('treinador não tem TRUNCATE na API',
    not has_table_privilege('authenticated', 'public.athletes', 'TRUNCATE'));
end $$;

select pg_temp.as_postgres();

-- ---------- 4. Administrador ----------
select pg_temp.as_user('10000000-0000-0000-0000-000000000001');

do $$
declare n integer;
begin
  delete from public.athletes where id = 'a0000000-0000-0000-0000-000000000004';
  get diagnostics n = row_count;
  perform pg_temp.check('administrador apaga ginasta', n = 1);

  select count(*) into n from public.list_users_with_roles();
  perform pg_temp.check('administrador lista utilizadores', n >= 5);
end $$;

select pg_temp.expect_error(
  'rollover bloqueado antes de 15 de julho da época em curso',
  $q$ select public.start_new_season() $q$,
  'P0001');

select pg_temp.as_postgres();

-- ---------- 5. Conta sem palavra-passe definida: não lê nada até a definir ----------
select pg_temp.as_user('10000000-0000-0000-0000-000000000005');

do $$
declare n integer;
begin
  select count(*) into n from public.athletes;
  perform pg_temp.check('conta sem palavra-passe não vê ginastas', n = 0);

  select count(*) into n from storage.objects where bucket_id = 'athlete-photos';
  perform pg_temp.check('conta sem palavra-passe não vê fotografias', n = 0);

  perform pg_temp.check('conta sem palavra-passe não tem papel', public.app_current_role() is null);

  perform public.mark_password_set();
  perform pg_temp.check('mark_password_set funciona sem palavra-passe marcada',
    public.app_current_role() = 'treinador');

  select count(*) into n from public.athletes;
  perform pg_temp.check('depois de marcar, o papel passa a valer', n >= 1);
end $$;

select pg_temp.as_postgres();

-- ---------- 6. Rollover: marcações, notas, overrides, fotografia e histórico ----------
insert into public.skill_groups (id, apparatus, code, label)
values ('6a000000-0000-0000-0000-000000000001', 'TR', 'G1', 'Grupo 1');

insert into public.skills (id, group_id, code, code_key, label)
values ('6b000000-0000-0000-0000-000000000001', '6a000000-0000-0000-0000-000000000001', 'S1', 'S1', 'Salto 1');

insert into public.athlete_skills (athlete_id, skill_id, to_train, performs, note)
values ('a0000000-0000-0000-0000-000000000001', '6b000000-0000-0000-0000-000000000001', true, false, '');

insert into public.athlete_skill_notes (athlete_id, group_id, notes)
values ('a0000000-0000-0000-0000-000000000001', '6a000000-0000-0000-0000-000000000001', 'nota');

insert into public.athlete_routine_overrides (athlete_id, slot, preset_code, custom_data)
values ('a0000000-0000-0000-0000-000000000001', 'trF1', null, '{}'::jsonb);

update public.seasons set end_date = '2026-07-31' where id = '50000000-0000-0000-0000-000000000001';

select pg_temp.as_user('10000000-0000-0000-0000-000000000001');

do $$
declare
  v_result jsonb;
  v_new_a uuid;
  v_old_hist integer;
  v_new_hist integer;
begin
  select public.start_new_season() into v_result;
  perform pg_temp.check('rollover copia 2 ginastas', (v_result->>'copied')::int = 2);
  perform pg_temp.check('rollover copia 1 marcação', (v_result->>'copied_skills')::int = 1);
  perform pg_temp.check('rollover copia 1 nota', (v_result->>'copied_notes')::int = 1);
  perform pg_temp.check('rollover copia 1 override', (v_result->>'copied_overrides')::int = 1);

  select id into v_new_a from public.athletes
  where season_id = (v_result->>'season_id')::uuid
    and slug = (select slug from public.athletes where id = 'a0000000-0000-0000-0000-000000000001');
  perform pg_temp.check('rollover cria a ficha nova de A', v_new_a is not null);

  select count(*) into v_old_hist from public.personal_best_history
  where athlete_id = 'a0000000-0000-0000-0000-000000000001';
  select count(*) into v_new_hist from public.personal_best_history where athlete_id = v_new_a;
  perform pg_temp.check('rollover não duplica o histórico de PBs', v_old_hist = v_new_hist);

  perform pg_temp.check('marcação passa para a ficha nova',
    (select count(*) from public.athlete_skills where athlete_id = v_new_a) = 1);
end $$;

select pg_temp.as_postgres();

-- Depois do rollover, a ginasta continua a ver a sua fotografia (caminho da época anterior).
select pg_temp.as_user('10000000-0000-0000-0000-000000000003');

do $$
declare n integer;
begin
  select count(*) into n from storage.objects
  where bucket_id = 'athlete-photos' and name = 'athletes/a0000000-0000-0000-0000-000000000001/profile.webp';
  perform pg_temp.check('ginasta vê a sua fotografia depois do rollover', n = 1);
end $$;

select pg_temp.as_postgres();

-- ---------- 7. Último administrador e privilégios ----------
update public.app_roles set role = 'admin' where user_id = '10000000-0000-0000-0000-000000000006';

do $$
begin
  update public.app_roles set role = 'treinador' where user_id = '10000000-0000-0000-0000-000000000006';
  raise notice 'ok - com dois administradores, um pode ser despromovido';
end $$;

select pg_temp.expect_error(
  'não se despromove o último administrador',
  $q$ update public.app_roles set role = 'treinador' where user_id = '10000000-0000-0000-0000-000000000001' $q$,
  'P0001');

select pg_temp.expect_error(
  'não se apaga o último administrador',
  $q$ delete from public.app_roles where user_id = '10000000-0000-0000-0000-000000000001' $q$,
  'P0001');

do $$
begin
  perform pg_temp.check('anon não executa handle_new_user',
    not has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE'));
  perform pg_temp.check('authenticated não executa handle_new_user',
    not has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE'));
end $$;

rollback;
