import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version || '0.1.0';

const outDir = join(rootDir, 'release-gumroad');
const stagingDir = join(outDir, 'files');
const zipName = `KyBook-v${version}-gumroad.zip`;
const zipPath = join(outDir, zipName);

const sources = [
  { label: 'macOS (.dmg)', dir: join(rootDir, 'src-tauri/target/release/bundle/dmg'), ext: '.dmg' },
  { label: 'Windows (.exe)', dir: join(rootDir, 'src-tauri/target/release/bundle/nsis'), ext: '.exe' },
  { label: 'Linux (.deb)', dir: join(rootDir, 'src-tauri/target/release/bundle/deb'), ext: '.deb' },
  { label: 'Linux (.AppImage)', dir: join(rootDir, 'src-tauri/target/release/bundle/appimage'), ext: '.AppImage' },
  { label: 'Android (.apk)', dir: join(rootDir, 'android/app/build/outputs/apk/release'), ext: '.apk' },
];

rmSync(stagingDir, { recursive: true, force: true });
mkdirSync(stagingDir, { recursive: true });

const found = [];
const missing = [];

for (const src of sources) {
  if (!existsSync(src.dir)) {
    missing.push(src.label);
    continue;
  }
  const matches = readdirSync(src.dir).filter((f) => f.endsWith(src.ext));
  if (matches.length === 0) {
    missing.push(src.label);
    continue;
  }
  for (const file of matches) {
    const fullSrc = join(src.dir, file);
    const dest = join(stagingDir, basename(file));
    copyFileSync(fullSrc, dest);
    found.push({ label: src.label, file: basename(file) });
  }
}

if (found.length === 0) {
  console.error('No built installers found. Build at least one platform first (e.g. npm run tauri:build).');
  process.exit(1);
}

rmSync(zipPath, { force: true });

if (process.platform === 'win32') {
  execFileSync('powershell', [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path '${stagingDir}\\*' -DestinationPath '${zipPath}'`,
  ], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-j', '-r', zipPath, stagingDir], { stdio: 'inherit' });
}

console.log('\nPackaged Gumroad bundle:', zipPath);
console.log('Included:');
for (const item of found) {
  console.log(`  - ${item.label}: ${item.file}`);
}
if (missing.length > 0) {
  console.log('Not found (build on target OS or CI to include):');
  for (const label of missing) {
    console.log(`  - ${label}`);
  }
}
