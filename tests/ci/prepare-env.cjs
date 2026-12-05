const fs = require('node:fs');
const crypto = require('node:crypto');
const project = process.env.COMPOSE_PROJECT_NAME;
if (!/^noir-ci-[a-z0-9-]+$/.test(project || '')) {
  throw new Error('COMPOSE_PROJECT_NAME debe ser exclusivo y comenzar por noir-ci-.');
}
const port = process.env.FRONTEND_PORT || '8080';
if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error('FRONTEND_PORT inválido.');
}
const secret = () => crypto.randomBytes(32).toString('hex');
const values = {
  DB_NAME: 'noir_qa', DB_USER: 'noir_qa',
  DB_PASSWORD: secret(), MYSQL_ROOT_PASSWORD: secret(),
  JWT_SECRET: crypto.randomBytes(32).toString('base64'),
  JWT_EXPIRATION_SECONDS: '3600', DEMO_DATA_ENABLED: 'true',
  ADMIN_ENABLED: 'true', ADMIN_NOMBRE: 'Administrador QA',
  ADMIN_CORREO: `admin-${crypto.randomUUID()}@example.test`, ADMIN_PASSWORD: secret(),
  FRONTEND_PORT: port, BACKEND_URL: 'http://backend:8080',
  CORS_ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
};
fs.mkdirSync('backend/target/qa', { recursive: true });
const sensitive = ['DB_PASSWORD', 'MYSQL_ROOT_PASSWORD', 'JWT_SECRET', 'ADMIN_PASSWORD'];
if (process.env.GITHUB_ACTIONS === 'true') {
  for (const key of sensitive) console.log(`::add-mask::${values[key]}`);
}
fs.writeFileSync('backend/target/qa/.env', Object.entries(values)
  .map(([key, value]) => `${key}=${value}`).join('\n') + '\n', { mode: 0o600 });
if (process.env.GITHUB_ENV) {
  const exports = {
    ADMIN_CORREO: values.ADMIN_CORREO, ADMIN_PASSWORD: values.ADMIN_PASSWORD,
    FRONTEND_URL: `http://127.0.0.1:${port}`, API_URL: `http://127.0.0.1:${port}/api`,
  };
  fs.appendFileSync(process.env.GITHUB_ENV, Object.entries(exports)
    .map(([key, value]) => `${key}=${value}`).join('\n') + '\n');
}
console.log('Entorno temporal de QA preparado; no utiliza el .env local.');
