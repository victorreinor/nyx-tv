// Próximo episódio automático: aprende, por série, quanto tempo antes do fim a pessoa costuma
// apertar "Próximo episódio" (abertura de créditos) e passa sozinha nesse ponto, com a barra
// enchendo no botão (como Netflix/Prime). Puro e testado; a gravação fica em app/nextEpisodeStore.ts.

/** Duração da barra enchendo no botão, em segundos. */
export const AUTO_NEXT_S = 4;
/** Amostras guardadas por série (as mais novas); a mediana delas é o padrão. */
export const MAX_SAMPLES = 5;
/** Com menos amostras que isto não passa sozinho: um toque só pode ter sido acidente. */
export const MIN_SAMPLES = 2;
/** Séries lembradas (as de uso mais recente). */
export const MAX_SERIES = 60;

export type Samples = Record<string, number[]>;

/** Mediana (média dos dois do meio quando par): um episódio fora do padrão não estraga o resto. */
export function median(values: number[]): number {
  const s = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Registra "apertou com `left` s para acabar" na série. Só vale se o botão estava na tela
 * (`window` = nextEpisodeAt); fora disso devolve as amostras como estavam.
 * Devolve um objeto novo: a série tocada vai para o fim (mais recente) e, passando de MAX_SERIES, a mais antiga sai.
 */
export function addSample(all: Samples, series: string, left: number, window: number): Samples {
  if (!(left > 0) || !(window > 0) || left > window) return all;
  const next: Samples = {};
  const keep = Object.keys(all).filter((k) => k !== series);
  keep.slice(Math.max(0, keep.length - (MAX_SERIES - 1))).forEach((k) => (next[k] = all[k]));
  next[series] = (all[series] || []).concat(Math.round(left)).slice(-MAX_SAMPLES);
  return next;
}

/** Quantos segundos antes do fim a pessoa costuma passar nesta série; null = ainda não dá para saber. */
export function learnedLeft(all: Samples, series: string): number | null {
  const s = all[series];
  return s && s.length >= MIN_SAMPLES ? median(s) : null;
}

/**
 * Quando começa a barra: `AUTO_NEXT_S` antes do ponto aprendido, para a troca cair onde a pessoa
 * apertaria. Nunca antes de o botão aparecer (`window`). null = sem padrão ainda.
 */
export function autoStartLeft(learned: number | null, window: number): number | null {
  if (learned === null || !(window > 0)) return null;
  return Math.min(learned + AUTO_NEXT_S, window);
}

/** A barra deve estar enchendo agora? */
export function autoNextActive(left: number, startLeft: number | null): boolean {
  return startLeft !== null && left > 0 && left <= startLeft;
}
