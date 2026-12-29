#!/usr/bin/env bash
set -eu
umask 077
export PGHOST=127.0.0.1 PGPORT=55432 PGUSER=essencial PGDATABASE=essencial_test
: "${PGPASSWORD:?Use a senha da base descartável}"
temp=$(mktemp -d)
destino=essencial_restauro_$$
trap 'rm -rf "$temp"' EXIT
pg_dump -Fc -f "$temp/backup"
inicio=$(date +%s%3N)
createdb "$destino"
trap 'dropdb "$destino"; rm -rf "$temp"' EXIT
pg_restore --exit-on-error -d "$destino" "$temp/backup"
psql -XAt -v ON_ERROR_STOP=1 -d "$destino" -c 'SELECT unica FROM instalacao WHERE unica' | grep -qx t
echo "Restauro e primeira leitura em $(($(date +%s%3N)-inicio)) ms"
for base in "$PGDATABASE" "$destino"; do
 psql -XAt -v ON_ERROR_STOP=1 -d "$base" >"$temp/$base" <<'SQL'
SELECT format('SELECT %L, count(*), md5(coalesce(string_agg(linha, chr(10) ORDER BY linha COLLATE "C"),%L)) FROM (SELECT to_jsonb(t)::text linha FROM %I.%I t) dados',tablename,'',schemaname,tablename)
FROM pg_tables WHERE schemaname='public' ORDER BY tablename
\gexec
SQL
done
cmp "$temp/$PGDATABASE" "$temp/$destino"
cut -d'|' -f1,2 "$temp/$destino"
echo "Comparação concluída em $(($(date +%s%3N)-inicio)) ms"
