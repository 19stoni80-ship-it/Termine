# Einmalige Einrichtung des automatischen Deploys (GitHub Actions -> Testserver)
# Aufruf in PowerShell im Ordner dieser Datei:
#   powershell -ExecutionPolicy Bypass -File .\setup-autodeploy.ps1
# Voraussetzung: deploy.ps1 lief einmal erfolgreich.
#
#  1. Eigener Deploy-Schlüssel nur für GitHub (%USERPROFILE%\.ssh\termine-deploy)
#  2. Empfangsskript server-deploy.sh auf den Server
#  3. NACH IHRER BESTÄTIGUNG: Schlüssel am Server eintragen, darf NUR server-deploy.sh ausführen
#  4. Test-Deploy
#  5. Die drei Werte für GitHub (DEPLOY_KEY, KNOWN_HOSTS, DEPLOY_HOST) nacheinander in die Zwischenablage

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$App  = '/opt/apps/termine'
$Key  = Join-Path $env:USERPROFILE '.ssh\termine-deploy'
function Step($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }

Step 'Verbindung zum Server prüfen'
ssh -o BatchMode=yes tonisteiner 'whoami'
if ($LASTEXITCODE -ne 0) { Write-Host 'Keine Verbindung – bitte zuerst deploy.ps1 erfolgreich ausführen.' -ForegroundColor Red; Read-Host 'Enter'; exit 1 }
$cfg  = ssh -G tonisteiner
$Ip   = (($cfg | Select-String '^hostname ') -split ' ')[1]
$User = (($cfg | Select-String '^user ') -split ' ')[1]
$Target = "$User@$Ip"

Step '1. Deploy-Schlüssel für GitHub'
if (-not (Test-Path $Key)) {
  if ($PSVersionTable.PSVersion.Major -ge 7) { ssh-keygen -t ed25519 -N '' -C 'termine-deploy' -f $Key | Out-Null }
  else { ssh-keygen -t ed25519 -N '""' -C 'termine-deploy' -f $Key | Out-Null }
  Write-Host "Erstellt: $Key"
} else { Write-Host "Vorhanden: $Key" }
$Pub = (Get-Content "$Key.pub" -Raw).Trim()

Step '2. Empfangsskript auf den Server'
ssh tonisteiner "mkdir -p $App"
scp "$Here\deploy\server-deploy.sh" "tonisteiner:$App/server-deploy.sh"
ssh tonisteiner "sed -i 's/\r$//' $App/server-deploy.sh && chmod 755 $App/server-deploy.sh"

Step '3. Deploy-Schlüssel am Server eintragen'
$Line = "command=`"$App/server-deploy.sh`",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $Pub"
Write-Host "Folgende Zeile wird in ~/.ssh/authorized_keys von $User ergänzt:" -ForegroundColor Yellow
Write-Host $Line
Write-Host 'Der Schlüssel kann damit NUR die Termin-App aktualisieren – sonst nichts.'
$ok = Read-Host 'Eintragen? (j/n)'
if ($ok -notmatch '^[jJyY]') { Write-Host 'Abgebrochen – am Server wurde nichts eingetragen.'; Read-Host 'Enter'; exit 0 }
$tmp = Join-Path $env:TEMP 'termine-authkey.txt'
[IO.File]::WriteAllText($tmp, "$Line`n")
scp $tmp "tonisteiner:/tmp/termine-authkey.txt"
Remove-Item $tmp
ssh tonisteiner "grep -q 'termine-deploy' ~/.ssh/authorized_keys && echo 'Schlüssel war schon eingetragen.' || (cat /tmp/termine-authkey.txt >> ~/.ssh/authorized_keys && echo 'Schlüssel eingetragen.'); rm -f /tmp/termine-authkey.txt"

Step '4. Test-Deploy mit dem neuen Schlüssel'
Push-Location $Here
$keyQ = '"' + $Key + '"'
cmd /c "tar -czf - site server Dockerfile compose.yml | ssh -i $keyQ -o IdentitiesOnly=yes -o BatchMode=yes $Target"
$rc = $LASTEXITCODE
Pop-Location
if ($rc -ne 0) { Write-Host "Test-Deploy fehlgeschlagen (Code $rc). Bitte Bildschirmfoto an Claude schicken." -ForegroundColor Red; Read-Host 'Enter'; exit 1 }
Write-Host 'Test-Deploy erfolgreich.' -ForegroundColor Green

Step '5. Werte für GitHub (Repository > Settings > Secrets and variables > Actions > New repository secret)'
Set-Clipboard -Value (Get-Content $Key -Raw)
Write-Host 'In der Zwischenablage: DEPLOY_KEY. In GitHub: Name = DEPLOY_KEY, Wert mit Strg+V einfügen, speichern.' -ForegroundColor Yellow
Read-Host 'Danach Enter drücken'
Set-Clipboard -Value ((ssh-keyscan -t ed25519 $Ip 2>$null) -join "`n")
Write-Host 'In der Zwischenablage: KNOWN_HOSTS. In GitHub: Name = KNOWN_HOSTS, Wert mit Strg+V einfügen, speichern.' -ForegroundColor Yellow
Read-Host 'Danach Enter drücken'
Set-Clipboard -Value $Target
Write-Host 'In der Zwischenablage: DEPLOY_HOST. In GitHub: Name = DEPLOY_HOST, Wert mit Strg+V einfügen, speichern.' -ForegroundColor Yellow
Read-Host 'Danach Enter drücken'
Set-Clipboard -Value ' '
Write-Host "`nFertig. Ab jetzt aktualisiert jeder Push auf main den Testserver automatisch." -ForegroundColor Green
Read-Host 'Enter zum Beenden'
