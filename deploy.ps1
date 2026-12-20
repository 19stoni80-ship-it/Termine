# Termine – auf den Testserver bringen (manueller Weg)
# Aufruf in PowerShell im Ordner dieser Datei:  powershell -ExecutionPolicy Bypass -File .\deploy.ps1
# Nutzt den SSH-Eintrag "tonisteiner" aus %USERPROFILE%\.ssh\config (eingerichtet für Die Erben 1980).

$ErrorActionPreference = 'Stop'
$Domain    = 'termine.tonisteiner.com'
$HostAlias = 'tonisteiner'
$Remote    = '/opt/apps/termine'
$Here      = Split-Path -Parent $MyInvocation.MyCommand.Path
function Step($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }

Step 'Schritt 1: Verbindung zum Server prüfen'
ssh -o BatchMode=yes $HostAlias 'whoami'
if ($LASTEXITCODE -ne 0) { Write-Host 'Keine Verbindung zum Server (SSH-Eintrag "tonisteiner").' -ForegroundColor Red; exit 1 }

Step 'Schritt 2: Dateien auf den Server kopieren'
ssh $HostAlias "mkdir -p $Remote"
Push-Location $Here
tar -czf "$env:TEMP\termine-site.tgz" site server Dockerfile Caddyfile compose.yml deploy/caddy-add.sh
Pop-Location
scp "$env:TEMP\termine-site.tgz" "${HostAlias}:$Remote/termine-site.tgz"
Remove-Item "$env:TEMP\termine-site.tgz"
ssh $HostAlias "cd $Remote && rm -rf site server && tar -xzf termine-site.tgz && rm termine-site.tgz && sed -i 's/\r$//' deploy/caddy-add.sh"

Step 'Schritt 3: Container bauen und starten'
ssh $HostAlias "cd $Remote && docker compose up -d --build && docker compose ps"

Step 'Schritt 4: Caddy (HTTPS) einrichten (nur beim ersten Mal)'
ssh $HostAlias "bash $Remote/deploy/caddy-add.sh $Domain"

Step 'Schritt 5: Prüfen'
ssh $HostAlias "cd $Remote && docker compose logs --tail 20"
Write-Host "`nFalls noch kein Benutzer existiert, steht der Einrichtungscode oben im Protokoll von termine-api."
Write-Host "`nHTTPS-Test (klappt erst, wenn der DNS-Eintrag für $Domain gesetzt ist):"
curl.exe -sI "https://$Domain" | Select-Object -First 5
Write-Host "`nFertig. Die App liegt unter https://$Domain" -ForegroundColor Green
