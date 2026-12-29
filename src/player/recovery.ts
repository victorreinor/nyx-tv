// Política de recuperação do player: o que fazer quando o vídeo cai. Puro e testado
// (as decisões ficavam espalhadas no Player.tsx, sem como testar).

/**
 * Fim de verdade ou conexão cortada? O AVPlay avisa "acabou" também quando o provedor derruba a
 * conexão no meio. Só vale como queda se sobra MUITO mais que créditos: nunca se confunde com quem
 * sai nos créditos (o limite de "assistido" é 92%, `WATCHED`). Sem duração conhecida, é fim.
 */
export const CREDITS_MAX_MS = 10 * 60000;
export function endVerdict(posMs: number, durMs: number): 'end' | 'drop' {
  if (!(durMs > 0) || !(posMs > 0)) return 'end';
  const left = durMs - posMs;
  return left > Math.max(CREDITS_MAX_MS, durMs * 0.1) ? 'drop' : 'end';
}

/** Quedas de "fim" no meio do filme que o app reabre antes de aceitar que o arquivo termina ali. */
export const MAX_DROP_REOPENS = 3;

/** Espera (ms) antes de cada nova tentativa na mesma fonte. Acabou a lista = null. */
export const RECONNECT_LIVE_MS = [2000, 5000, 10000];
export const RECONNECT_VOD_MS = [0, 3000];

export function reconnectDelay(delays: number[], attempt: number): number | null {
  return attempt >= 0 && attempt < delays.length ? delays[attempt] : null;
}

/**
 * Tempo tocando sem travar para zerar a conta de reconexões (o próximo soluço começa do zero).
 * Curto de propósito: uma 2ª queda logo depois de voltar não pode ir direto para o erro. Longo demais
 * seria o contrário; um stream que toca 1 s e cai continua gastando as tentativas, sem laço infinito.
 */
export const RECONNECT_RESET_MS = 10000;
/** Canal sem qualidade para onde trocar, carregando por tanto tempo: reabre a mesma fonte. */
export const LIVE_STUCK_MS = 20000;

export type ErrorKind = 'connection' | 'format' | 'uri' | 'auth' | 'unknown';

/** Texto técnico do AVPlay/ExoPlayer/<video> → causa provável (a tela traduz). */
export function classifyError(raw: string): ErrorKind {
  const s = String(raw || '').toUpperCase();
  if (!s) return 'unknown';
  if (/AUTH|FORBIDDEN|UNAUTHORI|\b40[13]\b/.test(s)) return 'auth';
  if (/INVALID_URI|INVALID_URL|MALFORMED|\b404\b/.test(s)) return 'uri';
  if (/NOT_SUPPORTED|UNSUPPORTED|CODEC|DECODE|FORMAT|MEDIA ERROR [34]/.test(s)) return 'format';
  if (/CONNECTION|NETWORK|TIMEOUT|TIMED OUT|UNREACHABLE|SOCKET|HTTP|MEDIA ERROR 2/.test(s)) return 'connection';
  return 'unknown';
}

/** Aberturas seguidas que falharam neste canal: a partir daqui o aviso é "canal fora do ar". */
export const CHANNEL_DOWN_AFTER = 2;

/**
 * "Continuar" que não abre no ponto salvo: vale abrir do começo? Só na abertura (quem já estava vendo não
 * pode ser jogado para o início) e só se o player respondeu com erro. Sem resposta, o salto não é a causa.
 */
export function shouldOpenFromStart(i: { startMs: number; played: boolean; timedOut: boolean; tried: boolean }): boolean {
  return i.startMs > 0 && !i.played && !i.timedOut && !i.tried;
}

/** Pediu um ponto e o vídeo tocou bem antes dele: o salto se perdeu (folga = quadro-chave distante). */
export const RESUME_LOST_MS = 30000;
export function resumeWasLost(startMs: number, posMs: number): boolean {
  return posMs < startMs - RESUME_LOST_MS;
}
