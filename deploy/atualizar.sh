#!/bin/sh
# Coleta de novo no SAPL e troca os dados do site só se tudo vier completo e conferido.
# Se algo falhar, o site continua com a última versão boa.
set -eu
NOVO=$(mktemp -d)
trap 'rm -rf "$NOVO"' EXIT
echo "[$(date '+%F %T')] coleta começou"
python3 /app/coleta/coletar.py
RADAR_SAIDA="$NOVO" python3 /app/coleta/processar.py
for f in radar.json propostas.json votacoes.json; do
  cp "$NOVO/$f" "/srv/site/dados/$f.tmp"
done
for f in radar.json propostas.json votacoes.json; do
  mv "/srv/site/dados/$f.tmp" "/srv/site/dados/$f"
done
echo "[$(date '+%F %T')] dados publicados"
