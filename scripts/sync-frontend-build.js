const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const frontendDistDir = path.join(rootDir, 'frontend', 'dist');

if (!fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  console.error(`frontend/dist not found at ${frontendDistDir}. Run frontend build first.`);
  process.exit(1);
}

const targets = [
  { dir: path.join(rootDir, 'backend', 'public'), includeModels: true },
  { dir: path.join(rootDir, 'public'), includeModels: false },
];

for (const { dir, includeModels } of targets) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(frontendDistDir, dir, {
    recursive: true,
    filter: (src) => {
      if (!includeModels) {
        const rel = path.relative(frontendDistDir, src);
        if (rel === 'models' || rel.startsWith(`models${path.sep}`)) {
          return false;
        }
      }
      return true;
    },
  });
  console.log(`Synced frontend/dist -> ${path.relative(rootDir, dir)}`);
}
