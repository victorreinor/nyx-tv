// Build web da LG (webOS) em .build/webos/web (nunca em dist/, que vai para as TVs Samsung).
// Usado pelo pacote (scripts/webos.ts) e pelo canal de atualização (scripts/pages-webos.ts).
import { $ } from 'bun';
import { join } from 'node:path';

export async function buildWebosWeb(root: string, base: Record<string, string>): Promise<string> {
  const web = join(root, '.build/webos/web');
  // vazio = o canal publicado (src/app/update.ts). UPDATE_URL testa com tools/update-server.ts; 'off' desliga
  const env = { ...base, VITE_PLATFORM: 'webos', NYX_OUT: web, VITE_UPDATE_URL: process.env.UPDATE_URL || '' };
  await $`bun run build`.cwd(root).env(env);
  await $`bun scripts/check-compat.ts`.cwd(root).env(env);
  return web;
}
