param()

$ErrorActionPreference = 'Continue'

$pgName   = 'cine-demo-pg'
$mongoName = 'cine-demo-mongo'

function Log($msg) { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $msg" }

Log "=== Plan B: Apagando entorno local ==="

Log "Deteniendo y borrando contenedor $pgName..."
docker rm -f $pgName 2>$null
if ($LASTEXITCODE -eq 0) { Log "$pgName borrado." } else { Log "$pgName no existía o ya estaba borrado." }

Log "Deteniendo y borrando contenedor $mongoName..."
docker rm -f $mongoName 2>$null
if ($LASTEXITCODE -eq 0) { Log "$mongoName borrado." } else { Log "$mongoName no existía o ya estaba borrado." }

Log ""
Log "=== Plan B APAGADO ==="
Log "Contenedores y sus datos eliminados."