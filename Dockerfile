# Termine – statische Web-App, ausgeliefert von einem schlanken Caddy
FROM caddy:2-alpine
# Browser sollen jedes Mal nachfragen, ob es eine neue Version gibt (Cache-Control: no-cache)
RUN printf ':80 {\n\troot * /usr/share/caddy\n\theader Cache-Control "no-cache"\n\tfile_server\n}\n' > /etc/caddy/Caddyfile
COPY site/ /usr/share/caddy/
