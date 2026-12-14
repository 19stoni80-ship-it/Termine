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
- Fotos bei Besichtigung, Übersiedlung und Räumung (Kamera oder Galerie, verkleinert, auf dem Gerät gespeichert, in der Sicherung enthalten)
- Jede Adresse öffnet Google Maps, Telefonnummer startet einen Anruf
- Erinnerungen am Vortag und vor dem Termin (vorerst nur, solange die App geöffnet ist)
- Sicherung als Datei und Wiederherstellen

## Wichtig: aktueller Stand
Die Termine werden **nur auf dem jeweiligen Gerät** gespeichert. Die Verbindung mit dem gemeinsamen Google Kalender, damit alle dieselben Termine sehen, folgt in einem späteren Schritt.

## Auf dem Handy installieren
- **iPhone (Safari):** Seite öffnen → Teilen-Symbol → „Zum Home-Bildschirm“
- **Android (Chrome):** Seite öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“

## Testserver
Die App läuft als kleiner Caddy-Container `termine` auf dem Testserver (gleicher Aufbau wie bei Die Erben 1980), Adresse **https://termine.tonisteiner.com**.

| Pfad | Zweck |
|---|---|
| `site/` | Die komplette App |
| `Dockerfile`, `compose.yml` | Container `termine` im Docker-Netz `web`, ohne Port nach außen |
| `deploy.ps1` | Erster bzw. manueller Deploy vom eigenen Rechner (nutzt den SSH-Eintrag `tonisteiner`) |
| `deploy/caddy-add.sh` | Trägt die Domain einmalig in die Caddy-Konfiguration ein |
| `setup-autodeploy.ps1` | Einmalige Einrichtung des automatischen Deploys |
| `deploy/server-deploy.sh` | Empfangsskript am Server (`/opt/apps/termine/`) |
| `.github/workflows/deploy.yml` | Automatischer Deploy bei jedem Push auf `main` (nach der Einrichtung) |

Serveradresse und Schlüssel stehen bewusst **nicht** im Repository, sondern nur als GitHub-Secrets (`DEPLOY_KEY`, `KNOWN_HOSTS`, `DEPLOY_HOST`).
