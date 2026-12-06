import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version || '0.1.0';

const destDir =
  process.env.KYDIGIT_DOWNLOADS_DIR ||
  resolve(rootDir, '..', 'KyDigit', 'storage', 'app', 'downloads', 'kybook');

const skipBuild = process.argv.includes('--skip-build');

function run(cmd, args, cwd = rootDir) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

function findLatestBuildToolsDir() {
  const sdkRoot =
    process.env.ANDROID_HOME ||
    process.env.ANDROID_SDK_ROOT ||
    join(homedir(), 'Library', 'Android', 'sdk');
  const buildToolsRoot = join(sdkRoot, 'build-tools');
  if (!existsSync(buildToolsRoot)) {
    throw new Error(`Android build-tools not found at ${buildToolsRoot}`);
  }
  const versions = readdirSync(buildToolsRoot).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
  if (versions.length === 0) {
    throw new Error(`No build-tools versions found in ${buildToolsRoot}`);
  }
  return join(buildToolsRoot, versions[versions.length - 1]);
}

function findFirstMatch(dir, ext) {
  if (!existsSync(dir)) return null;
  const match = readdirSync(dir).find((f) => f.endsWith(ext));
  return match ? join(dir, match) : null;
}

function formatMb(filePath) {
  const bytes = statSync(filePath).size;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

mkdirSync(destDir, { recursive: true });

if (!skipBuild) {
  // 1. Web bundle + Capacitor Android sync
  run('npm', ['run', 'build']);
  run('npx', ['cap', 'sync', 'android']);

  // 2. Android release APK
  run('./gradlew', ['assembleRelease'], join(rootDir, 'android'));

  // 3. macOS release DMG
  run('npm', ['run', 'tauri', 'build', '--', '--bundles', 'dmg']);

  // 4. Windows release EXE (NSIS via cargo-xwin)
  run('npm', [
    'run',
    'tauri',
    'build',
    '--',
    '--runner',
    'cargo-xwin',
    '--target',
    'x86_64-pc-windows-msvc',
    '--bundles',
    'nsis',
  ]);
}

const deployed = [];

// Sign and deploy Android release APK
const unsignedApk = join(
  rootDir,
  'android/app/build/outputs/apk/release/app-release-unsigned.apk'
);
if (existsSync(unsignedApk)) {
  const buildTools = findLatestBuildToolsDir();
  const alignedApk = join(
    rootDir,
    'android/app/build/outputs/apk/release/app-release-aligned.apk'
  );
  const targetApk = join(destDir, `KyBook_${version}_android.apk`);
  const keystore =
    process.env.KYBOOK_KEYSTORE || join(homedir(), '.android', 'debug.keystore');
  const ksPass = process.env.KYBOOK_KEYSTORE_PASS || 'pass:android';
  const keyPass = process.env.KYBOOK_KEY_PASS || 'pass:android';

  run(join(buildTools, 'zipalign'), ['-f', '-p', '4', unsignedApk, alignedApk]);
  run(join(buildTools, 'apksigner'), [
    'sign',
    '--ks',
    keystore,
    '--ks-pass',
    ksPass,
    '--key-pass',
    keyPass,
    '--out',
    targetApk,
    alignedApk,
  ]);
  rmSync(alignedApk, { force: true });
  rmSync(`${targetApk}.idsig`, { force: true });
  run(join(buildTools, 'apksigner'), ['verify', targetApk]);
  deployed.push({ label: 'Android (.apk)', path: targetApk });
} else {
  console.warn(`Skipped Android APK (not found at ${unsignedApk})`);
}

// Deploy macOS DMG
const dmgPath = findFirstMatch(
  join(rootDir, 'src-tauri/target/release/bundle/dmg'),
  '.dmg'
);
if (dmgPath) {
  const targetDmg = join(destDir, `KyBook_${version}_aarch64.dmg`);
  copyFileSync(dmgPath, targetDmg);
  deployed.push({ label: 'macOS (.dmg)', path: targetDmg });
} else {
  console.warn('Skipped macOS DMG (not found)');
}

// Deploy Windows EXE
const exePath = findFirstMatch(
  join(rootDir, 'src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis'),
  '.exe'
);
if (exePath) {
  const targetExe = join(destDir, `KyBook_${version}_x64-setup.exe`);
  copyFileSync(exePath, targetExe);
  deployed.push({ label: 'Windows (.exe)', path: targetExe });
} else {
  console.warn('Skipped Windows EXE (not found)');
}

if (deployed.length === 0) {
  console.error('\nNo release artifacts were deployed.');
  process.exit(1);
}

console.log(`\nDeployed release builds to ${destDir}:`);
for (const item of deployed) {
  console.log(`  - ${item.label}: ${item.path} (${formatMb(item.path)})`);
}
