param()

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$demoDir  = Join-Path $repoRoot 'entorno_demo'
$backendNodeModules = Join-Path $repoRoot 'backend\node_modules'

$mongoUri = 'mongodb://cineconecta_app:app_mongo_pass_2026@localhost:27018'
$mongoDb  = 'cineconecta'
$outFile  = Join-Path $demoDir 'local\credenciales_demo.txt'

function Log($msg) { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $msg" }

Log "=== Semilla Demo MongoDB ==="

$bcryptPath = Join-Path $backendNodeModules 'bcryptjs'
if (-not (Test-Path $bcryptPath)) {
    throw "bcryptjs no encontrado en $backendNodeModules. Ejecuta 'pnpm install' en backend/ primero."
}

$nodeScript = @"
const bcrypt = require('bcryptjs');
const { MongoClient } = require('mongodb');
const fs = require('fs');
const path = require('path');

const BCRYPT_ROUNDS = 10;
const MONGO_URI = '$mongoUri';
const MONGO_DB = '$mongoDb';
const OUT_FILE = '$outFile'.replace(/\\\\/g, '/');

const admins = [
  { etiqueta: 'admin_catalog', email: 'admin_catalog@example.com', fullName: 'Admin Catalogo Demo', roles: ['catalog_admin'] },
  { etiqueta: 'admin_reportes', email: 'admin_reportes@example.com', fullName: 'Admin Reportes Demo', roles: ['report_viewer'] },
  { etiqueta: 'admin_super', email: 'admin_super@example.com', fullName: 'Admin Super Demo', roles: ['catalog_admin', 'report_viewer'] }
];

function genPassword() {
  const crypto = require('crypto');
  return crypto.randomBytes(9).toString('base64')
    .replace(/[+=\/]/g, '')
    .substring(0, 12);
}

async function main() {
  fs.writeFileSync(OUT_FILE, '=== CREDENCIALES DEMO MongoDB (generadas ' + new Date().toISOString() + ') ===\n\n');

  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db(MONGO_DB);
  const coll = db.collection('admin_users');

  await coll.deleteMany({ email: { $in: admins.map(a => a.email) } });
  console.log('Admins demo previos eliminados.');

  for (const admin of admins) {
    const plainPwd = genPassword();
    const hash = await bcrypt.hash(plainPwd, BCRYPT_ROUNDS);

    const doc = {
      email: admin.email,
      fullName: admin.fullName,
      passwordHash: hash,
      roles: admin.roles,
      isActive: true,
      createdAt: new Date(),
      lastLoginAt: null
    };

    await coll.insertOne(doc);
    console.log('Insertado: ' + admin.email + ' (' + admin.roles.join(', ') + ')');

    fs.appendFileSync(OUT_FILE, admin.email + '  |  ' + plainPwd + '\n');
  }

  fs.appendFileSync(OUT_FILE, '\nNOTA: Estas contrasenas son aleatorias y solo existen en este archivo.\n');
  fs.appendFileSync(OUT_FILE, 'NO committear entorno_demo/local/credenciales_demo.txt\n');

  await client.close();
  console.log('Credenciales guardadas en ' + OUT_FILE);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
"@

$tempNodeScript = Join-Path $env:TEMP 'semilla_demo_mongo_$(Get-Random).js'
$nodeScript | Set-Content -Path $tempNodeScript -Encoding UTF8

Log "Ejecutando script Node.js para generar hashes e insertar en MongoDB..."
& node $tempNodeScript

Remove-Item -Force $tempNodeScript -ErrorAction SilentlyContinue

Log ""
Log "=== Semilla Demo MongoDB COMPLETADA ==="
Log "Credenciales agregadas a: $outFile"