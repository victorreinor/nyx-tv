// Player em tela cheia: canal ao vivo (qualidade automática) ou filme/episódio (progresso salvo).
import { createEffect, createMemo, createResource, createSignal, on, onCleanup, onMount, Show } from 'solid-js';
import { call } from '../data/client';
import type { CardItem, ChannelRow, Episode, PlaySource, Quality } from '../data/types';
import { FocusZone, type ListHandle, pushKeyHandler, trapCount } from '../app/focus';
import { fmtClock, fmtDuration, fmtTime, type MessageKey, t } from '../app/i18n';
import type { KeyName } from '../app/keys';
import { back, type Media, replace } from '../app/router';
import { setSetting, settings } from '../app/settings';
import { learnedNextLeft, recordNextPress } from '../app/nextEpisodeStore';
import { saveProgress as storeProgress } from '../app/progress';
import { setLastChannel, toast, toggleFav } from '../app/state';
import { checkHealth, healthLine, stepText } from '../app/health';
import type { HealthReport, HealthStep } from '../data/types';
import { episodeName } from '../data/normalize';
import { isFireTv } from '../app/platform';
import { isStarted, WATCHED } from '../data/user';
import { AUTO_NEXT_S, autoNextActive, autoStartLeft } from '../player/nextEpisode';
import { currentUrl, type Aspect, ASPECTS, FULL, player, testHooks, type Tracks } from '../player/engine';
import { SLEEP_OPTIONS, setSleepTimer, sleepAt, sleepChoice } from '../player/sleep';
import { vodOpenVerdict } from '../player/vodOpen';
import {
  CHANNEL_DOWN_AFTER,
  classifyError,
  endVerdict,
  LIVE_STUCK_MS,
  MAX_DROP_REOPENS,
  reconnectDelay,
  RECONNECT_LIVE_MS,
  RECONNECT_RESET_MS,
  RECONNECT_VOD_MS,
  resumeWasLost,
  shouldOpenFromStart,
} from '../player/recovery';
import { VGrid } from '../ui/VGrid';
import { Rail } from '../ui/Rail';
import { EPISODE, WideCard } from '../ui/cards';
import {
  type Learned,
  liveLearned,
  nextFallback,
  pickStart,
  StallMonitor,
  stallRules,
  UPGRADE_CONFIRM_MS,
  upgradeDelay,
  upgradeTarget,
} from '../player/quality';
import { OptionList, type OptionItem } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Badge, ColorKeys, Img, LiveBadge, ProgressBar, Spinner } from '../ui/primitives';
import { useClock } from '../ui/useClock';

/**
 * Qualidade que desceu sozinha, por canal. Só na memória e com prazo (`liveLearned`): voltando ao
 * canal depois disso, o Automático começa de novo pela qualidade-alvo.
 */
const learned = new Map<string, Learned>();
/** Aberturas seguidas sem sucesso por canal (some ao tocar). Passou de CHANNEL_DOWN_AFTER = "fora do ar". */
const failStreak = new Map<string, number>();
/** Canal de antes do atual (tecla 0). Vale enquanto o app está aberto. */
let previousChannel: string | null = null;
/** Resposta do worker que não vem não pode deixar a tela girando para sempre. */
const WORKER_WAIT_MS = 15000;
function soon<T>(p: Promise<T>, ms = WORKER_WAIT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('o app não respondeu a tempo')), ms);
    p.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e) => (clearTimeout(timer), reject(e)),
    );
  });
}
/** Dígitos do canal: espera isso depois do último para sintonizar. */
const DIGITS_MS = 1500;
/** Reaberturas de filme/episódio por tentativa (a 1ª é na hora). */
const VOD_RETRIES = RECONNECT_VOD_MS.length;
/** Abertura sem resposta nenhuma (até 90 s cada): repete só uma vez, senão a tela gira por minutos. */
const VOD_TIMEOUT_RETRIES = 1;
/** O provedor demora um pouco para soltar a conexão que o player fechou. */
const PROBE_AFTER_MS = 1000;
/** Retomada que caiu no começo: só grava por cima do ponto antigo depois de assistir isso. */
const KEEP_RESUME_MS = 60000;
const SAVE_EVERY_MS = 5000;
const OVERLAY_MS = 5000;
const NEXT_EPISODE_S = 8;
/** Seta apertada de novo antes disso = seta segurada (acelera os saltos). */
const SEEK_REPEAT_MS = 350;
/** CH▲▼ seguidos: só sintoniza quando para de apertar. */
const ZAP_MS = 700;
/** Filme/episódio carregando no meio da reprodução por mais que isso: mostra erro com "tentar de novo". */
const VOD_STALL_S = 30;
/** "Tocando" mas o tempo parado por isso: o vídeo travou em silêncio (comum em 4K com servidor lento). */
const SILENT_STALL_MS = 4000;
const ADVANCE_MS = 1000;

export function Player(props: { media: Media }) {
  const m = props.media;
  const clock = useClock(30000);
  player.setAspect(settings.aspect);
  player.setBuffer(settings.buffer);
  /** Buffer maior = o AVPlay espera mais para começar e para voltar: os limites crescem junto. */
  const bufferMs = settings.buffer * 1000;

  const [status, setStatus] = createSignal<'loading' | 'playing' | 'buffering' | 'error'>('loading');
  /** Último erro do AVPlay (detalhe técnico na tela de erro). */
  const [lastError, setLastError] = createSignal('');
  /** Teste da lista feito quando o vídeo não abriu: diz se é o servidor ou só este canal. */
  const [diag, setDiag] = createSignal<HealthReport | null>(null);
  /** Reconexão automática em andamento (n de total), ou null. */
  const [reconnecting, setReconnecting] = createSignal<{ n: number; total: number } | null>(null);
  /** Sem rede (só informa e retoma; nunca derruba um vídeo que está tocando). */
  const [offline, setOffline] = createSignal(typeof navigator !== 'undefined' && navigator.onLine === false);
  /** Dígitos do canal sendo digitados. */
  const [digits, setDigits] = createSignal('');
  const [overlay, setOverlay] = createSignal(true);
  const [panel, setPanel] = createSignal(false);
  const [pos, setPos] = createSignal(0);
  const [dur, setDur] = createSignal(0);
  const [paused, setPaused] = createSignal(false);
  const [seekTarget, setSeekTarget] = createSignal<number | null>(null);
  const [nextIn, setNextIn] = createSignal(0);
  const [tracks, setTracks] = createSignal<Tracks>({ audio: [], text: [], audioCurrent: -1, textCurrent: -1 });
  const [subtitle, setSubtitle] = createSignal('');
  const [guide, setGuide] = createSignal<{ rows: ChannelRow[]; index: number } | null>(null);
  /** Segundos esperando (carregando/travado), para dar feedback em vez de girar calado. */
  const [waitSec, setWaitSec] = createSignal(0);
  /** Destino do último salto enquanto o vídeo ainda não voltou a andar (filme/episódio). */
  const [landing, setLanding] = createSignal<number | null>(null);
  let lastBusyToast = 0;
  /** Último instante em que o tempo do vídeo andou de verdade. */
  let lastAdvanceAt = 0;
  let lastMs = 0;
  let waitTimer: ReturnType<typeof setInterval> | undefined;
  createEffect(
    on(status, (st) => {
      clearInterval(waitTimer);
      setWaitSec(0);
      if (st !== 'loading' && st !== 'buffering') return;
      const t0 = Date.now();
      waitTimer = setInterval(() => setWaitSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    }),
  );
  // não abriu: testa a lista (login, sem gastar conexão) para dizer se é o servidor ou só este vídeo
  createEffect(
    on(status, (st) => {
      if (st !== 'error') return;
      setDiag(null);
      checkHealth(false).then((r) => !disposed && status() === 'error' && setDiag(r));
    }),
  );
  const errKind = () => classifyError(lastError());
  /** Teste do próprio arquivo (filme/episódio), feito quando ele não abre. */
  const [videoStep, setVideoStep] = createSignal<HealthStep | null>(null);
  /** Por que não abriu. No filme, o que o servidor respondeu vale mais que o código do player. */
  const reasonText = () => {
    const s = videoStep();
    if (s && s.state === 'fail') return t('player.err.file', { why: stepText(s) });
    if (s && s.state === 'ok') return t('player.err.tv');
    const k = errKind();
    if (k === 'unknown') return '';
    return k === 'format' && m.kind !== 'live' ? t('player.err.tv') : t(('player.err.' + k) as MessageKey);
  };
  const diagText = () => {
    const r = diag();
    if (!r) return '';
    // aviso de vencimento não explica o vídeo não abrir; telas cheias, sim
    if (r.state === 'fail' || (r.main && r.main.reason === 'connections')) return healthLine(r);
    return m.kind === 'live' ? t('player.listOk') : t('player.listOkVod');
  };
  let subTimer: ReturnType<typeof setTimeout> | undefined;
  let audioChecked = false; // escolha automática do áudio: uma vez por stream aberto
  let audioTimer: ReturnType<typeof setTimeout> | undefined;

  // ao vivo
  const [channelId, setChannelId] = createSignal(m.kind === 'live' ? m.channelId : '');
  const [row, setRow] = createSignal<ChannelRow | null>(null);
  const [sources, setSources] = createSignal<PlaySource[]>([]);
  const [srcIndex, setSrcIndex] = createSignal(-1);
  const [manual, setManual] = createSignal<Quality | null>(null);
  const monitor = new StallMonitor(stallRules(settings.buffer));
  let tried = new Set<number>();
  let liveRetries = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  /** Esperando para reabrir (reconexão): o vigia não decide nada nesse intervalo. */
  let retryPending = false;
  let digitsTimer: ReturnType<typeof setTimeout> | undefined;
  /** Já tentou o outro formato (ts/m3u8) neste canal. */
  let altFormat = false;
  /** Sequência de aberturas: resposta velha do worker não abre vídeo por cima da nova. */
  let openSeq = 0;
  /** Subiu de qualidade e ainda não ficou UPGRADE_CONFIRM_MS sem travar: se travar, conta como falha. */
  let upgrading = false;

  // vod
  const epIndex = () => (m.kind === 'episode' ? m.index : 0);
  const episode = (): Episode | null => (m.kind === 'episode' ? m.episodes[epIndex()] || null : null);
  let lastSave = 0;
  /**
   * Filme/episódio: depois de abrir, saltar ou travar, só volta a "tocando" quando o tempo
   * andar ADVANCE_MS a partir do primeiro instante informado (resumeRef). Evita o pisca-pisca
   * do "carregando" com o AVPlay mandando o tempo em rajadas.
   */
  let resumeRef: number | null = null;
  let seekSteps = 0; // segurar a seta acelera os saltos
  let lastSeekKeyAt = 0;
  let vodOpenedAt = 0;
  let vodRetries = 0;
  /** "Fim" no meio do filme que virou reabertura (não zera ao tocar: evita laço num arquivo cortado). */
  let dropReopens = 0;
  /** Já tocou alguma vez nesta tela. */
  let played = false;
  /** Ponto pedido na última abertura (ms); zera quando toca. */
  let startAt = 0;
  /** Ponto que não abriu: o vídeo foi aberto do começo (`null` = não aconteceu). */
  let skippedResume: number | null = null;
  /** Tocando do começo sem querer: o progresso antigo fica guardado por KEEP_RESUME_MS. */
  let resumeLost = false;
  /** Fileira de episódios (▼): aberta, item focado e o andamento de cada episódio lido ao abrir. */
  const [epsOpen, setEpsOpen] = createSignal(false);
  const [epsFocus, setEpsFocus] = createSignal(0);
  const [epsProgress, setEpsProgress] = createSignal(new Map<string, { position: number; duration: number }>());
  /** Já pediu outro episódio: ignora novos pedidos até a tela trocar. */
  let switching = false;
  let zapTarget: string | null = null;
  let zapTimer: ReturnType<typeof setTimeout> | undefined;
  let zapChain: Promise<void> = Promise.resolve();
  /**
   * Saiu do player. Respostas do worker, timers e callbacks do AVPlay que chegam depois disso
   * não podem abrir vídeo nem saltar: o vídeo tocaria escondido atrás da outra tela.
   */
  let disposed = false;

  let overlayTimer: ReturnType<typeof setTimeout> | undefined;
  let nextTimer: ReturnType<typeof setInterval> | undefined;
  let autoTimer: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setInterval> | undefined;

  function showOverlay() {
    setOverlay(true);
    clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => !paused() && status() === 'playing' && seekTarget() === null && setOverlay(false), OVERLAY_MS);
  }

  // o relógio acima só vale se o vídeo já estiver tocando quando vence: canal que demorou a abrir
  // (ou travou nesse instante) ficava com as informações na tela para sempre. Voltou a tocar = conta de novo.
  createEffect(on(status, (st) => st === 'playing' && overlay() && showOverlay(), { defer: true }));

  // ---------- ao vivo ----------

  async function openChannel(id: string) {
    if (disposed) return;
    const seq = ++openSeq;
    clearTimeout(retryTimer);
    retryPending = false;
    if (channelId() && channelId() !== id) previousChannel = channelId();
    console.log('[player] abrindo canal ' + id + ' (anterior ' + previousChannel + ')');
    setChannelId(id);
    setLastChannel(id);
    showOverlay();
    call('touchChannel', id).catch(() => undefined);
    setStatus('loading');
    setReconnecting(null);
    setSources([]);
    monitor.reset(); // o prazo de abertura conta daqui, não de quando o app abriu
    liveRetries = 0;
    altFormat = false;
    const now = Date.now() / 1000;
    let src: PlaySource[], saved: Quality | null, r: ChannelRow | null;
    try {
      [src, saved, r] = await soon(
        Promise.all([call('sources', 'live', id, settings.streamFormat), call('channelQuality', id), call('channelRow', id, now - 60, now + 4 * 3600)]),
      );
    } catch (e) {
      if (disposed || seq !== openSeq) return;
      setLastError(String((e as Error).message || e));
      setStatus('error');
      return;
    }
    if (disposed || seq !== openSeq) return;
    setRow(r);
    setSources(src);
    setManual(saved);
    tried = new Set();
    upgrading = false;
    const l = liveLearned(learned.get(id), Date.now());
    if (!l) learned.delete(id);
    playSource(pickStart(src, settings.quality, saved || (l ? l.q : null)));
  }

  function playSource(i: number) {
    if (disposed) return;
    if (i < 0) {
      setStatus('error');
      return;
    }
    setSrcIndex(i);
    tried.add(i);
    console.log('[player] tocando fonte ' + i + ' ' + (sources()[i] ? sources()[i].quality : ''));
    retryPending = false;
    setStatus('loading');
    monitor.reset();
    audioChecked = false;
    clearTimeout(audioTimer);
    player.open(sources()[i].url).catch((e) => {
      setLastError(String((e as Error).message || e));
      fallback('open');
    });
  }

  /** Qualidade atual não aguentou: tenta a próxima (desce primeiro). */
  function fallback(why: 'open' | 'stall') {
    if (m.kind !== 'live') {
      setStatus('error');
      return;
    }
    const cur = srcIndex();
    const next = nextFallback(sources(), tried, cur);
    if (next === -1) {
      exhausted();
      return;
    }
    const from = sources()[cur] ? sources()[cur].quality : '';
    const to = sources()[next].quality;
    if (from && to && from !== to) {
      // não abriu ≠ travou: "sinal instável" só quando chegou a tocar
      toast(why === 'open' ? t('player.notOpened', { from, to }) : t('player.downgraded', { from, to }), 4000);
      const l = learned.get(channelId());
      learned.set(channelId(), { q: to, at: Date.now(), fails: (l ? l.fails : 0) + (upgrading ? 1 : 0) });
      upgrading = false;
    }
    playSource(next);
  }

  /**
   * Nenhuma qualidade abriu. Antes de desistir: o outro formato (ts ↔ m3u8) e, por fim, reabrir a
   * mesma fonte algumas vezes com espera crescente (queda de rede, servidor acordando).
   */
  function exhausted() {
    if (disposed) return;
    if (!altFormat) {
      altFormat = true;
      console.log('[player] nenhuma qualidade abriu: tentando o outro formato');
      void tryOtherFormat();
      return;
    }
    if (!reconnect()) giveUp();
  }

  function giveUp() {
    setReconnecting(null);
    retryPending = false;
    const id = channelId();
    console.log('[player] desistiu do canal ' + id + ': ' + lastError());
    failStreak.set(id, (failStreak.get(id) || 0) + 1);
    setStatus('error');
  }

  async function tryOtherFormat() {
    const seq = openSeq;
    const id = channelId();
    try {
      const src = await soon(call('sources', 'live', id, settings.streamFormat === 'ts' ? 'm3u8' : 'ts'));
      if (disposed || seq !== openSeq) return;
      const same = src.length === sources().length && src.every((x, i) => x.url === sources()[i].url);
      if (!src.length || same) return void (reconnect() || giveUp()); // lista M3U: a mesma URL nos dois formatos
      tried = new Set();
      setSources(src);
      playSource(pickStart(src, settings.quality, manual() || null));
    } catch {
      if (!disposed && seq === openSeq) reconnect() || giveUp();
    }
  }

  /** Reabre a mesma fonte depois de uma espera (2, 5, 10 s). `false` = acabaram as tentativas. */
  function reconnect(): boolean {
    const d = reconnectDelay(RECONNECT_LIVE_MS, liveRetries);
    if (d === null || disposed || srcIndex() < 0) return false;
    liveRetries++;
    console.log('[player] reconectando canal ' + channelId() + ' (' + liveRetries + '/' + RECONNECT_LIVE_MS.length + ') em ' + d + ' ms');
    setReconnecting({ n: liveRetries, total: RECONNECT_LIVE_MS.length });
    setStatus('loading');
    monitor.reset();
    retryPending = true;
    player.stop(); // libera a conexão (a conta tem 2) enquanto espera
    clearTimeout(retryTimer);
    const seq = openSeq;
    retryTimer = setTimeout(() => {
      retryPending = false;
      if (!disposed && seq === openSeq) playSource(srcIndex());
    }, d);
    return true;
  }

  /** Voltou a tocar: zera o que era "estou tentando". */
  function liveUp() {
    if (reconnecting()) setReconnecting(null);
    if (failStreak.size) failStreak.delete(channelId());
  }

  /**
   * Caiu de qualidade e está tocando sem travar há um tempo: tenta subir um nível (só no Automático,
   * sem escolha manual). A espera dobra a cada subida que travou, e depois de 3 desiste no canal.
   */
  function maybeUpgrade() {
    const id = channelId();
    const stable = monitor.stableFor();
    // tocando firme há um tempo: o próximo soluço começa a conta de reconexão do zero
    if ((liveRetries > 0 || altFormat) && stable >= RECONNECT_RESET_MS) {
      liveRetries = 0;
      altFormat = false;
      tried = new Set([srcIndex()]);
    }
    if (upgrading) {
      if (stable < UPGRADE_CONFIRM_MS) return;
      // subida confirmada: na qualidade-alvo esquece a descida; abaixo dela segue subindo
      upgrading = false;
      const target = pickStart(sources(), settings.quality, null);
      if (upgradeTarget(sources(), srcIndex(), target) === -1) learned.delete(id);
      else learned.set(id, { q: quality(), at: Date.now(), fails: 0 });
      return;
    }
    if (!settings.autoQuality || manual() || status() !== 'playing' || panel() || guide()) return;
    const l = learned.get(id);
    const wait = upgradeDelay(l ? l.fails : 0);
    if (wait === null || stable < wait) return;
    const next = upgradeTarget(sources(), srcIndex(), pickStart(sources(), settings.quality, null));
    if (next === -1) return;
    toast(t('player.upgraded', { from: quality(), to: sources()[next].quality }), 4000);
    upgrading = true;
    tried = new Set();
    playSource(next);
  }

  /** Tecla 0 sozinha = canal anterior; dígitos formam o número do canal (sintoniza ao parar de digitar). */
  function typeDigit(k: string) {
    if (k === '0' && !digits()) {
      if (previousChannel && previousChannel !== channelId()) void openChannel(previousChannel);
      return;
    }
    setDigits((digits() + k).slice(0, 4));
    console.log('[player] dígitos ' + digits());
    clearTimeout(digitsTimer);
    digitsTimer = setTimeout(commitDigits, DIGITS_MS);
  }

  async function commitDigits() {
    clearTimeout(digitsTimer);
    const n = Number(digits());
    setDigits('');
    if (!n) return;
    try {
      const id = await soon(call('channelByNum', n));
      if (disposed) return;
      console.log('[player] canal ' + n + ' → ' + id);
      if (!id) toast(t('player.noChannelNum', { n }));
      else if (id !== channelId()) void openChannel(id);
    } catch {
      // o worker não respondeu: a sintonia por número é um extra, não derruba nada
    }
  }

  /** CH▲▼: mostra o canal de destino na hora, mas só sintoniza quando para de apertar. */
  function zap(step: number) {
    if (m.kind !== 'live') return;
    showOverlay();
    zapChain = zapChain.then(async () => {
      const id = await call('neighbor', zapTarget || channelId(), liveCat, step);
      if (!id) return;
      zapTarget = id;
      const now = Date.now() / 1000;
      const r = await call('channelRow', id, now - 60, now + 4 * 3600);
      if (zapTarget === id) setRow(r);
      clearTimeout(zapTimer);
      zapTimer = setTimeout(() => {
        const target = zapTarget;
        zapTarget = null;
        if (target && target !== channelId()) openChannel(target);
        else if (target) call('channelRow', target, now - 60, now + 4 * 3600).then(setRow);
      }, ZAP_MS);
    });
  }

  function chooseQuality(q: Quality | 'auto') {
    const id = channelId();
    setPanel(false);
    if (q === 'auto') {
      call('setChannelQuality', id, '');
      learned.delete(id);
      upgrading = false;
      setManual(null);
      tried = new Set();
      playSource(pickStart(sources(), settings.quality, null));
      return;
    }
    call('setChannelQuality', id, q);
    setManual(q);
    upgrading = false;
    tried = new Set();
    playSource(sources().findIndex((s) => s.quality === q));
  }

  // ---------- mini-grade (OK/◀ no canal) ----------

  // Categoria da mini-grade e do CH▲▼: resolvida uma vez ao abrir (`auto` = grupo do canal), para não
  // trocar de grupo ao zapear por um canal que está em mais de uma categoria.
  let liveCat = m.kind === 'live' ? m.category : 'all';
  if (m.kind === 'live') call('liveCategory', m.category, m.channelId).then((c) => (liveCat = c));

  async function openGuide() {
    const now = Date.now() / 1000;
    const g = await call('miniGuide', liveCat, channelId(), now - 60, now + 4 * 3600);
    setGuide(g);
  }

  function pickFromGuide(id: string) {
    setGuide(null);
    if (id !== channelId()) openChannel(id);
  }

  // ---------- opções (amarela): áudio, legenda, timer ----------

  function openOptions() {
    setTracks(player.tracks());
    setPanel(true);
  }

  /** Dublado por padrão: se o stream tem áudio no idioma do app, usa ele. */
  function autoAudio() {
    if (audioChecked) return;
    audioChecked = true;
    const tr = player.tracks();
    if (import.meta.env.VITE_REPORT_URL) {
      const av = (window as any).webapis && (window as any).webapis.avplay;
      let raw = 'sem getTotalTrackInfo';
      try {
        raw = av && av.getTotalTrackInfo ? JSON.stringify(av.getTotalTrackInfo()) : raw;
      } catch (e) {
        raw = 'erro: ' + String(e);
      }
      console.log('[tracks]', JSON.stringify(tr), 'bruto:', raw);
    }
    const want = settings.locale === 'pt-BR' ? 'pt' : settings.locale;
    const match = tr.audio.length > 1 ? tr.audio.find((a) => langKey(a.lang) === want) : undefined;
    if (match && match.index !== tr.audioCurrent) player.selectAudio(match.index);
    // sem áudio no idioma do app (e o áudio atual é de um idioma conhecido, outro): liga a legenda nele
    if (m.kind !== 'live' && settings.autoSubtitle && !match) {
      const cur = tr.audio.find((a) => a.index === tr.audioCurrent);
      const curLang = cur ? langKey(cur.lang) : '';
      const sub = tr.text.find((x) => langKey(x.lang) === want);
      if (curLang && curLang !== want && sub && tr.textCurrent < 0) player.selectText(sub.index);
    }
  }

  // ---------- filme / episódio ----------

  function saveProgress(force = false) {
    if (m.kind === 'live' || !dur() || (resumeLost && pos() < KEEP_RESUME_MS)) return;
    const now = Date.now();
    if (!force && now - lastSave < SAVE_EVERY_MS) return;
    lastSave = now;
    const position = pos() / 1000;
    const duration = dur() / 1000;
    if (import.meta.env.VITE_REPORT_URL && force) console.log('[player] progresso salvo ' + Math.round(position) + '/' + Math.round(duration) + ' s = ' + Math.round((position / duration) * 100) + '% visto=' + (position / duration >= WATCHED));
    if (m.kind === 'movie') {
      storeProgress({ key: 'm:' + m.id, kind: 'movie', id: m.id, position, duration, updatedAt: now, title: m.title, image: m.image }, force);
      return;
    }
    const ep = episode();
    if (!ep) return;
    const nx = m.episodes[epIndex() + 1];
    storeProgress(
      {
        key: 'e:' + ep.id,
        kind: 'episode',
        id: ep.id,
        seriesId: m.seriesId,
        season: ep.season,
        episode: ep.episode,
        ext: ep.ext,
        position,
        duration,
        updatedAt: now,
        title: m.seriesTitle,
        image: m.image,
        next: nx ? { id: nx.id, season: nx.season, episode: nx.episode, ext: nx.ext, title: nx.title } : undefined,
      },
      force,
    );
  }

  async function openVod(startSec: number) {
    const seq = ++openSeq;
    clearTimeout(retryTimer);
    retryPending = false;
    setStatus('loading');
    startAt = startSec * 1000;
    setPos(startAt);
    setDur(0);
    setVideoStep(null);
    showOverlay();
    monitor.reset();
    // o prazo de abertura conta desde já: se o worker não responder, o vigia também age
    vodOpenedAt = Date.now();
    lastAdvanceAt = Date.now();
    let src: PlaySource[];
    try {
      if (m.kind === 'movie') src = await soon(call('sources', 'movie', m.id, settings.streamFormat));
      else {
        const ep = episode();
        if (!ep) return void failVod();
        src = await soon(call('sources', 'episode', ep.id, settings.streamFormat, ep.ext, ep.url || ''));
      }
    } catch (e) {
      if (disposed || seq !== openSeq) return;
      setLastError(String((e as Error).message || e));
      return retryVod();
    }
    if (disposed || seq !== openSeq) return;
    if (!src[0]) return void failVod();
    vodOpenedAt = Date.now();
    lastAdvanceAt = Date.now();
    resumeRef = null;
    audioChecked = false;
    clearTimeout(audioTimer);
    player.open(src[0].url, startAt).catch((e) => {
      if (disposed || seq !== openSeq) return;
      setLastError(String((e as Error).message || e));
      retryVod();
    });
  }

  /** O servidor entrega o arquivo? Fecha o player antes: a conta tem poucas conexões. */
  async function probeVideo(): Promise<HealthStep | null> {
    if (m.kind === 'live') return null;
    player.stop();
    await new Promise((r) => setTimeout(r, PROBE_AFTER_MS));
    if (disposed) return null;
    const ep = episode();
    const step = await soon(m.kind === 'movie' ? call('videoHealth', 'movie', m.id) : call('videoHealth', 'episode', ep ? ep.id : '', ep ? ep.ext : '', (ep && ep.url) || '')).catch(() => null);
    if (step) console.log('[player] arquivo no servidor: ' + step.state + ' (' + step.detail + ' ' + step.ms + ' ms)');
    return step;
  }

  /** Desistiu do filme/episódio: mostra o erro e descobre se é o arquivo no servidor ou a TV. */
  async function failVod(known: HealthStep | null = null) {
    const seq = openSeq;
    setReconnecting(null);
    retryPending = false;
    if (skippedResume !== null) {
      // nem do começo abriu: o "tentar de novo" volta a pedir o ponto salvo
      setPos(skippedResume);
      skippedResume = null;
    }
    console.log('[player] desistiu do vídeo: ' + (lastError() || 'sem resposta'));
    setVideoStep(known);
    setStatus('error');
    if (known) return;
    const step = await probeVideo();
    if (!disposed && seq === openSeq && status() === 'error') setVideoStep(step);
  }

  /** O player não respondeu no prazo. Se o servidor também não entrega o arquivo ao teste, não adianta girar de novo. */
  async function vodTimedOut(again: boolean) {
    const seq = openSeq;
    setLastError('');
    retryPending = true; // o vigia espera o teste
    const step = await probeVideo();
    if (disposed || seq !== openSeq) return;
    retryPending = false;
    if (again && !(step && step.state === 'fail')) retryVod(true);
    else void failVod(step);
  }

  /** Primeira falha costuma ser o servidor "acordando": tenta de novo sozinho antes do erro. */
  function retryVod(timedOut = false) {
    if (disposed) return;
    const d = reconnectDelay(RECONNECT_VOD_MS, vodRetries);
    if (d === null) {
      if (shouldOpenFromStart({ startMs: startAt, played, timedOut, tried: skippedResume !== null })) {
        // o arquivo pode abrir normalmente e só o salto até o ponto salvo falhar
        console.warn('[player] não abriu em ' + Math.round(startAt / 1000) + ' s: abrindo do começo');
        skippedResume = startAt;
        void openVod(0);
        return;
      }
      void failVod();
      return;
    }
    vodRetries++;
    console.log('[player] reabrindo vídeo em ' + Math.round(pos() / 1000) + ' s (' + vodRetries + '/' + VOD_RETRIES + ')');
    setReconnecting({ n: vodRetries, total: VOD_RETRIES });
    const at = pos() / 1000;
    if (d === 0) {
      void openVod(at);
      return;
    }
    // espera um pouco (servidor acordando, rede voltando) sem segurar a conexão
    setStatus('loading');
    vodOpenedAt = Date.now();
    retryPending = true;
    player.stop();
    clearTimeout(retryTimer);
    const seq = openSeq;
    retryTimer = setTimeout(() => {
      retryPending = false;
      if (!disposed && seq === openSeq) void openVod(at);
    }, d);
  }

  function onEnded() {
    if (m.kind === 'live') return fallback('stall');
    // o AVPlay também avisa "acabou" quando o provedor derruba a conexão no meio: reabre onde estava
    // em vez de marcar como assistido. Créditos longos nunca caem aqui (ver endVerdict).
    if (endVerdict(pos(), dur()) === 'drop' && dropReopens < MAX_DROP_REOPENS) {
      dropReopens++;
      console.warn('[player] fim aos ' + Math.round(pos() / 1000) + ' s de ' + Math.round(dur() / 1000) + ' s: reabrindo');
      vodRetries = 0;
      retryVod();
      return;
    }
    console.log('[player] fim normal aos ' + Math.round(pos() / 1000) + ' s de ' + Math.round(dur() / 1000) + ' s');
    setPos(dur());
    saveProgress(true);
    setEpsOpen(false);
    if (m.kind === 'episode' && m.episodes[epIndex() + 1]) {
      setNextIn(NEXT_EPISODE_S);
      nextTimer = setInterval(() => {
        if (nextIn() <= 1) playNextEpisode();
        else setNextIn(nextIn() - 1);
      }, 1000);
      return;
    }
    back();
  }

  function playNextEpisode() {
    clearInterval(nextTimer);
    setNextIn(0);
    if (m.kind !== 'episode') return;
    if (!m.episodes[epIndex() + 1]) return back();
    void playEpisodeAt(epIndex() + 1);
  }

  /** Abre outro episódio da série: continua de onde parou, ou do começo se não começou ou já viu. */
  async function playEpisodeAt(i: number) {
    if (m.kind !== 'episode' || !m.episodes[i] || switching) return;
    switching = true;
    const id = m.episodes[i].id;
    const list = await call('seriesProgress', m.seriesId).catch(() => []);
    if (disposed) return;
    const p = list.find((x) => x.id === id);
    const position = p && p.duration && isStarted(p) && p.position / p.duration < WATCHED ? p.position : 0;
    replace({ name: 'player', media: { ...m, index: i, position } });
  }

  /** ▼: fileira com todos os episódios, focada no atual. O vídeo segue tocando atrás. */
  async function openEpisodes() {
    if (m.kind !== 'episode' || epsOpen()) return;
    const list = await call('seriesProgress', m.seriesId).catch(() => []);
    if (disposed) return;
    const map = new Map<string, { position: number; duration: number }>();
    list.forEach((p) => map.set(p.id, { position: p.position, duration: p.duration }));
    // o atual pelo tempo da tela (o gravado pode ter até 5 s de atraso)
    const cur = episode();
    if (cur && dur()) map.set(cur.id, { position: pos() / 1000, duration: dur() / 1000 });
    setEpsProgress(map);
    setEpsFocus(epIndex());
    setOverlay(false);
    setEpsOpen(true);
  }

  function pickEpisode(i: number) {
    if (i === epIndex()) return setEpsOpen(false);
    void playEpisodeAt(i);
  }

  /** CH▲▼ na fileira: primeiro episódio da temporada seguinte (▲) ou anterior (▼). */
  function seasonJump(step: 1 | -1, from: number): number {
    if (m.kind !== 'episode') return -1;
    const eps = m.episodes;
    const s = eps[from] ? eps[from].season : 0;
    if (step > 0) {
      for (let i = from + 1; i < eps.length; i++) if (eps[i].season !== s) return i;
      return -1;
    }
    let i = from;
    while (i > 0 && eps[i - 1].season === s) i--; // começo da temporada atual
    if (i === 0) return -1;
    const prev = eps[i - 1].season;
    while (i > 0 && eps[i - 1].season === prev) i--;
    return i;
  }

  /**
   * Modo de salto: as setas só movem o ponto escolhido (o vídeo segue tocando); OK vai, Voltar cancela.
   * Segurar a seta acelera; apertar várias vezes com calma anda sempre `base` segundos.
   */
  function seekBy(direction: 1 | -1, base: number) {
    const now = Date.now();
    seekSteps = now - lastSeekKeyAt < SEEK_REPEAT_MS ? seekSteps + 1 : 1;
    lastSeekKeyAt = now;
    const step = seekSteps > 40 ? 120 : seekSteps > 20 ? 60 : seekSteps > 8 ? 30 : base;
    const from = seekTarget() !== null ? seekTarget()! : pos();
    const target = Math.max(0, Math.min(dur() ? dur() - 2000 : Infinity, from + direction * step * 1000));
    setSeekTarget(target);
  }

  function cancelSeek() {
    seekSteps = 0;
    lastAdvanceAt = Date.now(); // o tempo não foi lido no modo de salto: não é travada

    setSeekTarget(null);
    showOverlay();
  }

  /**
   * Aplica o salto reabrindo o vídeo no ponto escolhido. O `seekTo` com o vídeo tocando segurava a TV
   * por dezenas de segundos em alguns provedores (e às vezes terminava em erro); fechar e abrir de novo
   * já no ponto não trava e libera a conexão antes de pedir a nova. Desenha o "Indo para…" antes.
   * Onde o salto direto funciona (`player.seek`), não reabre.
   */
  function commitSeek() {
    const target = seekTarget();
    if (target === null) return;
    seekSteps = 0;
    setSeekTarget(null);
    setPaused(false);
    setPos(target);
    resumeLost = false; // escolheu o ponto: volta a gravar
    setLanding(target);
    setStatus('loading');
    vodRetries = 0;
    // o limite para abrir conta a partir do salto, senão o vigia reabre um vídeo aberto há tempo
    // (nos dois caminhos: reabrir no ponto também começa do zero, e o 1º salto depois de um tempo
    // assistindo abria o filme duas vezes e gastava a repetição automática)
    vodOpenedAt = lastAdvanceAt = Date.now();
    if (player.seek(target)) return;
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (disposed) return;
        player.stop();
        void openVod(target / 1000);
      }, 50),
    );
  }

  function togglePause() {
    lastAdvanceAt = Date.now();
    if (paused()) player.play();
    else player.pause();
    setPaused(!paused());
    showOverlay();
  }

  // ---------- teclas ----------

  function onKey(k: KeyName): boolean {
    if (import.meta.env.VITE_REPORT_URL && status() === 'error') console.log('[player] tecla ' + k + ' na tela de erro, trap ' + trapCount());
    if (trapCount() > 0) return false; // painel/mini-grade/aviso usam o foco normal
    if (nextIn() > 0) {
      if (k === 'enter') playNextEpisode();
      else if (k === 'back') {
        clearInterval(nextTimer);
        setNextIn(0);
        back();
      }
      return true;
    }
    if (digits()) {
      // digitando o número do canal: OK sintoniza já, Voltar cancela, outro dígito segue digitando
      if (k === 'enter') return commitDigits(), true;
      if (k === 'back') return clearTimeout(digitsTimer), setDigits(''), true;
    }
    if (autoNextOn() && k === 'back') {
      setAutoOff(true);
      return true;
    }
    if (seekTarget() !== null) {
      if (k === 'left' || k === 'rw') seekBy(-1, k === 'rw' ? 30 : 10);
      else if (k === 'right' || k === 'ff') seekBy(1, k === 'ff' ? 30 : 10);
      else if (k === 'enter' || k === 'playpause' || k === 'play') commitSeek();
      else if (k === 'back' || k === 'pause') cancelSeek();
      else if (k === 'stop') {
        saveProgress(true);
        back();
      }
      return true;
    }
    if (k === 'back' && !overlay() && status() === 'playing') {
      // primeiro Voltar mostra as informações; o segundo sai
      showOverlay();
      return true;
    }
    if (k === 'back' || k === 'stop') {
      saveProgress(true);
      back();
      return true;
    }
    if (k === 'enter' && showNextCta()) {
      // apertou por conta própria (não durante a barra): o Nyx aprende o ponto desta série
      if (!autoNextOn() && m.kind === 'episode') recordNextPress(m.seriesId, (dur() - pos()) / 1000, settings.nextEpisodeAt);
      playNextEpisode();
      return true;
    }
    if (k === 'down' && m.kind === 'episode') {
      void openEpisodes();
      return true;
    }
    showOverlay();
    // Fire TV: ☰ faz o papel da amarela (opções) e, na tela de erro, da verde (diagnóstico)
    if (k === 'menu') k = status() === 'error' ? 'green' : 'yellow';
    if (status() === 'error' && k === 'green') {
      saveProgress(true);
      replace({ name: 'status' });
      return true;
    }
    if (status() === 'error' && k === 'enter') {
      if (import.meta.env.VITE_REPORT_URL) testHooks.failOpens = 0;
      if (m.kind === 'live') openChannel(channelId());
      else {
        const at = landing() !== null ? landing()! : pos();
        setLanding(null);
        vodRetries = 0; // OK é uma nova tentativa do usuário: vale de novo a repetição automática
        openVod(at / 1000);
      }
      return true;
    }
    if (import.meta.env.VITE_REPORT_URL && m.kind !== 'live' && status() === 'playing' && dur()) {
      // teste na TV (filme/episódio): verde = 5 min antes do fim, azul = 90 s antes, 1 = "acabou" no ponto atual
      if (k === 'green' || k === 'blue') {
        setSeekTarget(Math.max(0, dur() - (k === 'green' ? 300000 : 90000)));
        commitSeek();
        return true;
      }
      if (k === '1') {
        console.log('[player] teste: simulando "acabou" aos ' + Math.round(pos() / 1000) + ' s');
        onEnded();
        return true;
      }
    }
    if (import.meta.env.VITE_REPORT_URL && k === 'red') {
      // teste na TV: 1º toque = 3 aberturas falham e depois voltam; 2º toque seguido = não volta mais
      testHooks.failOpens = testHooks.failOpens > 0 ? 99 : 3;
      console.log('[player] teste: ' + testHooks.failOpens + ' aberturas vão falhar');
      setLastError('PLAYER_ERROR_CONNECTION_FAILED (simulado)');
      if (m.kind === 'live') fallback('open');
      else retryVod();
      return true;
    }
    if (k === 'yellow') {
      openOptions();
      return true;
    }
    if (m.kind === 'live') {
      if (k.length === 1 && k >= '0' && k <= '9') typeDigit(k);
      else if (k === 'enter' || k === 'left') openGuide();
      // setas e CH▲▼ seguem a lista como ela aparece na tela: ▲ = canal de cima
      else if (k === 'chdown' || k === 'down') zap(1);
      else if (k === 'chup' || k === 'up') zap(-1);
      else if (k === 'blue') void toggleFav('live', channelId());
      return true;
    }
    // carregando (abertura ou depois de um salto): só Voltar funciona, com aviso
    const busy = landing() !== null || ((status() === 'loading' || status() === 'buffering') && !paused());
    if (busy && k !== 'info') {
      if (Date.now() - lastBusyToast > 2500) {
        lastBusyToast = Date.now();
        toast(t('player.waitLoad'));
      }
      return true;
    }
    if (k === 'enter' || k === 'playpause') togglePause();
    else if (k === 'play' && paused()) togglePause();
    else if (k === 'pause' && !paused()) togglePause();
    else if (k === 'left') seekBy(-1, 10);
    else if (k === 'right') seekBy(1, 10);
    else if (k === 'rw') seekBy(-1, 30);
    else if (k === 'ff') seekBy(1, 30);
    return true;
  }

  onMount(() => {
    player.setRect(FULL);
    player.setEvents({
      onBuffering: () => {
        if (m.kind !== 'live') {
          // filme: só muda para carregando se estava tocando (e aí exige andar de novo)
          if (status() === 'playing' && !paused()) {
            resumeRef = null;
            setStatus('buffering');
          }
          return;
        }
        setStatus('buffering');
        monitor.buffering();
      },
      onPlaying: () => {
        setDur(player.duration());
        if (m.kind === 'live') {
          if (status() !== 'playing') console.log('[player] tocando');
          setStatus('playing');
          monitor.playing();
          liveUp();
        }
        if (!audioChecked) {
          clearTimeout(audioTimer);
          audioTimer = setTimeout(autoAudio, 2000);
        }
      },
      onSubtitle: (text, durationMs) => {
        setSubtitle(text.replace(/<[^>]+>/g, ''));
        clearTimeout(subTimer);
        subTimer = setTimeout(() => setSubtitle(''), Math.max(800, durationMs || 3000));
      },
      onTime: (ms) => {
        if (seekTarget() !== null) return;
        if (Math.abs(ms - lastMs) > 200) {
          lastMs = ms;
          lastAdvanceAt = Date.now();
        }
        if (m.kind === 'live') {
          setPos(ms);
          if (status() !== 'playing') {
            setStatus('playing');
            monitor.playing();
            liveUp();
            showOverlay();
          }
          return;
        }
        if (status() !== 'playing') {
          // só sai do "carregando" depois de andar 1 s de verdade a partir de onde parou
          if (resumeRef === null) resumeRef = ms;
          if (ms < resumeRef + ADVANCE_MS) return;
          console.log('[player] vídeo tocando em ' + Math.round(ms / 1000) + ' s de ' + Math.round(player.duration() / 1000) + ' s');
          setStatus('playing');
          setLanding(null);
          played = true;
          const wanted = skippedResume !== null ? skippedResume : startAt;
          if (resumeWasLost(wanted, ms)) {
            resumeLost = true;
            console.warn('[player] ponto perdido: pediu ' + Math.round(wanted / 1000) + ' s');
            toast(t('player.resumeLost', { t: fmtClock(wanted / 1000) }), 6000);
          }
          skippedResume = null;
          startAt = 0;
          vodRetries = 0;
          setReconnecting(null);
          showOverlay();
        }
        setPos(ms);
        if (!dur()) setDur(player.duration());
        saveProgress();
      },
      onEnd: onEnded,
      onError: (msg) => {
        setLastError(msg);
        if (m.kind === 'live') fallback('open');
        else retryVod();
      },
    });
    const pop = pushKeyHandler(onKey);
    onCleanup(pop);
    // rede: só informa e, quando volta, retoma o que não está tocando. Nunca mexe num vídeo que toca.
    const onOffline = () => (console.log('[player] internet caiu'), setOffline(true));
    const onOnline = () => {
      setOffline(false);
      console.log('[player] internet voltou, estado ' + status());
      if (disposed || seekTarget() !== null) return;
      const st = status();
      if (!(st === 'error' || st === 'buffering' || (st === 'loading' && waitSec() >= 5))) return;
      clearTimeout(retryTimer);
      retryPending = false;
      if (m.kind === 'live') {
        liveRetries = 0;
        altFormat = false;
        tried = new Set();
        if (sources().length && srcIndex() >= 0) playSource(srcIndex());
        else void openChannel(channelId());
      } else {
        vodRetries = 0;
        void openVod((landing() !== null ? landing()! : pos()) / 1000);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    onCleanup(() => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    });
    if (m.kind === 'live') openChannel(m.channelId);
    else openVod(m.position || 0);
    watchdog = setInterval(() => {
      if (status() === 'error' || retryPending) return;
      if (m.kind !== 'live') {
        // abrindo (início ou salto, que reabre no ponto): tenta de novo sozinho (VOD_TIMEOUT_RETRIES), depois erro
        const openVerdict = status() === 'loading' && vodOpenedAt ? vodOpenVerdict({ elapsedMs: Date.now() - vodOpenedAt, bufferMs, preparing: player.isPreparing(), retries: vodRetries, maxRetries: VOD_TIMEOUT_RETRIES }) : 'wait';
        if (openVerdict !== 'wait') void vodTimedOut(openVerdict === 'retry');
        else if (status() === 'buffering' && waitSec() > VOD_STALL_S + settings.buffer) retryVod(); // reconecta no ponto antes de desistir
        else if (status() === 'playing' && !paused() && seekTarget() === null && lastAdvanceAt && Date.now() - lastAdvanceAt > SILENT_STALL_MS) {
          // diz que toca, mas o tempo não anda: mostra que está carregando (e o limite de 30 s vale)
          resumeRef = null;
          setStatus('buffering');
        }
        return;
      }
      if (!sources().length) return; // ainda buscando as fontes (ou o canal não tem nenhuma)
      const v = monitor.verdict();
      if (!v) return maybeUpgrade();
      // canal com uma qualidade só: não há para onde trocar, então travar segue carregando (não vira erro)
      const canSwitch = settings.autoQuality && sources().length > 1;
      if (m.kind === 'live' && (canSwitch || v === 'startup')) fallback(v === 'startup' ? 'open' : 'stall');
      // sem para onde trocar e travado há tempo demais: reabre a mesma fonte (o sinal pode ter morrido em silêncio)
      else if (status() === 'buffering' && waitSec() * 1000 >= LIVE_STUCK_MS) reconnect();
    }, 1000);
  });

  onCleanup(() => {
    saveProgress(true);
    disposed = true;
    clearTimeout(overlayTimer);
    clearInterval(nextTimer);
    clearTimeout(autoTimer);
    clearInterval(watchdog);
    clearTimeout(zapTimer);
    clearTimeout(subTimer);
    clearTimeout(audioTimer);
    clearInterval(waitTimer);
    clearTimeout(retryTimer);
    clearTimeout(digitsTimer);
    player.setEvents(null);
    // a tela troca primeiro: fechar o AVPlay no meio de abrir/saltar pode segurar a TV
    player.stop(true);
  });

  // ---------- visual ----------

  const now = () => clock() / 1000;
  const current = createMemo(() => {
    const r = row();
    return r ? r.programs.find((p) => p.start <= now() && p.stop > now()) : undefined;
  });
  const upNext = createMemo(() => {
    const r = row();
    const c = current();
    return r && c ? r.programs.find((p) => p.start >= c.stop) : undefined;
  });
  const quality = () => (sources()[srcIndex()] ? sources()[srcIndex()].quality : '');
  const showNextCta = () => {
    if (m.kind !== 'episode' || !m.episodes[epIndex() + 1] || !settings.nextEpisodeAt || !dur() || nextIn() > 0) return false;
    const left = (dur() - pos()) / 1000;
    return left > 0 && left <= settings.nextEpisodeAt;
  };
  // Próximo automático: a barra enche no botão no ponto aprendido nesta série e passa sozinho (ver player/nextEpisode.ts)
  const autoStart = m.kind === 'episode' && settings.autoNext ? autoStartLeft(learnedNextLeft(m.seriesId), settings.nextEpisodeAt) : null;
  /** Voltar durante a barra: este episódio não passa sozinho. */
  const [autoOff, setAutoOff] = createSignal(false);
  const autoNextOn = createMemo(() => {
    if (autoStart === null || autoOff() || !showNextCta() || epsOpen() || panel() || !!guide() || paused() || seekTarget() !== null || status() !== 'playing') return false;
    return autoNextActive((dur() - pos()) / 1000, autoStart);
  });
  createEffect(
    on(autoNextOn, (on_) => {
      clearTimeout(autoTimer);
      if (on_) autoTimer = setTimeout(() => !disposed && playNextEpisode(), AUTO_NEXT_S * 1000);
    }),
  );
  /** O próximo episódio é de outra temporada (acabou a temporada atual). */
  const newSeasonNext = () => {
    const nx = m.kind === 'episode' ? m.episodes[epIndex() + 1] : null;
    const cur = episode();
    return !!nx && !!cur && nx.season !== cur.season;
  };
  const shownPos = () => (seekTarget() !== null ? seekTarget()! : pos());
  const seekDelta = () => (seekTarget() !== null ? (seekTarget()! - pos()) / 1000 : 0);
  // nome do episódio: o provedor costuma mandar só "Série S03E05"; aí vale o do TMDB (cache do worker)
  const seriesId = m.kind === 'episode' ? m.seriesId : 0;
  let tmdbTv: Promise<number | null> | null = null;
  /** Episódios de uma temporada no TMDB (nome e imagem); vazio sem TMDB. O worker guarda em cache. */
  const tmdbSeason = async (season: number) => {
    try {
      if (!tmdbTv) tmdbTv = call('tmdbSeriesView', seriesId).then((tv) => (tv ? tv.id : null));
      const id = await tmdbTv;
      return (id !== null && (await call('tmdbSeasonView', id, season))) || [];
    } catch {
      return []; // o TMDB só complementa
    }
  };
  const [tmdbEpName] = createResource(episode, async (ep) => {
    const x = (await tmdbSeason(ep.season)).find((e) => e.episode === ep.episode);
    return x ? x.name : '';
  });
  const epName = () => {
    const ep = episode();
    return ep ? episodeName(ep.title, tmdbEpName.latest) : '';
  };
  /** Temporada do episódio focado na fileira (texto, para a temporada 0 também buscar). */
  const epsSeason = () => {
    const e = epsOpen() && m.kind === 'episode' ? m.episodes[epsFocus()] : undefined;
    return e ? String(e.season) : null;
  };
  const [epsTmdb] = createResource(epsSeason, async (s) => ({ season: Number(s), eps: await tmdbSeason(Number(s)) }));
  const epCards = createMemo<CardItem[]>(() => {
    if (!epsOpen() || m.kind !== 'episode') return [];
    const prog = epsProgress();
    const tm = epsTmdb.latest;
    return m.episodes.map((e) => {
      const p = prog.get(e.id);
      const extra = tm && tm.season === e.season ? tm.eps.find((x) => x.episode === e.episode) : undefined;
      const name = episodeName(e.title, extra && extra.name);
      const pct = p && p.duration ? p.position / p.duration : 0;
      const watched = pct >= WATCHED;
      const started = !!p && isStarted(p);
      return {
        kind: 'series',
        id: e.id,
        title: `E${e.episode} · ${name || t('detail.episode', { n: e.episode })}`,
        image: e.image || (extra && extra.still) || m.image,
        sub: watched ? t('detail.watched') : started ? t('common.left', { t: fmtDuration(p!.duration - p!.position) }) : e.duration ? fmtDuration(e.duration) : '',
        progress: started ? pct : undefined,
      };
    });
  });
  /** Painel amarelo: episódio anterior/seguinte e a fileira completa. */
  const episodeActions = createMemo<OptionItem[]>(() => {
    if (m.kind !== 'episode') return [];
    const se = (e: Episode) => t('common.seasonEp', { s: e.season, e: e.episode });
    const prev = m.episodes[epIndex() - 1];
    const next = m.episodes[epIndex() + 1];
    const out: OptionItem[] = [];
    if (prev) out.push({ id: 'prev', label: t('player.epPrev'), hint: se(prev) });
    if (next) out.push({ id: 'next', label: t('player.epNext'), hint: se(next) });
    out.push({ id: 'all', label: t('player.epAll'), hint: '▼' });
    return out;
  });
  const vodTitle = () => (m.kind === 'movie' ? m.title : m.kind === 'episode' ? epName() || m.seriesTitle : '');
  const vodSub = () => {
    const ep = episode();
    if (!ep || m.kind !== 'episode') return '';
    const se = t('common.seasonEp', { s: ep.season, e: ep.episode });
    return epName() ? `${m.seriesTitle} · ${se}` : se;
  };
  const audioOptions = createMemo<OptionItem[]>(() =>
    tracks().audio.map((a, i) => ({ id: String(a.index), label: langLabel(a.lang) || t('player.track', { n: i + 1 }) })),
  );
  const textOptions = createMemo<OptionItem[]>(() => [
    { id: '-1', label: t('player.subtitlesOff') },
    ...tracks().text.map((a, i) => ({ id: String(a.index), label: langLabel(a.lang) || t('player.track', { n: i + 1 }) })),
  ]);
  const sleepOptions = createMemo<OptionItem[]>(() =>
    SLEEP_OPTIONS.map((min) => ({
      id: String(min),
      label: min ? String(min) : t('common.off'),
      hint: min && min === sleepChoice() && sleepAt() ? t('player.sleepAt', { t: fmtTime(sleepAt()! / 1000) }) : undefined,
    })),
  );
  const aspectOptions = createMemo<OptionItem[]>(() => ASPECTS.map((a) => ({ id: a, label: t(('player.aspect.' + a) as MessageKey) })));
  /** Qualidades distintas do canal. Com uma só, não há o que escolher (nem "Automático"). */
  const qualities = createMemo(() => {
    const seen: Quality[] = [];
    sources().forEach((s) => s.quality && seen.indexOf(s.quality) === -1 && seen.push(s.quality));
    return seen;
  });
  const qualityOptions = createMemo<OptionItem[]>(() => {
    const seen = qualities();
    return [
      { id: 'auto', label: t('player.auto'), hint: manual() ? undefined : t('player.autoNow', { q: quality() || '—' }) },
      ...seen.map((q) => ({ id: q, label: q === 'FHD' ? 'Full HD' : q, hint: q === 'SD' ? t('player.economy') : undefined })),
    ];
  });

  return (
    <div class="player" classList={{ 'player--empty': !currentUrl() || status() === 'error' }}>
      <Show when={seekTarget() !== null}>
        <div class="player__center">
          <div class="player__seek stack g8">
            <span class="player__seek-time">{fmtClock(seekTarget()! / 1000)}</span>
            <span class="player__seek-delta">
              {seekDelta() >= 0 ? '+' : '−'}
              {fmtClock(Math.abs(seekDelta()))}
            </span>
            <span class="t-caption c-2">{t('player.seekHint')}</span>
          </div>
        </div>
      </Show>
      <Show when={seekTarget() === null && !epsOpen() && status() !== 'error' && (status() === 'loading' || status() === 'buffering' || landing() !== null)}>
        <div class="player__center stack g16" style={{ 'justify-items': 'center' }}>
          <Spinner size={72} />
          <div class="player__wait stack g8">
            <span class="t-card">
              {landing() !== null ? t('player.goingTo', { t: fmtClock(landing()! / 1000) }) : reconnecting() ? t('player.reconnecting', { n: reconnecting()!.n, total: reconnecting()!.total }) : t('common.loading')}
              {waitSec() >= 3 ? `  ·  ${waitSec()} s` : ''}
            </span>
            <Show when={offline()}>
              <span class="t-caption c-2">{t('player.offline')}</span>
            </Show>
            <Show when={waitSec() >= 8 && !offline()}>
              <span class="t-caption c-2">{t('player.slow')}</span>
              <span class="t-caption c-3">{t('player.backToCancel')}</span>
            </Show>
          </div>
        </div>
      </Show>
      <Show when={status() === 'error' && !epsOpen()}>
        <div class="player__center">
          <div class="player__error stack g16">
            <Icon name="alert" size={56} color="var(--warn)" />
            <span class="t-section">{m.kind === 'live' ? t('player.failed') : t('player.failedVod')}</span>
            <Show when={diag()} fallback={<span class="c-2">{t('health.checking')}</span>}>
              <span class="t-body player__diag">{diagText()}</span>
            </Show>
            <Show when={offline()}>
              <span class="t-body player__diag">{t('player.offline')}</span>
            </Show>
            <Show when={!offline() && reasonText()}>
              <span class="t-body player__diag">{reasonText()}</span>
            </Show>
            <Show when={!offline() && m.kind === 'live' && (failStreak.get(channelId()) || 0) >= CHANNEL_DOWN_AFTER}>
              <span class="t-body player__diag">{t('player.channelDown')}</span>
            </Show>
            <Show when={lastError()}>
              <span class="t-caption c-3">{lastError()}</span>
            </Show>
            <div class="row g32">
              <span class="c-2">OK · {t('common.retry')}</span>
              <ColorKeys keys={[{ color: 'green', label: t('health.diagnose') }]} />
            </div>
          </div>
        </div>
      </Show>

      <div class="player__overlay" classList={{ 'is-hidden': (!overlay() && !panel() && nextIn() === 0) || !!guide() || epsOpen() }}>
        <div class="player__scrim" />
        <Show when={m.kind === 'live'}>
          <header class="player__top row g20">
            <Show when={row()}>
              <Img class="channel-logo" src={row()!.logo} alt={row()!.name} />
              <div class="stack g4">
                <span class="t-section">
                  {row()!.num < 99999 ? row()!.num + ' · ' : ''}
                  {row()!.name}
                </span>
              </div>
            </Show>
            <span class="player__clock t-card">{fmtTime(now())}</span>
          </header>
          <section class="player__bottom stack g16">
            <div class="row g12">
              <LiveBadge label={t('live.liveBadge')} />
              <Show when={quality()}>
                <Badge>{quality()}</Badge>
              </Show>
            </div>
            <h1 class="t-title clamp-2">{current() ? current()!.title : row() ? row()!.name : ''}</h1>
            <Show when={current()}>
              <div class="row g20 c-2 player__timeline">
                <span>{fmtTime(current()!.start)}</span>
                <ProgressBar value={(now() - current()!.start) / (current()!.stop - current()!.start)} tone="live" height={8} />
                <span>{fmtTime(current()!.stop)}</span>
              </div>
            </Show>
            <div class="row g32">
              <Show when={upNext()}>
                <span class="c-3">{t('player.next')}</span>
                <span style={{ 'font-weight': 700 }}>
                  {fmtTime(upNext()!.start)} · {upNext()!.title}
                </span>
              </Show>
              <HintLine class="c-3 player__hint" text={t('player.chHint')} />
            </div>
          </section>
        </Show>

        <Show when={m.kind !== 'live'}>
          <section class="player__bottom stack g16">
            <span class="t-micro c-ring">{vodSub()}</span>
            <h1 class="t-title clamp-2">{vodTitle()}</h1>
            <div class="row g20 c-2 player__timeline">
              <Icon name={paused() ? 'play' : 'pause'} size={28} color="var(--t1)" />
              <span>{fmtClock(shownPos() / 1000)}</span>
              <ProgressBar value={dur() ? shownPos() / dur() : 0} height={8} />
              <span>{fmtClock(dur() / 1000)}</span>
            </div>
            <HintLine class="c-3" text={m.kind === 'episode' ? t('player.episodeHint') : t('player.vodHint')} />
          </section>
        </Show>
      </div>

      <Show when={showNextCta() && !epsOpen()}>
        <div class="player__next-btn btn btn--primary is-focused">
          <Show when={autoNextOn()}>
            <div class="player__next-fill" style={{ 'animation-duration': AUTO_NEXT_S + 's' }} />
          </Show>
          <span>{t('player.nextEpisodeBtn')}</span>
          <Icon name="next" size={26} />
        </div>
      </Show>

      <Show when={nextIn() > 0 && m.kind === 'episode'}>
        <div class="player__next stack g12">
          <span class="t-micro c-ring">{t(newSeasonNext() ? 'player.nextSeason' : 'player.nextEpisode', { n: nextIn() })}</span>
          <span class="t-card">
            {(() => {
              const nx = m.kind === 'episode' ? m.episodes[epIndex() + 1] : null;
              return nx ? `${t('common.seasonEp', { s: nx.season, e: nx.episode })} · ${nx.title}` : '';
            })()}
          </span>
          <span class="c-3">OK · {t('common.play')}</span>
        </div>
      </Show>

      <Show when={digits()}>
        <div class="player__digits">{digits()}</div>
      </Show>

      <Show when={subtitle()}>
        <div class="player__subtitle">{subtitle()}</div>
      </Show>

      <Show when={guide()}>
        <FocusZone axis="col" trap onKey={(k) => (k === 'back' || k === 'left' ? (setGuide(null), true) : false)} class="player__guide">
          <h2 class="t-section player__guide-title">{t('player.channels')}</h2>
          <VGrid<ChannelRow>
            items={() => guide()!.rows}
            initial={guide()!.index}
            cols={1}
            cellW={540}
            cellH={96}
            gapX={0}
            gapY={8}
            height={930}
            anchorRow={4}
            onSelect={(r) => pickFromGuide(r.id)}
            render={(r, f) => <MiniGuideRow row={r} focused={f} playing={r().id === channelId()} />}
          />
        </FocusZone>
      </Show>

      <Show when={epsOpen()}>
        <FocusZone axis="col" trap onKey={(k) => (k === 'back' || k === 'up' ? (setEpsOpen(false), true) : false)} class="player__eps">
          <div class="row g20 player__eps-head">
            <h2 class="t-section">{t('common.season', { n: epsSeason() || '' })}</h2>
            <span class="c-3 player__hint">{t('player.episodesHint')}</span>
          </div>
          <EpisodeRail
            items={epCards}
            initial={epIndex()}
            playing={epIndex()}
            onFocus={setEpsFocus}
            onSelect={pickEpisode}
            seasonJump={seasonJump}
          />
        </FocusZone>
      </Show>

      <Show when={panel()}>
        <FocusZone axis="col" trap onKey={(k) => (k === 'back' || k === 'yellow' || k === 'menu' ? (setPanel(false), true) : false)} class="player__panel stack g12">
          <div class="row g12">
            <Show when={!isFireTv}>
              <span class="colorkey colorkey--yellow" />
            </Show>
            <h2 class="t-section">{t('player.options')}</h2>
          </div>
          <Show when={m.kind === 'episode'}>
            <span class="t-micro c-3 player__panel-label">{t('player.episodes')}</span>
            <OptionList
              axis="row"
              class="player__sleep"
              items={episodeActions}
              handle={(h) => h.setIndex(Math.max(0, episodeActions().findIndex((o) => o.id === 'next')))}
              onSelect={(id) => {
                setPanel(false);
                if (id === 'all') void openEpisodes();
                else void playEpisodeAt(epIndex() + (id === 'next' ? 1 : -1));
              }}
            />
          </Show>
          <Show when={m.kind === 'live' && qualities().length > 1}>
            <span class="t-micro c-3 player__panel-label">{t('player.quality')}</span>
            <OptionList items={qualityOptions} selected={() => manual() || 'auto'} onSelect={(id) => chooseQuality(id as Quality | 'auto')} />
          </Show>
          <Show when={tracks().audio.length > 1}>
            <span class="t-micro c-3 player__panel-label">{t('player.audio')}</span>
            <OptionList
              items={audioOptions}
              selected={() => String(tracks().audioCurrent)}
              onSelect={(id) => {
                player.selectAudio(Number(id));
                setTracks({ ...tracks(), audioCurrent: Number(id) });
              }}
            />
          </Show>
          <Show when={tracks().text.length > 0}>
            <span class="t-micro c-3 player__panel-label">{t('player.subtitles')}</span>
            <OptionList
              items={textOptions}
              selected={() => String(tracks().textCurrent)}
              onSelect={(id) => {
                player.selectText(Number(id));
                if (Number(id) < 0) setSubtitle('');
                setTracks({ ...tracks(), textCurrent: Number(id) });
              }}
            />
          </Show>
          <span class="t-micro c-3 player__panel-label">{t('player.aspect')}</span>
          <OptionList
            axis="row"
            class="player__sleep"
            items={aspectOptions}
            selected={() => settings.aspect}
            onSelect={(id) => {
              setSetting('aspect', id as Aspect);
              player.setAspect(id as Aspect);
            }}
          />
          <Show when={isFireTv && m.kind === 'live'}>
            <OptionList
              items={() => [{ id: 'fav', label: t('common.favorite') }]}
              onSelect={() => {
                setPanel(false);
                void toggleFav('live', channelId());
              }}
            />
          </Show>
          <span class="t-micro c-3 player__panel-label">{t('player.sleepMin')}</span>
          <OptionList
            axis="row"
            class="player__sleep"
            items={sleepOptions}
            selected={() => String(sleepChoice())}
            onSelect={(id) => {
              setSleepTimer(Number(id));
              if (Number(id) > 0) toast(t('player.sleepSet', { t: fmtTime(sleepAt()! / 1000) }));
            }}
          />
        </FocusZone>
      </Show>
    </div>
  );
}

/** Fileira de episódios do player. Componente próprio: o `useList` do Rail registra na zona da fileira. */
/** Dica das teclas do player. No fim vai o quadrado amarelo + "opções" (no Fire TV o próprio texto já traz o ☰). */
function HintLine(props: { text: string; class?: string }) {
  return (
    <span class={props.class}>
      {props.text}
      <Show when={!isFireTv}>
        {' · '}
        <span class="colorkey colorkey--yellow colorkey--inline" />
        {t('player.optionsHint')}
      </Show>
    </span>
  );
}

function EpisodeRail(props: {
  items: () => CardItem[];
  initial: number;
  playing: number;
  onFocus: (i: number) => void;
  onSelect: (i: number) => void;
  seasonJump: (step: 1 | -1, from: number) => number;
}) {
  let handle: ListHandle | undefined;
  return (
    <Rail<CardItem>
      items={props.items}
      initial={props.initial}
      itemWidth={EPISODE.w}
      gap={EPISODE.gap}
      height={EPISODE.h + 80}
      visible={4}
      handle={(h) => (handle = h)}
      onFocusItem={(_, i) => props.onFocus(i)}
      onSelect={(_, i) => props.onSelect(i)}
      onKey={(k, _, i) => {
        // ⏩⏪ também: o controle do Fire TV não tem CH▲▼
        if (k !== 'chup' && k !== 'chdown' && !(isFireTv && (k === 'ff' || k === 'rw'))) return false;
        const to = props.seasonJump(k === 'chup' || k === 'ff' ? 1 : -1, i);
        if (to !== -1 && handle) handle.setIndex(to);
        return true;
      }}
      render={(c, f, i) => <WideCard item={c} focused={f} size={EPISODE} tag={i === props.playing ? t('player.nowPlaying') : undefined} />}
    />
  );
}

/** Linha da mini-grade: logo, número, nome, agora (com andamento) e a seguir. */
function MiniGuideRow(props: { row: () => ChannelRow; focused: () => boolean; playing: boolean }) {
  const now = () => Date.now() / 1000;
  const cur = () => props.row().programs.find((p) => p.start <= now() && p.stop > now());
  const next = () => props.row().programs.find((p) => p.start > now());
  return (
    <div class="mini-row" classList={{ 'is-focused': props.focused(), 'is-playing': props.playing }}>
      <Img class="mini-row__logo" src={props.row().logo} alt={props.row().name} />
      <div class="stack g4 grow" style={{ 'min-width': 0 }}>
        <span class="mini-row__name ellipsis">
          {props.row().num < 99999 ? props.row().num + ' · ' : ''}
          {props.row().name}
        </span>
        <span class="mini-row__now ellipsis">{cur() ? cur()!.title : t('live.noGuide')}</span>
        <Show when={cur()}>
          <ProgressBar value={(now() - cur()!.start) / (cur()!.stop - cur()!.start)} tone="live" height={3} />
        </Show>
        <Show when={props.focused() && next()}>
          <span class="mini-row__next ellipsis">
            {fmtTime(next()!.start)} · {next()!.title}
          </span>
        </Show>
      </div>
      <Show when={props.playing}>
        <Icon name="play" size={22} color="var(--ring)" />
      </Show>
    </div>
  );
}

/** "por"/"pt"/"pt-BR" → "pt". */
function langKey(code: string): string {
  const c = (code || '').toLowerCase();
  const map: Record<string, string> = { por: 'pt', pt: 'pt', eng: 'en', en: 'en', spa: 'es', es: 'es', fre: 'fr', fra: 'fr', fr: 'fr', ita: 'it', it: 'it', ger: 'de', deu: 'de', de: 'de', jpn: 'ja', ja: 'ja', kor: 'ko', ko: 'ko' };
  return map[c] || map[c.slice(0, 2)] || map[c.slice(0, 3)] || c;
}

function langLabel(code: string): string {
  const k = langKey(code);
  if (!k) return '';
  return ['pt', 'en', 'es', 'fr', 'it', 'de', 'ja', 'ko'].indexOf(k) !== -1 ? t(('lang.' + k) as MessageKey) : k.toUpperCase();
}
