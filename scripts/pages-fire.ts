// Canal de atualização do Fire TV: .build/pages/fire/. Roda depois do `bun run wgt` (que cria a pasta com o
// canal da Samsung), no GitHub Actions ou aqui para testar: bun scripts/pages-fire.ts
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { cleanEnv } from './env';
import { buildFireWeb } from './fire-web';
import { writeChannel } from './pages';
import { shellHash } from './shell';

const root = join(import.meta.dir, '..');
const env = cleanEnv(root, /^\s*VITE_/m);
const web = await buildFireWeb(root, env);
const dir = join(root, '.build/pages/fire');
rmSync(dir, { recursive: true, force: true });
const shell = shellHash('fire');
console.log(`ok  atualização do Fire TV ${writeChannel(web, dir, shell)} (casca ${shell})`);
