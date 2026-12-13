// Monta o APK do Fire TV: build web + casca Android (android/).
//
//   bun scripts/apk.ts            → .build/apk/nyx.apk (produção, assinado com a chave de debug deste Mac)
//   bun scripts/apk.ts --report   → o app manda logs para o `bun run report` deste Mac
//
// Precisa do SDK do Android e do Java 17. Gradle: o wrapper em android/gradlew.
import { $ } from 'bun';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cleanEnv } from './env';
import { assertNoSecrets } from './pages';

const root = join(import.meta.dir, '..');
const android = join(root, 'android');
const main = join(android, 'app/src/main');
const www = join(main, 'assets/www');
// ícone quadrado e banner 16:9. No Fire TV, app instalado por fora aparece só com o ícone, sobre cinza
const art = join(main, 'res/drawable-xhdpi');
const web = join(root, '.build/apk/web');

// o APK é para passar adiante: nada da lista do .env.local vai dentro
const env = cleanEnv(root, /^\s*VITE_(SEED|REPORT)/m);
env.VITE_PLATFORM = 'fire';
env.NYX_OUT = web; // nunca em dist/, que vai para as TVs Samsung
// a atualização sem cabo publicada é a da Samsung; no APK fica desligada
env.VITE_UPDATE_URL = 'off';
if (process.argv.includes('--report')) {
  // mesma escolha do tv.sh
  const ip = process.env.MAC_IP || (await $`ipconfig getifaddr en0 || ipconfig getifaddr en1`.nothrow().text()).trim() || '127.0.0.1';
  env.VITE_REPORT_URL = `http://${ip}:8787/report?f=nyx`;
}

$.cwd(root);
await $`bun run build`.env(env);
await $`bun scripts/check-compat.ts`.env(env);
for (const f of ['app.js', 'worker.js']) assertNoSecrets(readFileSync(join(web, f), 'utf8'));

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(web, www, { recursive: true });
rmSync(join(www, 'service'), { recursive: true, force: true }); // serviço do Smart Hub, só Samsung
cpSync(join(android, 'shim/android.js'), join(www, 'android.js'));
const html = readFileSync(join(www, 'index.html'), 'utf8').replace(/<script src="\$WEBAPIS[^>]*><\/script>/, '<script src="./android.js"></script>');
if (!html.includes('./android.js')) throw new Error('index.html sem o script da Samsung para trocar pelo android.js');
writeFileSync(join(www, 'index.html'), html);

mkdirSync(art, { recursive: true });
await Promise.all([
  $`python3 -I scripts/make-icon.py ${join(art, 'icon.png')} 512`,
  $`python3 -I scripts/make-icon.py ${join(art, 'banner.png')} 640 360`,
]);

const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
env.ANDROID_HOME ||= join(homedir(), 'Library/Android/sdk');
if (existsSync('/opt/homebrew/opt/openjdk@17')) env.JAVA_HOME = '/opt/homebrew/opt/openjdk@17';
await $`./gradlew -q assembleRelease -PnyxVersion=${version}`.cwd(android).env(env);

const out = join(root, '.build/apk');
mkdirSync(out, { recursive: true });
cpSync(join(android, 'app/build/outputs/apk/release/app-release.apk'), join(out, 'nyx.apk'));
console.log(`ok  nyx.apk ${version}\n    ${join(out, 'nyx.apk')}`);
