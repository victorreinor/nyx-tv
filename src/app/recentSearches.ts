// Buscas recentes: poucas, sem pedaços repetidos e com validade. Puro e testado.

export interface RecentSearch {
  q: string;
  /** Último uso (ms). */
  at: number;
}

export const RECENT_MAX = 8;
/** Depois disso sem usar, a busca some da lista. */
export const RECENT_TTL = 7 * 24 * 60 * 60 * 1000;

/** Tira as vencidas. Aceita o formato antigo (só o texto), que passa a contar a partir de agora. */
export function freshRecents(list: (RecentSearch | string)[], now: number): RecentSearch[] {
  return list
    .map((r) => (typeof r === 'string' ? { q: r, at: now } : r))
    .filter((r) => now - r.at < RECENT_TTL)
    .slice(0, RECENT_MAX);
}

/** Põe a busca na frente. "drag" sai quando entra "dragon": é o mesmo pedido, digitado pela metade. */
export function addRecent(list: RecentSearch[], q: string, now: number): RecentSearch[] {
  const value = q.trim();
  if (!value) return list;
  const lower = value.toLowerCase();
  const others = freshRecents(list, now).filter((r) => lower.indexOf(r.q.toLowerCase()) !== 0);
  return [{ q: value, at: now }].concat(others).slice(0, RECENT_MAX);
}
