-- ============================================================
-- GTR WebApp · Seed de demonstração (dados 100% fictícios)
--
-- Aplicar depois da migration 001_schema.sql, apenas em projetos
-- de desenvolvimento/demonstração. As contas de utilizador da demo
-- são criadas no dashboard do Supabase (Authentication → Users) e
-- associadas aos papéis através das instruções do README.
-- ============================================================

-- Ginastas fictícios da época 2026/27
insert into public.athletes
  (id, season_id, legacy_key, name, sex, birth_date, birth_raw,
   index_category, trs, tr1_raw, dmt1_raw, tr_team_number, dmt_team_number, row_index)
select
  v.id, s.id, v.legacy_key, v.name, v.sex, v.birth_date, v.birth_raw,
  v.index_category, v.trs, v.tr1_raw, v.dmt1_raw, v.tr_team_number, v.dmt_team_number, v.row_index
from public.seasons s
cross join (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'demo-1', 'João Silva', 'M', date '2018-03-05', '05/03/2018', 'Infantis', '1', 'B', 'B', '1', '1', 0),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'demo-2', 'Maria Santos', 'F', date '2018-04-19', '19/04/2018', 'Infantis', '1', 'B', 'B', '1', '2', 1),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'demo-3', 'Pedro Costa', 'M', date '2016-02-11', '11/02/2016', 'Iniciados', '2', 'B', '1ª', '2', '1', 2),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'demo-4', 'Inês Ferreira', 'F', date '2014-06-08', '08/06/2014', 'Juvenis', '2', '1ª', 'B', '1', '2', 3),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'demo-5', 'Duarte Nunes', 'M', date '2012-01-15', '15/01/2012', 'Juniores', '3', '1ª', '1ª', '1', '1', 4),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'demo-6', 'Clara Sousa', 'F', date '2010-09-22', '22/09/2010', 'Seniores', '3', 'E', '1ª', '', '1', 5)
) as v(id, legacy_key, name, sex, birth_date, birth_raw, index_category, trs, tr1_raw, dmt1_raw, tr_team_number, dmt_team_number, row_index)
where s.label = '2026/27'
on conflict (id) do nothing;

insert into public.athlete_profiles
  (athlete_id, observations, links, tr_progress, dmt_progress, dmt_extra_passes, tr_extra_series)
values
  ('a0000000-0000-4000-8000-000000000001', 'Trabalhar aterragens no final da série.', '[]', '[]', '[]', '[]', '[]'),
  ('a0000000-0000-4000-8000-000000000004', 'Progredir os saltos duplos para a F2.', '[]', '[]', '[]', '[]', '[]')
on conflict (athlete_id) do nothing;

-- Catálogo de saltos com DD fixa
insert into public.jump_catalog (apparatus, code, code_key, name, dd, notes)
values
  ('TR', 'Straddle', 'STRADDLE', 'Straddle', 0.00, 'Salto de ligação'),
  ('TR', 'Tuck', 'TUCK', 'Tuck', 0.10, 'Salto de ligação'),
  ('TR', 'Pike', 'PIKE', 'Pike', 0.10, 'Salto de ligação'),
  ('DMT', '02/', '020', 'Barani', 0.20, NULL)
on conflict (apparatus, code_key) do nothing;

-- Catálogo de saltos a treinar
insert into public.skill_groups (id, apparatus, code, label, category, sort_order)
values
  ('b0000000-0000-4000-8000-000000000001', 'TR', 'duplo-atras', 'Duplo Atrás', 'multiplo', 1),
  ('b0000000-0000-4000-8000-000000000002', 'TR', 'barani', 'Barani', 'simples', 2)
on conflict (apparatus, code) do nothing;

insert into public.skills (id, group_id, code, code_key, label, sort_order)
values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', '8--o', '8--O', 'Duplo Atrás Engrupado', 1),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', '8--<', '8--<', 'Duplo Atrás Encarpado', 2),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', '4-o', '4-O', 'Barani', 1)
on conflict (group_id, code_key) do nothing;

insert into public.athlete_skills (athlete_id, skill_id, to_train, performs, note)
values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', true, false, 'A trabalhar a fase de voo'),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', false, true, ''),
  ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', true, false, '')
on conflict (athlete_id, skill_id) do nothing;
