# Termine – App-Dateien über Caddy, /api/* geht an den Datenserver (Container termine-api)
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY site/ /usr/share/caddy/
