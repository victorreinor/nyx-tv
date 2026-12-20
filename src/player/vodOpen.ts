// Quando desistir de abrir um filme/episódio. Puro e testado (a regra ficava solta no vigia do Player).

/** Abertura sem sinal nenhum do AVPlay: passou disso, tenta de novo. */
export const VOD_STARTUP_MS = 25000;
/**
 * Enquanto o AVPlay ainda está preparando (`prepareAsync` sem resposta), não é falha: um 4K aberto no
 * meio do arquivo pode levar bem mais que 25 s. Derrubar isso para reabrir só recomeça a espera
 * (e o provedor pode seguir contando a conexão antiga, que são só 2 na conta).
 */
export const VOD_OPEN_MAX_MS = 90000;

export type OpenVerdict = 'wait' | 'retry' | 'error';

export function vodOpenVerdict(i: { elapsedMs: number; bufferMs: number; preparing: boolean; retries: number; maxRetries?: number }): OpenVerdict {
  const limit = (i.preparing ? VOD_OPEN_MAX_MS : VOD_STARTUP_MS) + i.bufferMs;
  if (i.elapsedMs <= limit) return 'wait';
  return i.retries < (i.maxRetries === undefined ? 1 : i.maxRetries) ? 'retry' : 'error';
}
