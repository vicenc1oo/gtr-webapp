// Verificação local da sequência de migrations. Não liga à base de dados:
// o estado aplicado continua a ser confirmado no SQL Editor do Supabase.

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const migrationsDir = resolve(here, '../supabase/migrations')
const files = readdirSync(migrationsDir)
  .filter((name) => /^\d{3}_.*\.sql$/.test(name))
  .sort()

if (!files.length) {
  console.error('Nenhuma migration encontrada em supabase/migrations/.')
  process.exit(1)
}

const numbers = files.map((name) => Number(name.slice(0, 3)))
const gaps = []
for (let expected = 1; expected <= numbers.at(-1); expected += 1) {
  if (!numbers.includes(expected)) gaps.push(String(expected).padStart(3, '0'))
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

console.log('Sequência contínua. Confirma no SQL Editor quais já foram aplicadas.')
