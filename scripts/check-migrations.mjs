// Verificação local da sequência de migrations. Não liga à base de dados:
// o estado aplicado continua a ser confirmado no SQL Editor do Supabase.
//
// Duas famílias de nomes: 001..019 (sequência contínua, histórico antigo) e
// timestamps AAAAMMDDHHMMSS_nome.sql (o que o Supabase regista desde a 020).

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const migrationsDir = resolve(here, '../supabase/migrations')
const NAME_RE = /^(\d{3}|\d{14})_[a-z0-9_]+\.sql$/
const files = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort()

if (!files.length) {
  console.error('Nenhuma migration encontrada em supabase/migrations/.')
  process.exit(1)
}

const invalid = files.filter((name) => !NAME_RE.test(name))
if (invalid.length) {
  console.error(`Nomes inválidos: ${invalid.join(', ')}`)
  process.exit(1)
}

const legacy = files.filter((name) => /^\d{3}_/.test(name))
const numbers = legacy.map((name) => Number(name.slice(0, 3)))
const gaps = []
for (let expected = 1; expected <= numbers.at(-1); expected += 1) {
  if (!numbers.includes(expected)) gaps.push(String(expected).padStart(3, '0'))
}

const versions = files.map((name) => name.slice(0, name.indexOf('_')))
const duplicated = versions.filter((version, index) => versions.indexOf(version) !== index)
if (duplicated.length) {
  console.error(`Versões repetidas: ${[...new Set(duplicated)].join(', ')}`)
  process.exit(1)
}

const describe = (name) => {
  const source = readFileSync(join(migrationsDir, name), 'utf8')
  const line = source
    .split('\n')
    .map((row) => row.replace(/^\s*--\s*/, '').trim())
    .find((row) => row && !row.startsWith('===') && !/^GTR SCP/.test(row))
  return line || '(sem descrição)'
}

console.log(`Migrations encontradas: ${files.length}`)
for (const name of files) console.log(`  ${name} — ${describe(name)}`)

if (gaps.length) {
  console.error(`Sequência com falhas: falta ${gaps.join(', ')}.`)
  process.exit(1)
}

console.log('Sequência válida. Cada migration regista-se em gtr_migrations.applied e é no-op se já aplicada.')
