# Termine – App-Dateien über Caddy, /api/* geht an den Datenserver (Container termine-api)
FROM caddy:2-alpine
RUN printf '{\n\tservers {\n\t\ttrusted_proxies static private_ranges\n\t}\n}\n:80 {\n\thandle /api/* {\n\t\treverse_proxy termine-api:3000\n\t}\n\thandle {\n\t\troot * /usr/share/caddy\n\t\theader Cache-Control "no-cache"\n\t\tfile_server\n\t}\n}\n' > /etc/caddy/Caddyfile
COPY site/ /usr/share/caddy/
