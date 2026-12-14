#!/usr/bin/env bash
# Läuft AM SERVER. Wird ausschließlich über den Deploy-Schlüssel von GitHub Actions aufgerufen
# (in ~/.ssh/authorized_keys als erzwungener Befehl hinterlegt – der Schlüssel kann nichts anderes).
# Erwartet auf stdin ein tar.gz mit: site/, Dockerfile, compose.yml
set -euo pipefail
APP=/opt/apps/termine
cd "$APP"

TMP="$(mktemp -d "$APP/.incoming.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

tar -xzf - -C "$TMP"

for f in Dockerfile compose.yml; do
  [ -f "$TMP/$f" ] || { echo "Fehlt im Paket: $f" >&2; exit 1; }
done
[ -f "$TMP/site/index.html" ] || { echo "Fehlt im Paket: site/index.html" >&2; exit 1; }
[ -f "$TMP/server/server.js" ] || { echo "Fehlt im Paket: server/server.js" >&2; exit 1; }

cp "$TMP/Dockerfile" "$TMP/compose.yml" "$APP/"
rm -rf "$APP/site.new" && cp -r "$TMP/site" "$APP/site.new"
rm -rf "$APP/site.old"
[ -d "$APP/site" ] && mv "$APP/site" "$APP/site.old"
mv "$APP/site.new" "$APP/site"
rm -rf "$APP/site.old"
rm -rf "$APP/server" && cp -r "$TMP/server" "$APP/server"

docker compose up -d --build
docker compose ps
echo "Deploy fertig: $(date -Is)"
