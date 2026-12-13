// Monta o .wgt que vai para o release do GitHub. É de lá que os instaladores de
// celular/PC (Apps2Samsung, TV Installer…) baixam o Nyx.
//
//   bun run wgt   → .build/release/nyx.wgt  +  .build/pages (atualização sem cabo, ver scripts/pages.ts)
//
// Sai SEM assinatura, de propósito: o instalador assina de novo com o certificado da
// TV de quem instala. O .wgt do ./scripts/tv.sh leva o seu certificado e só serve na sua TV.
import { $ } from 'bun';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanEnv } from './env';
import { assertSamsung, buildPages } from './pages';

const root = join(import.meta.dir, '..');
const out = join(root, '.build', 'release');
const stage = join(out, 'pkg');
const wgt = join(out, 'nyx.wgt');

// O arquivo é público: nada da lista do .env.local (--seed) nem do endereço do --report.
const env = cleanEnv(root, /^\s*VITE_/m);

$.cwd(root);
await $`bun run build`.env(env);
await $`bun scripts/check-compat.ts`;
assertSamsung(readFileSync(join(root, 'dist/app.js'), 'utf8'));

// versão do pacote da TV = versão do package.json (igual ao tv.sh)
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
rmSync(out, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(join(root, 'dist'), stage, { recursive: true });
const xml = readFileSync(join(root, 'tizen/config.xml'), 'utf8').replace(/ version="[0-9.]+" viewmodes/, ` version="${version}" viewmodes`);
writeFileSync(join(stage, 'config.xml'), xml);
await $`python3 -I scripts/make-icon.py ${join(stage, 'icon.png')} 512`;
await $`zip -qrX ${wgt} . -x '.*' '*/.*'`.cwd(stage);

const bytes = readFileSync(wgt);
const sha = new Bun.CryptoHasher('sha256').update(bytes).digest('hex');
console.log(`ok  nyx.wgt ${version} (${(bytes.length / 1024).toFixed(0)} KB, sem assinatura)\n    sha256 ${sha}\n    ${wgt}`);

// mesmos arquivos, para a atualização sem cabo (GitHub Pages)
const pages = buildPages();
console.log(`ok  atualização ${pages.version} (casca ${pages.shell})\n    ${pages.out}`);
