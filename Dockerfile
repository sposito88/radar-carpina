# Radar Carpina: site estático (Caddy) + atualização diária dos dados dentro do container.
FROM node:22-alpine AS site
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM caddy:2-alpine
RUN apk add --no-cache python3 tzdata
ENV TZ=America/Recife \
    RADAR_BRUTO=/data/bruto \
    RADAR_FOTOS=/srv/site/fotos \
    HORA_COLETA=03:30
WORKDIR /app
COPY coleta/ /app/coleta/
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY deploy/atualizar.sh deploy/iniciar.sh /app/deploy/
COPY --from=site /app/web/dist /srv/site
RUN chmod +x /app/deploy/*.sh && mkdir -p /data/bruto
VOLUME /data
EXPOSE 80
CMD ["/app/deploy/iniciar.sh"]
