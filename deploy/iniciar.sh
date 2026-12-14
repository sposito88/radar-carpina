#!/bin/sh
# Sobe o site na hora (com os dados que vieram na imagem) e atualiza todo dia em HORA_COLETA.
set -u
(
  sleep 60
  /app/deploy/atualizar.sh || echo "[$(date '+%F %T')] coleta falhou; mantendo os dados anteriores"
  while true; do
    agora=$(date +%s)
    alvo=$(date -d "$(date +%F) $HORA_COLETA" +%s 2>/dev/null || date -D '%Y-%m-%d %H:%M' -d "$(date +%F) $HORA_COLETA" +%s)
    [ "$alvo" -le "$agora" ] && alvo=$((alvo + 86400))
    sleep $((alvo - agora))
    /app/deploy/atualizar.sh || echo "[$(date '+%F %T')] coleta falhou; mantendo os dados anteriores"
  done
) &
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
