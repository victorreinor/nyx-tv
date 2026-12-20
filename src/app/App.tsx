// Casca do app: menu lateral, pilha de telas, teclas e inicialização.
import { createEffect, createSignal, ErrorBoundary, For, type JSX, on, onCleanup, onMount, Show } from 'solid-js';
import { Spinner } from '../ui/primitives';
import { Toast } from '../ui/overlays';
import { focusSidebar, isSidebarActive, Sidebar } from './Sidebar';
import { SleepWatcher } from './SleepWatcher';
import { ReminderWatcher } from './ReminderWatcher';
import { UpdateWatcher } from './UpdateWatcher';
import { PreviewWatcher } from './PreviewWatcher';
import { VideoLayer } from '../player/VideoLayer';
import { player } from '../player/engine';
import { ActionsMenu, visibleActions } from '../ui/ActionsMenu';
import type { OptionItem } from '../ui/controls';
import { clearFocus, dispatchKey, FocusZone, focusZone, type Zone } from './focus';
import { t } from './i18n';
import { exitApp, keyName, registerTizenKeys } from './keys';
import { back, goSection, isSection, type Route, reset, stack, top } from './router';
import { activePlaylist, newId, setSetting, settings, upsertPlaylist } from './settings';
import { call } from '../data/client';
import { openActive, toast } from './state';
import { Home } from '../screens/Home';
import { Live } from '../screens/Live';
import { Browse } from '../screens/Browse';
import { MovieDetail } from '../screens/MovieDetail';
import { ShowDetail } from '../screens/ShowDetail';
import { Player } from '../screens/Player';
import { Search } from '../screens/Search';
import { Favorites } from '../screens/Favorites';
import { Settings } from '../screens/Settings';
import { PlaylistForm } from '../screens/PlaylistForm';
import { SyncScreen, Welcome } from '../screens/Onboarding';
import { Status } from '../screens/Status';
import { checkHealth, healthMessage } from './health';

const STALE_KEY_MS = 1500;

function renderRoute(r: Route): JSX.Element {
  switch (r.name) {
    case 'home': return <Home />;
    case 'live': return <Live />;
    case 'movies': return <Browse kind="movie" />;
    case 'series': return <Browse kind="series" />;
    case 'search': return <Search />;
    case 'favorites': return <Favorites />;
    case 'settings': return <Settings />;
    case 'movie': return <MovieDetail id={r.id} />;
    case 'show': return <ShowDetail id={r.id} />;
    case 'player': return <Player media={r.media} />;
    case 'welcome': return <Welcome />;
    case 'sync': return <SyncScreen />;
    case 'playlistForm': return <PlaylistForm id={r.id} />;
    case 'status': return <Status boot={r.boot} hasData={r.hasData} />;
  }
}

/** Em desenvolvimento, `./scripts/tv.sh --seed` injeta a lista do .env.local para não digitar na TV. */
function seedPlaylist() {
  const env = import.meta.env;
  if (env.VITE_SEED_TMDB && !settings.tmdbKey) setSetting('tmdbKey', env.VITE_SEED_TMDB);
  if (activePlaylist() || !env.VITE_SEED_HOST) return;
  upsertPlaylist({ id: newId(), name: env.VITE_SEED_NAME || 'Lista', type: 'xtream', host: env.VITE_SEED_HOST, username: env.VITE_SEED_USER, password: env.VITE_SEED_PASS });
}

export function App() {
  const [booted, setBooted] = createSignal(false);
  const [actions, setActions] = createSignal<OptionItem[]>([]);
  const zones = new Map<Route, Zone>();
  let lastBack = 0;
  let lastArrow = 0;

  const onKeyDown = (e: KeyboardEvent) => {
    const el = document.activeElement as HTMLElement | null;
    if (el && el.tagName === 'INPUT') {
      // teclado nativo da TV aberto: OK/Concluir/Cancelar/Voltar fecham e devolvem o controle
      if ([13, 65376, 65385, 10009, 27].indexOf(e.keyCode) !== -1) {
        el.blur();
        e.preventDefault();
      }
      return;
    }
    const k = keyName(e);
    if (!k) return;
    e.preventDefault();
    // TV ficou presa (AVPlay fechando, render pesado): as teclas apertadas nesse meio-tempo chegam
    // todas juntas depois. Voltar repetido levaria ao "sair do app"; descarta o que ficou velho.
    if (e.timeStamp > 0 && performance.now() - e.timeStamp > STALE_KEY_MS) return;
    const arrow = k === 'up' || k === 'down' || k === 'left' || k === 'right';
    if (arrow && e.repeat) {
      // segurar a seta não pode atropelar a renderização da TV
      const now = Date.now();
      if (now - lastArrow < 70) return;
      lastArrow = now;
    }
    if (dispatchKey(k)) return;
    if (k === 'menu') return void setActions(visibleActions());
    if (k !== 'back') return;
    // seção: conteúdo → menu → Início → sair
    if (isSection(top()) && !isSidebarActive() && focusSidebar()) return;
    if (back()) return;
    if (top().name !== 'home' && isSection(top())) return goSection('home');
    if (Date.now() - lastBack < 2000) return exitApp();
    lastBack = Date.now();
    toast(t('toast.exit'));
  };

  // App foi para segundo plano (botão Home, outro app): fecha o vídeo e libera a conexão.
  const onVisibility = () => {
    if (!document.hidden) return;
    if (top().name === 'player') back();
    player.stop();
  };

  onMount(async () => {
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('visibilitychange', onVisibility);
    registerTizenKeys();
    seedPlaylist();
    if (!activePlaylist()) reset({ name: 'welcome' });
    else {
      // cache e teste da lista em paralelo: com a lista de pé, o teste leva ~0,5 s; fora do ar, no máximo 6 s
      const [hasData, report] = await Promise.all([
        openActive().catch((err) => {
          console.error('abrir lista falhou', err);
          return false;
        }),
        checkHealth(false),
      ]);
      if (report && report.state === 'fail') reset({ name: 'status', boot: true, hasData });
      else {
        reset({ name: hasData ? 'home' : 'sync' });
        // aviso que não impede de assistir: vence em breve ou todas as telas em uso
        if (report && report.state === 'warn') setTimeout(() => toast(healthMessage(report).title, 6000), 1500);
      }
    }
    setBooted(true);
  });
  onCleanup(() => {
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('visibilitychange', onVisibility);
  });

  // Trocou de tela: o foco vai para a tela do topo (onde ela estava, se já existia).
  createEffect(
    on(stack, () => {
      clearFocus();
      const r = top();
      // tela cheia: a página fica transparente e o vídeo (camada de baixo) aparece
      document.documentElement.classList.toggle('is-playing', r.name === 'player');
      document.body.classList.toggle('is-playing', r.name === 'player');
      queueMicrotask(() => {
        const z = zones.get(r);
        if (z) focusZone(z);
      });
    }),
  );

  // TMDB: liga/desliga e troca idioma conforme as preferências
  createEffect(() => call('setTmdb', settings.tmdbEnabled ? settings.tmdbKey : '', settings.locale));

  const showSidebar = () => isSection(top());

  return (
    <Show when={booted()} fallback={<Splash />}>
      <VideoLayer />
      <Sidebar enabled={showSidebar} />
      <FocusZone axis="col" class="screens" classList={{ 'screens--rail': showSidebar() }}>
        <For each={stack()}>
          {(r, i) => {
            const isTop = () => i() === stack().length - 1;
            onCleanup(() => zones.delete(r));
            return (
              <FocusZone axis="col" enabled={isTop} ref={(z) => zones.set(r, z)} class="screen" classList={{ hidden: !isTop() }}>
                <ErrorBoundary fallback={(err) => <ScreenError err={err} />}>{renderRoute(r)}</ErrorBoundary>
              </FocusZone>
            );
          }}
        </For>
      </FocusZone>
      <SleepWatcher />
      <ReminderWatcher />
      <UpdateWatcher />
      <PreviewWatcher />
      <Show when={actions().length}>
        <ActionsMenu actions={actions()} onClose={() => setActions([])} />
      </Show>
      <Toast />
    </Show>
  );
}

/** Uma tela quebrou ao desenhar: mostra aviso e deixa o Voltar funcionar, em vez de tela em branco. */
function ScreenError(props: { err: unknown }) {
  console.error('[tela] erro ao desenhar', props.err instanceof Error ? props.err.stack || props.err.message : String(props.err));
  return (
    <div class="fill" style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'center' }}>
      <div class="stack g16" style={{ 'justify-items': 'center' }}>
        <span class="t-section">{t('error.screen')}</span>
        <span class="t-body c-2">{t('error.screenHint')}</span>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div class="fill" style={{ display: 'flex', 'align-items': 'center', 'justify-content': 'center' }}>
      <div class="stack g24" style={{ 'justify-items': 'center' }}>
        <Spinner size={64} />
        <Show when={activePlaylist()}>
          <span class="t-body c-2">{t('health.checking')}</span>
        </Show>
      </div>
    </div>
  );
}
