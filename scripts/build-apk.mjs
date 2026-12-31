#!/usr/bin/env node
/**
 * Сборка Android APK через Capacitor.
 *
 * Требования на машине сборки (или в CI):
 *   - Node.js >= 18
 *   - JDK 17
 *   - Android SDK (cmdline-tools + platform android-34 + build-tools)
 *
 * Что делает скрипт:
 *   1. Создаёт чистую папку dist-web (совпадает с webDir в capacitor.config.json) только с файлами игры.
 *   2. Создаёт (cap add) или синхронизирует (cap sync) нативный Android-проект.
 *   3. Копирует сгенерированные иконки «Дурака» в res/mipmap-* нативного проекта.
 *   4. Запускает Gradle assembleDebug (или assembleRelease при флаге --release).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const release = process.argv.includes('--release');

function run(cmd, opts = {}) {
  console.log('$', cmd);
  execSync(cmd, { stdio: 'inherit', cwd: root, ...opts });
}

const dist = path.join(root, 'dist-web');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

// Список файлов/папок, входящих в игру
const include = [
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'sw.js',
  'src',
  'assets',
  'vendor',
];

for (const item of include) {
  const src = path.join(root, item);
  if (!fs.existsSync(src)) {
    console.warn(`Пропущено (не найдено): ${item}`);
    continue;
  }
  fs.cpSync(src, path.join(dist, item), { recursive: true });
}

// Проверяем, что capacitor.config.json указывает на ту же папку (не перезаписываем отслеживаемый файл)
const capConfigPath = path.join(root, 'capacitor.config.json');
const capConfig = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
if (capConfig.webDir !== 'dist-web') {
  throw new Error(`capacitor.config.json должен содержать "webDir": "dist-web" (сейчас: "${capConfig.webDir}")`);
}

if (!fs.existsSync(path.join(root, 'node_modules'))) {
  run('npm install --no-audit --no-fund');
}

const androidDir = path.join(root, 'android');
// Не позволяем GitHub Actions (или глобальному CAPACITOR_ANDROID_DIR) уводить проект в другое место
if (!fs.existsSync(androidDir)) {
  run('npx cap add android');
} else {
  run('npx cap sync android');
}

// Явно прописываем путь к Android SDK для Gradle (надёжно и локально, и в CI)
const sdkDir = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (sdkDir) {
  const escapedSdk = sdkDir.replace(/\\/g, '/').replace(/:/g, '\\:');
  fs.writeFileSync(path.join(androidDir, 'local.properties'), `sdk.dir=${escapedSdk}\n`, 'utf8');
}

// Подменяем дефолтные иконки Capacitor на иконки игры (если сгенерированы)
const resSrc = path.join(root, 'scripts', 'android-res');
if (fs.existsSync(resSrc)) {
  fs.cpSync(resSrc, path.join(androidDir, 'app', 'src', 'main', 'res'), { recursive: true });
  console.log('Иконки Android обновлены из scripts/android-res.');
}

const gradlew = path.join(root, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
if (process.platform !== 'win32') {
  try { fs.chmodSync(gradlew, 0o755); } catch { /* ignore */ }
}
const task = release ? 'assembleRelease' : 'assembleDebug';
run(`"${gradlew}" --no-daemon ${task}`, { cwd: path.join(root, 'android') });

const apkPath = path.join(
  root,
  'android',
  'app',
  'build',
  'outputs',
  'apk',
  release ? 'release' : 'debug',
  release ? 'app-release-unsigned.apk' : 'app-debug.apk'
);

if (fs.existsSync(apkPath)) {
  const outDir = path.join(root, 'dist-apk');
  fs.mkdirSync(outDir, { recursive: true });
  const outApk = path.join(outDir, release ? 'durak-release.apk' : 'durak-debug.apk');
  fs.copyFileSync(apkPath, outApk);
  console.log(`\nГотово! APK: ${outApk}`);
} else {
  console.warn('Сборка завершена, но APK не найден по ожидаемому пути:', apkPath);
}
