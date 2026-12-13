// Ambiente limpo para builds que saem deste Mac (.wgt do release e .apk).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ENV_FILES = ['.env', '.env.local', '.env.production', '.env.production.local'];

/** Recusa o build se um .env tiver variável `forbidden` e devolve o ambiente sem nenhum VITE_. */
export function cleanEnv(root: string, forbidden: RegExp): Record<string, string> {
  const leaking = ENV_FILES.filter((f) => existsSync(join(root, f)) && forbidden.test(readFileSync(join(root, f), 'utf8')));
  if (leaking.length) {
    console.error(`ERRO: ${leaking.join(', ')} define variáveis VITE_ que iriam para dentro do app (${forbidden.source})`);
    process.exit(1);
  }
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith('VITE_')) env[k] = v;
  return env;
}
