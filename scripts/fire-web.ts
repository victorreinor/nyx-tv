// Build web do Fire TV em .build/apk/web (nunca em dist/, que vai para as TVs Samsung).
// Usado pelo APK (scripts/apk.ts) e pelo canal de atualização (scripts/pages-fire.ts).
import { $ } from 'bun';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertNoSecrets } from './pages';

export async function buildFireWeb(root: string, base: Record<string, string>): Promise<string> {
  const web = join(root, '.build/apk/web');
  // vazio = o canal publicado (src/app/update.ts). UPDATE_URL testa com tools/update-server.ts
  const env = { ...base, VITE_PLATFORM: 'fire', NYX_OUT: web, VITE_UPDATE_URL: process.env.UPDATE_URL || '' };
  await $`bun run build`.cwd(root).env(env);
  await $`bun scripts/check-compat.ts`.cwd(root).env(env);
  for (const f of ['app.js', 'worker.js']) assertNoSecrets(readFileSync(join(web, f), 'utf8'));
  return web;
}
