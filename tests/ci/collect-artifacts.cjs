const fs = require('node:fs');
const path = require('node:path');
const target = 'backend/target';
const output = `${target}/qa-artifacts`;
fs.mkdirSync(output, { recursive: true });
const envPath = `${target}/qa/.env`;
const secrets = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  .filter(line => /^(DB_PASSWORD|MYSQL_ROOT_PASSWORD|JWT_SECRET|ADMIN_PASSWORD)=/.test(line))
  .map(line => line.slice(line.indexOf('=') + 1)).filter(Boolean) : [];
function copyText(file) {
  let content = fs.readFileSync(file, 'utf8');
  for (const secret of secrets) content = content.split(secret).join('[REDACTADO]');
  content = content.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTADO]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT REDACTADO]');
  fs.writeFileSync(path.join(output, path.basename(file)), content);
}
for (const dir of [`${target}/qa`, `${target}/surefire-reports`]) {
  if (fs.existsSync(dir)) for (const file of fs.readdirSync(dir)) {
    if (/\.(log|txt)$/.test(file)) copyText(path.join(dir, file));
  }
}
if (fs.existsSync(target)) for (const file of fs.readdirSync(target)) {
  if (/^(frontend|admin)-.*\.png$/.test(file)) fs.copyFileSync(`${target}/${file}`, `${output}/${file}`);
}
console.log('Artefactos seleccionados y logs saneados; excluidos .env, fixtures y trazas HTTP.');
