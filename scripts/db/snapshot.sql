-- ============================================================
-- GTR SCP · Snapshot normalizado do catálogo (para comparar estados)
-- Lista ordenada de linhas: políticas, colunas, restrições, índices,
-- funções (hash do corpo), triggers, grants, enum e buckets.
-- Uso: psql -At -f scripts/db/snapshot.sql > estado.txt
-- ============================================================

select line from (
  select 'policy|' || schemaname || '.' || tablename || '|' || policyname || '|' || cmd
    || '|' || array_to_string(roles, ',') || '|' || coalesce(qual, '') || '|' || coalesce(with_check, '') as line
  from pg_policies
  where schemaname in ('public', 'storage')

  union all
  select 'column|' || c.relname || '|' || a.attname || '|' || format_type(a.atttypid, a.atttypmod)
    || '|notnull=' || a.attnotnull || '|default=' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped

  union all
  select 'constraint|' || conrelid::regclass::text || '|' || conname || '|' || pg_get_constraintdef(oid)
  from pg_constraint
  where connamespace = 'public'::regnamespace

  union all
  select 'index|' || tablename || '|' || indexname || '|' || indexdef
  from pg_indexes
  where schemaname = 'public'

  union all
  select 'function|' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
    || '|secdef=' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ','), '')
    || '|body=' || md5(pg_get_functiondef(p.oid))
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace

  union all
  select 'trigger|' || tgrelid::regclass::text || '|' || tgname || '|' || pg_get_triggerdef(oid)
  from pg_trigger
  where not tgisinternal

  union all
  select 'grant|' || c.relname || '|' || coalesce(g.rolname, 'public') || '|' || p.privilege_type
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(c.relacl) p
  left join pg_roles g on g.oid = p.grantee
  where n.nspname in ('public', 'storage') and c.relkind = 'r'
    and (g.rolname in ('anon', 'authenticated', 'service_role') or p.grantee = 0)

  union all
  select 'fgrant|' || p.proname || '|' || coalesce(g.rolname, 'public') || '|EXECUTE'
  from pg_proc p
  cross join lateral aclexplode(p.proacl) a
  left join pg_roles g on g.oid = a.grantee
  where p.pronamespace = 'public'::regnamespace
    and (g.rolname in ('anon', 'authenticated', 'service_role') or a.grantee = 0)

  union all
  select 'enum|' || t.typname || '|' || e.enumlabel || '|' || e.enumsortorder
  from pg_enum e
  join pg_type t on t.oid = e.enumtypid
  where t.typnamespace = 'public'::regnamespace

  union all
  select 'bucket|' || id || '|public=' || public || '|' || coalesce(file_size_limit::text, '')
    || '|' || coalesce(array_to_string(allowed_mime_types, ','), '')
  from storage.buckets
) snap
order by line;
