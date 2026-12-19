// Monta o pacote da TV LG (webOS): build web + appinfo + ícones → .build/webos/app.nyx.tv_<versão>_all.ipk
//
//   bun scripts/webos.ts            → só empacota
//   bun scripts/webos.ts --install  → empacota e instala na TV já cadastrada com `ares-setup-device` (nome em LG_DEVICE, padrão "lg")
//   bun scripts/webos.ts --install --report  → + manda logs/erros para `bun run report` deste Mac
//   UPDATE_URL=http://<ip-do-mac>:8791/webos/ bun scripts/webos.ts --install  → testa a atualização sem cabo (tools/update-server.ts)
//
// Lista pré-cadastrada (como o --seed do tv.sh, mas por variável de ambiente: não precisa digitar na TV):
//   XC_HOST=http://... XC_USER=... XC_PASS=... bun scripts/webos.ts --install
//
// Precisa de rede na primeira vez (baixa o `@webos-tools/cli` pelo npx). Guia completo: docs/INSTALAR.md (seção TV LG)
import { $ } from 'bun';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanEnv } from './env';
import { assertNoSecrets } from './pages';
import { buildWebosWeb } from './webos-web';

async function detectMacIp(): Promise<string> {
  if (process.env.MAC_IP) return process.env.MAC_IP;
  const ip = (await $`ipconfig getifaddr en0 || ipconfig getifaddr en1`.nothrow().text()).trim();
  return ip || '127.0.0.1';
}

const root = join(import.meta.dir, '..');
const out = join(root, '.build/webos');
const web = join(out, 'web');
const pkg = join(out, 'pkg');

// o pacote é para passar adiante: nada da lista do .env.local vai dentro
const env = cleanEnv(root, /^\s*VITE_(SEED|REPORT)/m);
// XC_HOST/XC_USER/XC_PASS do ambiente (nunca do .env.local, que vai para o pacote da Samsung): pré-cadastra a lista
if (process.env.XC_HOST) Object.assign(env, { VITE_SEED_NAME: process.env.XC_NAME || 'Minha lista', VITE_SEED_HOST: process.env.XC_HOST, VITE_SEED_USER: process.env.XC_USER || '', VITE_SEED_PASS: process.env.XC_PASS || '', VITE_SEED_TMDB: process.env.TMDB_KEY || '' });
if (process.argv.includes('--report')) env.VITE_REPORT_URL = `http://${await detectMacIp()}:8787/report?f=nyx-webos`;

$.cwd(root);
rmSync(out, { recursive: true, force: true });
// atualização sem cabo ligada (canal webos/ do GitHub Pages). UPDATE_URL=http://<mac>:8791/webos/ testa; UPDATE_URL=off desliga
await buildWebosWeb(root, env);
// com lista pré-cadastrada (XC_HOST), o build é para instalar direto numa TV, como o --seed do tv.sh: não compara com o .env.local
if (!process.env.XC_HOST) for (const f of ['app.js', 'worker.js']) assertNoSecrets(readFileSync(join(web, f), 'utf8'));

mkdirSync(pkg, { recursive: true });
cpSync(web, pkg, { recursive: true });
rmSync(join(pkg, 'service'), { recursive: true, force: true }); // serviço do Smart Hub, só Samsung
cpSync(join(root, 'webos/shim/webos.js'), join(pkg, 'webos.js'));
const html = readFileSync(join(pkg, 'index.html'), 'utf8').replace(/<script src="\$WEBAPIS[^>]*><\/script>/, '<script src="./webos.js"></script>');
if (!html.includes('./webos.js')) throw new Error('index.html sem o script da Samsung para trocar pelo webos.js');
writeFileSync(join(pkg, 'index.html'), html);

await Promise.all([$`python3 -I scripts/make-icon.py ${join(pkg, 'icon.png')} 80`, $`python3 -I scripts/make-icon.py ${join(pkg, 'largeIcon.png')} 130`]);

const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
const info = JSON.parse(readFileSync(join(root, 'webos/appinfo.json'), 'utf8'));
info.version = version;
writeFileSync(join(pkg, 'appinfo.json'), JSON.stringify(info, null, 2));

const ares = (cmd: string) => ['--yes', '--package=@webos-tools/cli', '--', cmd];
await $`npx ${ares('ares-package')} ${pkg} -o ${out}`;
const ipk = join(out, `${info.id}_${version}_all.ipk`);
cpSync(ipk, join(out, 'nyx.ipk')); // nome fixo: é o arquivo do release (releases/latest/download/nyx.ipk) e do site
console.log(`ok  ${ipk}`);

if (process.argv.includes('--install')) {
  const device = process.env.LG_DEVICE || 'lg';
  await $`npx ${ares('ares-install')} --device ${device} ${ipk}`;
  await $`npx ${ares('ares-launch')} --device ${device} ${info.id}`;
}
