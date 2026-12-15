# Termine

Einfache Termin-App für unsere Firma. Läuft im Browser und lässt sich auf dem Handy wie eine App installieren.

## Funktionen
- Terminarten: Übersiedlung, Transport, HV aufstellen, Punschlieferungen, Räumungen, Besichtigung, Dove Tour, Wahlplakatständer, Angebot schreiben, Lager (jede mit eigener Farbe)
- Pflichtfelder für alle: Terminart, Datum, Beginn, Ende, mindestens ein Mitarbeiter (mehrere möglich)
  - Übersiedlung: Kunde, Adresse von, Adresse nach, Telefonnummer, dazu Strecke in Google Maps
  - Räumungen, Besichtigung: Kunde, Adresse, Telefonnummer (Besichtigung zusätzlich Stockwerk, Lift usw. freiwillig, wird in Folgetermine übernommen)
  - Übersiedlung (je für von und nach) und Räumungen: Stockwerk und Lift (Pflicht), Trageweg, Halteverbotszone, Bemerkung zum Zugang (freiwillig); ⚠️ ohne Lift ab dem 2. Stock
  - Dove Tour: Filiale von (Rossmann/DM), Stadt, Filiale (Adresse)
  - Lager: keine Zusatzfelder
  - alle anderen: Kunde, Adresse (Telefon freiwillig)
- Tages-, Wochen- und Monatsansicht, Filter nach Person und Terminart
- Aus einer Besichtigung direkt Angebot schreiben, Übersiedlung, Räumung oder HV aufstellen anlegen (Kundendaten werden übernommen, Termine sind verknüpft)
- Fotos bei Besichtigung, Übersiedlung und Räumung (Kamera oder Galerie, verkleinert, am Server gespeichert)
- Termine auf weitere Tage kopieren (mehrtägige Arbeiten, Wochenende wahlweise auslassen)
- PDF-Dateien bei allen Terminarten (z. B. Angebote, Aufträge; bis 20 MB je Datei, am Server gespeichert)
- Jede Adresse öffnet Google Maps, Telefonnummer startet einen Anruf
- Erinnerungen am Vortag und vor dem Termin (vorerst nur, solange die App geöffnet ist)
- Sicherung als Datei und Wiederherstellen

## Anmeldung und gemeinsame Daten
- Jeder Mitarbeiter meldet sich mit Name und Passwort an. Admins sehen alle Termine, Mitarbeiter nur die, bei denen sie eingeteilt sind (vom Server erzwungen, auch für Fotos und PDFs).
- Admins (Thomas, Marvin) legen unter ⚙︎ → „Mitarbeiter verwalten“ Mitarbeiter an, vergeben Startpasswörter, sperren oder machen andere zu Admins.
- Neue Mitarbeiter legen bei der ersten Anmeldung ihr eigenes Passwort fest.
- Ersteinrichtung: Beim allerersten Start gibt es noch keinen Benutzer. Der Einrichtungscode steht im Protokoll: `docker logs termine-api`. Wer ihn eingibt, wird erster Admin.
- Termine, die vor dem Login nur auf einem Gerät lagen, lädt man unter ⚙︎ → „Alte Termine hochladen“ einmalig hoch.
- Daten am Server: Docker-Volume `termine-daten` (Datei `db.json` und Ordner `photos/`). Sicherung z. B. mit `docker run --rm -v termine_termine-daten:/d -v $PWD:/b alpine tar czf /b/termine-daten.tgz -C /d .`

## Auf dem Handy installieren
- **iPhone (Safari):** Seite öffnen → Teilen-Symbol → „Zum Home-Bildschirm“
- **Android (Chrome):** Seite öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“

## Testserver
Die App läuft als kleiner Caddy-Container `termine` auf dem Testserver (gleicher Aufbau wie bei Die Erben 1980), Adresse **https://termine.tonisteiner.com**.

| Pfad | Zweck |
|---|---|
| `site/` | Die komplette App |
| `server/` | Datenserver (Node.js, ohne Zusatzpakete): Anmeldung, Mitarbeiter, Termine, Fotos, PDF-Dateien |
| `Dockerfile`, `compose.yml` | Container `termine` (App, leitet `/api` weiter) und `termine-api` (Daten) im Docker-Netz `web`, ohne Port nach außen |
| `deploy.ps1` | Erster bzw. manueller Deploy vom eigenen Rechner (nutzt den SSH-Eintrag `tonisteiner`) |
| `deploy/caddy-add.sh` | Trägt die Domain einmalig in die Caddy-Konfiguration ein |
| `setup-autodeploy.ps1` | Einmalige Einrichtung des automatischen Deploys |
| `deploy/server-deploy.sh` | Empfangsskript am Server (`/opt/apps/termine/`) |
| `.github/workflows/deploy.yml` | Automatischer Deploy bei jedem Push auf `main` (nach der Einrichtung) |

Serveradresse und Schlüssel stehen bewusst **nicht** im Repository, sondern nur als GitHub-Secrets (`DEPLOY_KEY`, `KNOWN_HOSTS`, `DEPLOY_HOST`).
