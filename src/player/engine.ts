// Motor de vídeo ÚNICO do app: AVPlay (decodificação por hardware da Samsung) na TV,
// <video> HTML5 no navegador do Mac (só para desenvolver a interface).
//
// É um singleton porque o AVPlay é um só. A camada <object> fica fixa no App (VideoLayer).
import { isFireTv, isWebOS } from '../app/platform';
import { createSignal } from 'solid-js';

export interface EngineEvents {
  onBuffering: () => void;
  onPlaying: () => void;
  onTime: (ms: number) => void;
  onEnd: () => void;
  onError: (msg: string) => void;
  /** Legenda embutida: o AVPlay entrega o texto e o app desenha. */
  onSubtitle?: (text: string, durationMs: number) => void;
}

/** Faixa de áudio ou legenda do stream. `lang` é o código ISO que o stream informar (pode vir vazio). */
export interface Track {
  index: number;
  lang: string;
}

export interface Tracks {
  audio: Track[];
  text: Track[];
  audioCurrent: number;
  textCurrent: number; // -1 = legenda desligada
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL: Rect = { x: 0, y: 0, w: 1920, h: 1080 };

/**
 * Proporção da imagem. `fit` mantém a do stream (faixas pretas), `fill` estica para a tela toda
 * (stream SD/4:3 ou que informa a proporção errada), `auto` deixa a TV decidir pelo stream.
 */
export type Aspect = 'fit' | 'fill' | 'auto';
export const ASPECTS: Aspect[] = ['fit', 'auto', 'fill'];

/** Segundos de vídeo que o AVPlay junta antes de tocar e de voltar de uma travada (0 = a TV decide). */
export const BUFFER_OPTIONS = [0, 2, 5, 10, 15, 20];

const DISPLAY_MODE: Record<Aspect, string> = {
  fit: 'PLAYER_DISPLAY_MODE_LETTER_BOX',
  fill: 'PLAYER_DISPLAY_MODE_FULL_SCREEN',
  auto: 'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO',
};

const noop: EngineEvents = { onBuffering() {}, onPlaying() {}, onTime() {}, onEnd() {}, onError() {} };

interface AVPlay {
  open(url: string): void;
  close(): void;
  stop(): void;
  play(): void;
  pause(): void;
  prepareAsync(ok: () => void, err: (e: unknown) => void): void;
  seekTo(ms: number, ok?: () => void, err?: (e: unknown) => void): void;
  setDisplayRect(x: number, y: number, w: number, h: number): void;
  setDisplayMethod(m: string): void;
  setListener(l: Record<string, (...a: any[]) => void>): void;
  getCurrentTime(): number;
  getDuration(): number;
  getState(): string;
  getTotalTrackInfo?(): { index: number; type: string; extra_info: string }[];
  getCurrentStreamInfo?(): { index: number; type: string }[];
  setSelectTrack?(type: string, index: number): void;
  setSilentSubtitle?(silent: boolean): void;
  setBufferingParam?(option: string, unit: string, amount: number): void;
}

function parseLang(extra: string): string {
  try {
    const info = JSON.parse(extra || '{}');
    return String(info.language || info.track_lang || info.lang || '').toLowerCase();
  } catch {
    return '';
  }
}

function avplay(): AVPlay | null {
  const w = window as any;
  return w.webapis && w.webapis.avplay ? (w.webapis.avplay as AVPlay) : null;
}

export function hasNativePlayer(): boolean {
  return !!avplay();
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback; // estado inválido do AVPlay (ex.: stop num player já fechado)
  }
}

/** Retângulo onde o vídeo aparece (a camada de vídeo do App segue este sinal). */
const [rect, setRectSignal] = createSignal<Rect>(FULL);
/** URL aberta agora ('' = nada tocando). */
const [currentUrl, setCurrentUrl] = createSignal('');
/** No Mac a camada <video> segue este sinal (object-fit); na TV vai para o AVPlay. */
const [aspect, setAspectSignal] = createSignal<Aspect>('fit');
export { aspect, currentUrl, rect };
/** Buffer pedido pelo usuário, em segundos (0 = padrão da TV). Vale a partir do próximo vídeo aberto. */
let bufferSec = 0;

/**
 * Só em build com --report (VITE_REPORT_URL): simula falhas de abertura para testar a reconexão na TV
 * sem desligar a rede. No release isso não existe (a constante é falsa e o bundler remove o código).
 */
export const testHooks = { failOpens: 0 };

let events: EngineEvents = noop;
let subtitleOn = false;

let opened = 0;
let video: HTMLVideoElement | undefined;

/**
 * Abertura que já avisou falha. O mesmo erro chega por dois caminhos (evento de erro e promessa do
 * `open`), e cada aviso gastava uma repetição automática: só o primeiro conta.
 */
let failed = 0;
function reportError(msg: string) {
  if (failed === opened) return;
  failed = opened;
  events.onError(msg);
}

/**
 * <video>: ponto de retomada (ms) ainda não alcançado. O salto só é pedido com o vídeo já andando: na LG,
 * continuar com o `currentTime` definido antes de carregar dava "media error 4" (saltar tocando funciona). Até chegar
 * lá nada vai para a tela, senão o começo do vídeo seria gravado por cima do progresso salvo.
 */
let resumeTo = 0;
let resumeAskedAt = 0;
/** O salto pode cair um pouco antes do pedido (quadro-chave). */
const RESUME_SLACK_MS = 30000;
/** Salto pedido e o vídeo não chegou lá nesse tempo: segue de onde está (o Player avisa). */
const RESUME_WAIT_MS = 10000;

/** `true` enquanto o <video> ainda não chegou ao ponto de retomada. */
function resuming(el: HTMLVideoElement): boolean {
  if (!resumeTo) return false;
  const ms = el.currentTime * 1000;
  if (!resumeAskedAt) {
    if (ms > 0) {
      resumeAskedAt = Date.now();
      el.currentTime = resumeTo / 1000;
    }
    return true;
  }
  if (ms < resumeTo - RESUME_SLACK_MS && Date.now() - resumeAskedAt < RESUME_WAIT_MS) return true;
  resumeTo = 0;
  return false;
}

/**
 * AVPlay abrindo (prepareAsync) ou saltando. stop/close no meio disso pode travar a TV de vez (o
 * sistema acaba fechando o app), então quem precisa fechar ou trocar de vídeo espera terminar.
 * Se o AVPlay não responder em BUSY_MAX_MS, segue mesmo assim para não ficar parado para sempre.
 */
const BUSY_MAX_MS = 20000;
let busy = 0;
/** `prepareAsync` sem resposta ainda (diferente de `busy`, que o teto de 20 s solta mesmo sem resposta). */
let preparing = false;
let waiting: Array<() => void> = [];

function whenIdle(fn: () => void) {
  if (busy === 0) fn();
  else waiting.push(fn);
}

/** Marca o AVPlay como ocupado. Devolve quem libera (pode chamar mais de uma vez). */
function begin(): () => void {
  busy++;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(cap);
    busy--;
    if (busy > 0) return;
    const run = waiting;
    waiting = [];
    run.forEach((fn) => fn());
  };
  const cap = setTimeout(end, BUSY_MAX_MS);
  return end;
}

let videoPollTimer: ReturnType<typeof setInterval> | undefined;

/** Chamado pela camada de vídeo do App (no Mac e na LG é um <video>; na Samsung, o <object> do AVPlay). */
export function attachVideoElement(el: HTMLVideoElement | undefined) {
  video = el;
  clearInterval(videoPollTimer);
  if (!el) return;
  el.onwaiting = () => events.onBuffering();
  el.onplaying = () => !resuming(el) && events.onPlaying();
  el.ontimeupdate = () => !resuming(el) && events.onTime(el.currentTime * 1000);
  el.onended = () => events.onEnd();
  el.onerror = () => reportError(el.error ? `media error ${el.error.code}` : 'media error');

  // Algum navegador embutido de TV não dispara timeupdate/playing/waiting do <video> (visto na LG,
  // Chrome 120): o vídeo toca e o tempo anda, mas a UI nunca sai de "carregando" pois nenhum evento
  // chega. Este relógio lê o tempo direto e supre o evento que não veio, sem mexer no caminho do AVPlay.
  let lastT = -1;
  let lastAdvance = Date.now();
  let wasAdvancing = false;
  videoPollTimer = setInterval(() => {
    if (el.paused || resuming(el)) return;
    const t = el.currentTime;
    if (t !== lastT) {
      lastT = t;
      lastAdvance = Date.now();
      if (!wasAdvancing) {
        wasAdvancing = true;
        events.onPlaying();
      }
      events.onTime(t * 1000);
    } else if (wasAdvancing && Date.now() - lastAdvance > 1500) {
      wasAdvancing = false;
      events.onBuffering();
    }
  }, 400);
}

export const player = {
  /** Troca quem recebe os eventos (player em tela cheia ↔ prévia da grade). */
  setEvents(ev: EngineEvents | null) {
    events = ev || noop;
  },

  setRect(r: Rect) {
    setRectSignal(r);
    const av = avplay();
    if (av && currentUrl()) safe(() => av.setDisplayRect(r.x, r.y, r.w, r.h), undefined);
  },

  /** Vale para o vídeo aberto agora (se houver) e para os próximos. */
  setAspect(a: Aspect) {
    setAspectSignal(a);
    const av = avplay();
    if (av && currentUrl()) safe(() => av.setDisplayMethod(DISPLAY_MODE[a]), undefined);
  },

  /** Vale para os próximos vídeos (o AVPlay só aceita antes do prepare). */
  setBuffer(sec: number) {
    bufferSec = sec > 0 ? sec : 0;
  },

  open(url: string, startMs = 0): Promise<void> {
    const mine = ++opened;
    setCurrentUrl(url);
    subtitleOn = false;
    if (import.meta.env.VITE_REPORT_URL && testHooks.failOpens > 0) {
      testHooks.failOpens--;
      failed = mine;
      return Promise.reject(new Error('PLAYER_ERROR_CONNECTION_FAILED (simulado)'));
    }
    const av = avplay();
    if (!av) {
      if (!video) return Promise.reject(new Error('sem player disponível'));
      video.src = import.meta.env.DEV ? '/__proxy?url=' + encodeURIComponent(url) : url;
      resumeTo = startMs;
      resumeAskedAt = 0;
      return video.play().catch((e) => {
        // trocar de vídeo interrompe o play() anterior (AbortError): não é falha deste
        if (mine !== opened || failed === mine || (e && e.name === 'AbortError')) return;
        failed = mine;
        throw e;
      });
    }
    return new Promise((resolve, reject) => {
      // outro vídeo ainda abrindo: troca só quando ele terminar (ou desiste, se já chegou outro pedido)
      whenIdle(() => (mine === opened ? load(resolve, reject) : resolve()));
    });

    function load(resolve: () => void, reject: (e: Error) => void) {
      if (!av) return resolve();
      safe(() => av.stop(), undefined);
      safe(() => av.close(), undefined);
      const end = begin();
      try {
        av.open(url);
        const r = rect();
        av.setDisplayRect(r.x, r.y, r.w, r.h);
        av.setDisplayMethod(DISPLAY_MODE[aspect()]);
        if (bufferSec && av.setBufferingParam) {
          try {
            av.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', bufferSec);
            av.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', bufferSec);
          } catch (e) {
            console.warn('[player] buffer ' + bufferSec + ' s recusado: ' + String(e));
          }
        }
        av.setListener({
          onbufferingstart: () => mine === opened && events.onBuffering(),
          onbufferingprogress: () => undefined,
          onbufferingcomplete: () => mine === opened && events.onPlaying(),
          oncurrentplaytime: (ms: number) => mine === opened && events.onTime(ms),
          onstreamcompleted: () => mine === opened && events.onEnd(),
          onerror: (e: unknown) => {
            if (mine !== opened) return;
            // erro no meio de abrir ou saltar: a resposta do salto não vem mais (Fire TV), e a próxima
            // abertura ficava 20 s esperando por ela
            preparing = false;
            end();
            reportError(String(e));
          },
          onevent: () => undefined,
          onsubtitlechange: (duration: number, text: string) => mine === opened && events.onSubtitle && events.onSubtitle(String(text || ''), Number(duration) || 0),
        });
        preparing = true;
        av.prepareAsync(
          () => {
            // saiu ou trocou enquanto abria: não toca (quem pediu o fechamento fecha agora)
            if (mine !== opened) {
              preparing = false;
              end();
              return resolve();
            }
            let started = false;
            // aparelho que não avisa a falha do salto (Fire TV só avisa o sucesso): sem resposta em 15 s,
            // deixa de contar como "preparando" e o vigia volta ao prazo normal (reabre aos 25 s)
            const seekGuard = setTimeout(() => {
              if (mine === opened) preparing = false;
            }, 15000);
            const start = () => {
              if (started) return; // seekTo pode chamar sucesso e erro em aparelhos diferentes
              started = true;
              clearTimeout(seekGuard);
              if (mine === opened) preparing = false;
              end();
              if (mine !== opened) return resolve();
              safe(() => av.play(), undefined);
              events.onPlaying();
              resolve();
            };
            if (startMs > 0) {
              // o salto até onde parou falha às vezes (4K, servidor lento): uma segunda chance antes de
              // tocar do começo, senão o filme recomeça do zero sem avisar
              const seekAgain = (e?: unknown) => {
                console.warn('[player] salto de abertura falhou, tentando de novo: ' + String(e));
                setTimeout(() => {
                  if (mine !== opened) return start();
                  try {
                    av.seekTo(startMs, start, (e2) => {
                      console.warn('[player] salto de abertura falhou de novo: ' + String(e2));
                      start();
                    });
                  } catch (e3) {
                    start();
                  }
                }, 800);
              };
              av.seekTo(startMs, start, seekAgain);
            } else start();
          },
          (e) => {
            if (mine === opened) preparing = false;
            end();
            if (mine !== opened || failed === mine) return resolve();
            failed = mine;
            reject(new Error(String(e)));
          },
        );
      } catch (e) {
        if (mine === opened) preparing = false;
        end();
        if (mine !== opened || failed === mine) return resolve();
        failed = mine;
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    }
  },

  /** O player ainda está abrindo o vídeo (não é falha: pode demorar em 4K). */
  isPreparing(): boolean {
    if (video && !avplay()) return !video.error && video.readyState === 0 && video.networkState === 2; // baixando o cabeçalho
    return preparing;
  },

  /**
   * Salta sem reabrir o stream. `false` = este aparelho precisa reabrir no ponto (Samsung: o `seekTo`
   * tocando segura a TV). No Fire TV é o contrário: reabrir faz o provedor contar a conexão anterior.
   */
  seek(ms: number): boolean {
    if (isWebOS && video) {
      resumeTo = 0;
      video.currentTime = ms / 1000; // o <video> da LG salta sem reabrir o stream
      return true;
    }
    const av = avplay();
    if (!isFireTv || !av) return false;
    const done = () => undefined;
    safe(() => {
      av.seekTo(ms, done, done);
      av.play();
    }, undefined);
    return true;
  },

  play() {
    const av = avplay();
    if (av) safe(() => av.play(), undefined);
    else if (video) void video.play();
  },

  pause() {
    const av = avplay();
    if (av) safe(() => av.pause(), undefined);
    else if (video) video.pause();
  },

  /**
   * Abrindo ou saltando, o fechamento espera o AVPlay terminar (ver `begin`). `defer`: deixa a tela
   * trocar antes de fechar, para quem apertou Voltar já ver a tela anterior.
   * Se outro vídeo abrir (ou alguém parar de novo) antes disso, o fechamento adiado não faz nada.
   */
  stop(defer = false) {
    const mine = ++opened;
    preparing = false;
    resumeTo = 0;
    setCurrentUrl('');
    const av = avplay();
    if (av) {
      const release = () => {
        if (mine !== opened) return;
        safe(() => av.stop(), undefined);
        safe(() => av.close(), undefined);
      };
      if (busy > 0) console.log('[player] fechamento espera o AVPlay terminar de abrir');
      if (defer) requestAnimationFrame(() => setTimeout(() => whenIdle(release), 30));
      else whenIdle(release);
    } else if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  },

  /** Faixas do stream atual (AVPlay). No navegador do Mac não há faixas. */
  tracks(): Tracks {
    const empty: Tracks = { audio: [], text: [], audioCurrent: -1, textCurrent: -1 };
    const av = avplay();
    if (!av || !av.getTotalTrackInfo) return empty;
    const all = safe(() => av.getTotalTrackInfo!(), []);
    const cur = safe(() => (av.getCurrentStreamInfo ? av.getCurrentStreamInfo() : []), []);
    const pick = (type: string) => all.filter((t) => t.type === type).map((t) => ({ index: Number(t.index), lang: parseLang(t.extra_info) }));
    const curOf = (type: string) => {
      const c = cur.find((t) => t.type === type);
      return c ? Number(c.index) : -1;
    };
    return { audio: pick('AUDIO'), text: pick('TEXT'), audioCurrent: curOf('AUDIO'), textCurrent: subtitleOn ? curOf('TEXT') : -1 };
  },

  selectAudio(index: number) {
    const av = avplay();
    if (av && av.setSelectTrack) safe(() => av.setSelectTrack!('AUDIO', index), undefined);
  },

  /** Liga a legenda da faixa `index`, ou desliga com -1. */
  selectText(index: number) {
    const av = avplay();
    if (!av) return;
    subtitleOn = index >= 0;
    if (index >= 0 && av.setSelectTrack) safe(() => av.setSelectTrack!('TEXT', index), undefined);
    if (av.setSilentSubtitle) safe(() => av.setSilentSubtitle!(index < 0), undefined);
  },

  time(): number {
    const av = avplay();
    if (av) return safe(() => av.getCurrentTime(), 0);
    return video ? video.currentTime * 1000 : 0;
  },

  duration(): number {
    const av = avplay();
    if (av) return safe(() => av.getDuration(), 0);
    return video && isFinite(video.duration) ? video.duration * 1000 : 0;
  },
};
