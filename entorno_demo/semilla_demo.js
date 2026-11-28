const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BCRYPT_ROUNDS = 10;
const OUT_FILE = path.join(__dirname, 'local', 'credenciales_demo.txt');

function genPassword() {
  return crypto.randomBytes(9).toString('base64')
    .replace(/[+=\/]/g, '')
    .substring(0, 12);
}

function appendCreds(lines) {
  fs.appendFileSync(OUT_FILE, lines.join('\n') + '\n');
}

const admins = [
  { etiqueta: 'admin_catalog', email: 'admin_catalog@example.com', fullName: 'Admin Catalogo Demo', roles: ['catalog_admin'] },
  { etiqueta: 'admin_reportes', email: 'admin_reportes@example.com', fullName: 'Admin Reportes Demo', roles: ['report_viewer'] },
  { etiqueta: 'admin_super', email: 'admin_super@example.com', fullName: 'Admin Super Demo', roles: ['catalog_admin', 'report_viewer'] }
];

module.exports = { admins, BCRYPT_ROUNDS, genPassword, appendCreds, OUT_FILE };