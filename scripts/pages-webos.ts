// Canal de atualização da LG (webOS): .build/pages/webos/. Roda depois do `bun run wgt` (que cria a pasta com o
// canal da Samsung), no GitHub Actions ou aqui para testar: bun scripts/pages-webos.ts
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { cleanEnv } from './env';
import { writeChannel } from './pages';
import { shellHash } from './shell';
import { buildWebosWeb } from './webos-web';

const root = join(import.meta.dir, '..');
const env = cleanEnv(root, /^\s*VITE_/m);
const web = await buildWebosWeb(root, env);
const dir = join(root, '.build/pages/webos');
rmSync(dir, { recursive: true, force: true });
const shell = shellHash('webos');
console.log(`ok  atualização da LG ${writeChannel(web, dir, shell)} (casca ${shell})`);
