const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
function check(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) check(file);
    else if (entry.name.endsWith('.js')) {
      const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
        input: fs.readFileSync(file), encoding: 'utf8',
      });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        console.error(`${file}\n${result.stderr}`);
        process.exit(1);
      }
      console.log(`Sintaxis correcta: ${file}`);
    }
  }
}
check('public/js');
