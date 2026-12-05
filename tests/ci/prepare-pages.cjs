const fs = require('node:fs');
const configured = process.env.PUBLIC_API_URL?.trim();
if (!configured) throw new Error('Configurar la variable de Actions PUBLIC_API_URL antes de desplegar Pages.');
const url = new URL(configured);
if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
    !url.pathname.endsWith('/api') ||
    /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(url.hostname) || url.hostname.endsWith('.localhost')) {
  throw new Error('PUBLIC_API_URL debe ser HTTPS, sin credenciales y terminar en /api; no usar localhost.');
}
if (process.env.GITHUB_REPOSITORY && process.env.GITHUB_REPOSITORY !== 'lgonzalo23/noir') {
  throw new Error('Verificar la ruta de Pages: el repositorio esperado es lgonzalo23/noir.');
}
const output = 'backend/target/pages';
fs.mkdirSync(output, { recursive: true });
fs.cpSync('public', output, { recursive: true });
const file = `${output}/js/config.js`;
const original = fs.readFileSync(file, 'utf8');
const marker = 'const BACKEND_URL = "";';
if (original.split(marker).length !== 2) throw new Error('No se encontró el marcador único de configuración.');
fs.writeFileSync(file, original.replace(marker, `const BACKEND_URL = ${JSON.stringify(configured)};`));
console.log('Artefacto de Pages preparado para /noir/, con API HTTPS explícita.');
