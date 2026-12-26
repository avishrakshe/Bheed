#!/usr/bin/env node
/**
 * Android app build (Capacitor).
 *
 *   node scripts/mobile.mjs build   static export (BHEED_TARGET=mobile) + cap sync android
 *   node scripts/mobile.mjs apk     build, then debug + release APKs into <repo>/release/
 *   node scripts/mobile.mjs run     apk, then install the debug APK on every adb device
 *
 * Env: BHEED_API_URL (default: production API), BHEED_SITE_URL, JAVA_HOME (JDK 21),
 * ANDROID_HOME. Defaults point at the toolchain under D:\android-tools when present.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = resolve(WEB, '../..');
const ANDROID = join(WEB, 'android');
const RELEASE = join(REPO, 'release');
const SITE_URL = (process.env.BHEED_SITE_URL ?? 'https://bheed-seven.vercel.app').replace(
  /\/+$/,
  '',
);
const API_URL = (process.env.BHEED_API_URL ?? `${SITE_URL}/api`).replace(/\/+$/, '');
const win = process.platform === 'win32';

function defaultDir(name, candidate) {
  if (!process.env[name] && existsSync(candidate)) process.env[name] = candidate;
}
defaultDir('JAVA_HOME', 'D:\\android-tools\\jdk21');
defaultDir('ANDROID_HOME', 'D:\\android-tools\\sdk');
defaultDir('GRADLE_USER_HOME', 'D:\\gradle-home');
if (process.env.ANDROID_HOME) process.env.ANDROID_SDK_ROOT = process.env.ANDROID_HOME;

function run(cmd, args, opts = {}) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, { stdio: 'inherit', shell: win, cwd: WEB, ...opts });
  if (result.status !== 0) throw new Error(`${cmd} exited with ${result.status}`);
}

const adb = () =>
  process.env.ANDROID_HOME
    ? join(process.env.ANDROID_HOME, 'platform-tools', win ? 'adb.exe' : 'adb')
    : 'adb';

/** Static export for the WebView. The API route handler cannot be exported, so it steps aside. */
function build() {
  const api = join(WEB, 'src', 'app', 'api');
  const aside = join(WEB, '.api-aside');
  if (existsSync(aside)) throw new Error(`${aside} exists: restore it to src/app/api first.`);
  renameSync(api, aside);
  try {
    run('node', ['scripts/copy-map-worker.mjs']);
    run('pnpm', ['exec', 'next', 'build'], {
      env: {
        ...process.env,
        BHEED_TARGET: 'mobile',
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_PUBLIC_SITE_URL: SITE_URL,
        // Compared with the newest release, to offer an update.
        NEXT_PUBLIC_APP_VERSION: version(),
      },
    });
  } finally {
    renameSync(aside, api);
  }
  if (!existsSync(ANDROID)) run('pnpm', ['exec', 'cap', 'add', 'android']);
  run('pnpm', ['exec', 'cap', 'sync', 'android']);
  console.log(`\nWeb assets synced. The app calls ${API_URL}`);
}

/** The version in build.gradle; none before the Android project exists. */
function version() {
  if (!existsSync(join(ANDROID, 'app', 'build.gradle'))) return '0.0.0';
  const gradle = readFileSync(join(ANDROID, 'app', 'build.gradle'), 'utf8');
  return /versionName\s+"([^"]+)"/.exec(gradle)?.[1] ?? '0.0.0';
}

function apk() {
  build();
  const gradlew = join(ANDROID, win ? 'gradlew.bat' : 'gradlew');
  const signed = existsSync(join(ANDROID, 'keystore.properties'));
  run(gradlew, ['assembleDebug', ...(signed ? ['assembleRelease'] : []), '--no-daemon'], {
    cwd: ANDROID,
  });
  mkdirSync(RELEASE, { recursive: true });
  const v = version();
  const outputs = join(ANDROID, 'app', 'build', 'outputs', 'apk');
  const copies = [[join(outputs, 'debug', 'app-debug.apk'), `bheed-${v}-debug.apk`]];
  if (signed) copies.push([join(outputs, 'release', 'app-release.apk'), `bheed-${v}.apk`]);
  else console.warn('\nNo android/keystore.properties: skipped the signed release APK.');
  for (const [from, name] of copies) {
    copyFileSync(from, join(RELEASE, name));
    console.log(`APK: ${join(RELEASE, name)}`);
  }
}

function install() {
  apk();
  const devices = spawnSync(adb(), ['devices'], { encoding: 'utf8' })
    .stdout.split('\n')
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter(([, state]) => state === 'device')
    .map(([serial]) => serial);
  if (devices.length === 0) {
    console.warn('\nNo adb device connected. Pair one first (see docs/ANDROID.md).');
    return;
  }
  const debugApk = join(RELEASE, `bheed-${version()}-debug.apk`);
  for (const serial of devices) {
    run(adb(), ['-s', serial, 'install', '-r', debugApk], { shell: false });
    // Debug builds install as com.bheed.app.debug, next to the release app.
    run(
      adb(),
      [
        '-s',
        serial,
        'shell',
        'am',
        'start',
        '-n',
        'com.bheed.app.debug/com.bheed.app.MainActivity',
      ],
      { shell: false },
    );
  }
}

const command = process.argv[2] ?? 'build';
const commands = { build, apk, run: install };
if (!(command in commands)) {
  console.error(`Unknown command "${command}". Use build, apk or run.`);
  process.exit(1);
}
try {
  commands[command]();
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
