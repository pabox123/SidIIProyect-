param()

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$sqlDir   = Join-Path $repoRoot 'sql'
$mongoDir = Join-Path $repoRoot 'mongodb'

$pgName   = 'cine-demo-pg'
$mongoName = 'cine-demo-mongo'
$pgPort   = 5434
$mongoPort = 27018
$pgUser   = 'cineconecta_user'   # usuario con el que se conecta la app (privilegios mínimos)
$pgSuper  = 'postgres'           # superusuario del contenedor, solo para cargar el DDL

# Sin contraseñas en el repositorio: se toman de variables de entorno o se generan al vuelo.
function New-DemoPassword { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 20 | ForEach-Object { [char]$_ }) }
$pgSuperPass  = if ($env:PLANB_PG_SUPER_PASSWORD) { $env:PLANB_PG_SUPER_PASSWORD } else { New-DemoPassword }
$pgPass       = if ($env:PLANB_PG_PASSWORD) { $env:PLANB_PG_PASSWORD } else { New-DemoPassword }
$appMongoPass = if ($env:PLANB_MONGO_PASSWORD) { $env:PLANB_MONGO_PASSWORD } else { New-DemoPassword }
$pgDb     = 'cineconecta'
$mongoDb  = 'cineconecta'

function Log($msg) { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $msg" }

Log "=== Plan B: Levantando entorno local ==="

Log "Limpiando contenedores previos ($pgName, $mongoName)..."
docker rm -f $pgName 2>$null | Out-Null
docker rm -f $mongoName 2>$null | Out-Null

Log "Creando contenedor PostgreSQL 16 ($pgName en puerto $pgPort)..."
docker run -d `
  --name $pgName `
  -e POSTGRES_USER=$pgSuper `
  -e POSTGRES_PASSWORD=$pgSuperPass `
  -e POSTGRES_DB=$pgDb `
  -p "${pgPort}:5432" `
  postgres:16

Log "Esperando a que PostgreSQL esté listo..."
$maxWait = 60
$elapsed = 0
while ($elapsed -lt $maxWait) {
    if (docker exec $pgName pg_isready -U $pgSuper -d $pgDb 2>$null) { break }
    Start-Sleep -Seconds 2
    $elapsed += 2
}
if ($elapsed -ge $maxWait) { throw "PostgreSQL no respondió a tiempo" }
Log "PostgreSQL listo."

Log "Creando contenedor MongoDB 7 ($mongoName en puerto $mongoPort)..."
docker run -d `
  --name $mongoName `
  -p "${mongoPort}:27017" `
  mongo:7

Log "Esperando a que MongoDB esté listo..."
$elapsed = 0
while ($elapsed -lt $maxWait) {
    if (docker exec $mongoName mongosh --quiet --eval "db.adminCommand('ping')" 2>$null) { break }
    Start-Sleep -Seconds 2
    $elapsed += 2
}
if ($elapsed -ge $maxWait) { throw "MongoDB no respondió a tiempo" }
Log "MongoDB listo."

Log "Cargando DDL PostgreSQL (01_postgresql_ddl.sql)..."
$ddlPath = Join-Path $sqlDir '01_postgresql_ddl.sql'
docker cp $ddlPath "${pgName}:/tmp/01_postgresql_ddl.sql"
# El DDL crea los roles cineconecta_owner/app/user; cineconecta_user queda con la contraseña $pgPass
docker exec -i $pgName psql -v ON_ERROR_STOP=1 -v app_password="$pgPass" -U $pgSuper -d $pgDb -f /tmp/01_postgresql_ddl.sql

Log "Cargando datos sintéticos PostgreSQL (04_datos_sinteticos.sql)..."
$dataPath = Join-Path $sqlDir '04_datos_sinteticos.sql'
docker cp $dataPath "${pgName}:/tmp/04_datos_sinteticos.sql"
docker exec -i $pgName psql -v ON_ERROR_STOP=1 -U $pgSuper -d $pgDb -f /tmp/04_datos_sinteticos.sql

Log "Creando colecciones e índices MongoDB (04_create_collections_and_indexes.js)..."
$mongoCreatePath = Join-Path $mongoDir '04_create_collections_and_indexes.js'
docker cp $mongoCreatePath "${mongoName}:/tmp/04_create_collections_and_indexes.js"
docker exec -i $mongoName mongosh "mongodb://localhost:27017/$mongoDb" /tmp/04_create_collections_and_indexes.js

Log "Cargando datos sintéticos MongoDB (05_datos_sinteticos.js)..."
$mongoDataPath = Join-Path $mongoDir '05_datos_sinteticos.js'
docker cp $mongoDataPath "${mongoName}:/tmp/05_datos_sinteticos.js"
docker exec -i $mongoName mongosh "mongodb://localhost:27017/$mongoDb" /tmp/05_datos_sinteticos.js

Log "Creando usuario de aplicación MongoDB (06_usuario_aplicacion.js)..."
$mongoUserPath = Join-Path $mongoDir '06_usuario_aplicacion.js'
docker cp $mongoUserPath "${mongoName}:/tmp/06_usuario_aplicacion.js"
# El contenedor de plan B corre sin autenticación activada, así que el script se ejecuta sin credenciales
docker exec -e APP_MONGO_PASSWORD="$appMongoPass" -i $mongoName mongosh "mongodb://localhost:27017/$mongoDb" /tmp/06_usuario_aplicacion.js

Log ""
Log "=== Plan B LEVANTADO ==="
Log "PostgreSQL: localhost:$pgPort  (user=$pgUser, pass=$pgPass, db=$pgDb, SSL=false)"
Log "MongoDB:    localhost:$mongoPort (db=$mongoDb, user=cineconecta_app, pass=$appMongoPass)"
Log ""
Log "Para usar en la app, copia entorno_demo/.env.planb.example a backend/.env y ajusta:"
Log "  POSTGRES_HOST=localhost"
Log "  POSTGRES_PORT=$pgPort"
Log "  POSTGRES_USER=$pgUser"
Log "  POSTGRES_PASSWORD=$pgPass"
Log "  POSTGRES_DB=$pgDb"
Log "  POSTGRES_SSL=false"
Log "  MONGODB_URI=mongodb://cineconecta_app:$appMongoPass@localhost:$mongoPort/$($mongoDb)?authSource=$($mongoDb)"
Log "  MONGODB_DB_NAME=$mongoDb"
Log ""
Log "Para apagar: .\entorno_demo\plan_b_apagar.ps1"