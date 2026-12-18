// Helpers comuns à camada Supabase. Centralizam a validação de configuração,
// o desembrulhar de respostas e a tolerância a migrations ainda por executar.

import { supabase } from '../supabase'

export const CATALOG_MIGRATION_HINT =
  'A tabela do catálogo ainda não existe. Aplica o schema do Supabase (supabase/migrations/001_schema.sql).'
export const SKILLS_MIGRATION_HINT =
  'A tabela de saltos a treinar ainda não existe. Aplica o schema do Supabase (supabase/migrations/001_schema.sql).'
export const SKILL_CATEGORY_MIGRATION_HINT =
  'A classificação dos saltos ainda não está disponível. Aplica o schema do Supabase (supabase/migrations/001_schema.sql).'
export const PERSONAL_BESTS_MIGRATION_HINT =
  'A tabela de personal bests ainda não existe. Aplica o schema do Supabase (supabase/migrations/001_schema.sql).'
export const COMPETITION_PBS_MIGRATION_HINT =
  'A tabela de PBs de competição ainda não existe. Aplica o schema do Supabase (supabase/migrations/001_schema.sql).'

export const unwrap = ({ data, error }) => {
  if (error) throw error
  return data
}

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase não está configurado.')
  return supabase
}

export const touch = () => new Date().toISOString()

export function isMissingTableError(error) {
  const code = String(error?.code || '')
  const message = String(error?.message || '')
  if (code === '42P01' || code === 'PGRST205') return true
  return (
    /jump_catalog|skill_groups|skills|athlete_skills|personal_best|competition_pb|athlete_series_versions/i.test(message) &&
    /schema cache|relation .*does not exist|table .*not find/i.test(message)
  )
}

export function isMissingColumnError(error) {
  const code = String(error?.code || '')
  const message = String(error?.message || '')
  return (
    code === '42703' ||
    (/\bcolumn\b/i.test(message) && /schema cache|does not exist/i.test(message))
  )
}

// Executa uma query e traduz "tabela não existe" numa mensagem accionável.
export async function runWithMigrationHint(run, hint) {
  try {
    return unwrap(await run())
  } catch (error) {
    if (isMissingTableError(error)) throw new Error(hint, { cause: error })
    throw error
  }
}
