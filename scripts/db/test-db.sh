#!/usr/bin/env bash
# Testa as migrations numa base Postgres vazia (local ou CI):
#   1. constrói a base com os stubs do Supabase e as migrations;
#   2. volta a correr tudo: não pode haver erros nem alterações ao estado;
#   3. corre os testes de acesso (rls-tests.sql), numa transação revertida.
# Uso: DB_URL=postgres://postgres:postgres@localhost:5432/gtr_test scripts/db/test-db.sh
set -euo pipefail
export LC_ALL=C

: "${DB_URL:?Define DB_URL com uma base de teste vazia}"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
migrations="$here/../../supabase/migrations"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

run() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$1" >/dev/null; }
state() { psql "$DB_URL" -At -f "$here/snapshot.sql"; }

echo "1/4 Stubs do Supabase e migrations (instalação do zero)"
run "$here/supabase-stubs.sql"
for file in "$migrations"/*.sql; do
  run "$file"
done
state > "$work/primeira.txt"
echo "    $(wc -l < "$work/primeira.txt") linhas de estado"

echo "2/4 Migrations outra vez (têm de ser no-op)"
for file in "$migrations"/*.sql; do
  run "$file"
done
state > "$work/segunda.txt"
if ! diff -u "$work/primeira.txt" "$work/segunda.txt"; then
  echo "FALHOU: a segunda execução alterou o estado" >&2
  exit 1
fi
echo "    estado inalterado"

echo "3/4 Migrations em ordem inversa, sobre a base já migrada (caso A1)"
while IFS= read -r file; do
  run "$file"
done < <(printf '%s\n' "$migrations"/*.sql | sort -r)
state > "$work/terceira.txt"
diff -q "$work/primeira.txt" "$work/terceira.txt" >/dev/null || {
  echo "FALHOU: re-execução isolada alterou o estado" >&2
  exit 1
}
echo "    estado inalterado"

echo "4/4 Testes de acesso (RLS, storage, RPCs, rollover)"
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$here/rls-tests.sql" 2>&1 \
  | grep -E "ok - |FALHOU|ERROR" \
  | sed -e 's/^.*NOTICE:  //' -e 's/^/    /'
echo "Migrations e testes de acesso OK."
