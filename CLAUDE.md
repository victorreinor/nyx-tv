# CLAUDE.md — Nyx

Player de IPTV para **Samsung TV (Tizen)** e **Fire TV Stick** (ver "Fire TV"). Alvo principal: Tizen 6.0 → **Chromium 76**, 1920×1080, ARMv7, 2 GB, só controle remoto.
SolidJS + Vite (bundle IIFE) · dados num **Web Worker** · vídeo pelo **AVPlay** · sem backend.
Código, comentários e commits em **pt-BR**. Interface em PT-BR/EN/ES.

Leia nesta ordem quando precisar de contexto: este arquivo → `src/data/types.ts` → o arquivo da área que vai mexer.
Produto/visão: [README.md](README.md) · próximos passos: [ROADMAP.md](ROADMAP.md) · histórico: [CHANGELOG.md](CHANGELOG.md).

## Comandos

| Comando | Para quê |
|---|---|
| `bun run dev` | app em `localhost:5173` (proxy `/__proxy` para provedor sem CORS) |
| `bun run demo` | Xtream **fictício** em `localhost:8790` (usuário/senha `demo`) |
| `bun run check` | **rode antes de commitar**: tsc + testes + build + checagem Chrome 76 |
| `bun test` | testes puros (`tests/`) |
| `bun scripts/apk.ts [--report]` | APK do Fire TV em `.build/apk/nyx.apk` (SDK do Android + Java 17) |
| `./scripts/tv.sh [--seed] [--report]` | build → assina → instala → abre na TV (`TV_IP`, padrão 192.168.15.15) |
| `bun run report` | recebe logs/erros/memória da TV (build com `--report`) em `tools/.reports/nyx.jsonl` |
| `bun scripts/shot.ts <pasta> [teclas…]` | Chrome headless: aperta teclas e salva capturas (`URL`, `SHOT_PROFILE`, `WAIT_MS`) |
| `bun scripts/webos.ts [--install]` | pacote `.ipk` da **TV LG (webOS)** em `.build/webos/` (`--install` instala pelo `ares-install`). Guia: seção TV LG de `docs/INSTALAR.md` |
| `bun run release patch\|minor\|major` | sobe versão, escreve CHANGELOG, commit + tag (depois `git push --follow-tags`) |
| `bun run wgt` | `.build/release/nyx.wgt` **sem assinatura** (o que vai para o release do GitHub; o instalador de celular/PC assina para a TV de quem instala) + `.build/pages` (atualização sem cabo, mesmo build) |
| `bun tools/update-server.ts` | serve `.build/pages` (ou `PAGES_DIR`) em `:8791` para testar a atualização na TV (`UPDATE_URL=http://<mac>:8791/update/ ./scripts/tv.sh`) |

Teclas no navegador: setas, Enter=OK, Esc/Backspace=Voltar, F1–F4=vermelha/verde/amarela/azul, PageUp/Down=CH▲▼.

## LG (webOS)

Mesmo app, sem casca: toca pelo `<video>` (o caminho do Mac) e `isWebOS` (`VITE_PLATFORM=webos`, decidido no build) só liga Voltar=461, o salto nativo (`player.seek`) e o worker por `blob:` (`webos/shim/webos.js`). O `<video>` da LG não dispara `timeupdate`/`playing`/`waiting`: `attachVideoElement` (`engine.ts`) tem um relógio de 400 ms que lê o `currentTime` e supre esses eventos (sem ele a tela fica em "Carregando" com o vídeo tocando). O ponteiro do Magic Remote (clique) e a roda viram setas + OK em `webos/shim/webos.js`. **Atualização sem cabo:** canal próprio `.build/pages/webos/` (`scripts/pages-webos.ts`, publicado pelo `release.yml`; `shellHash('webos')` = `index.html`, `webos/appinfo.json`, `webos/shim`, `public/`, `src/boot`); mexeu na casca = reinstalar o `.ipk`. Testar: `UPDATE_URL=http://<mac>:8791/webos/ bun scripts/webos.ts --install` + versão nova no `package.json` sem commit + `UPDATE_URL=… bun scripts/pages-webos.ts` + `bun tools/update-server.ts` (testado na LG 50UT8050, webOS 25 / Chromium 120: baixa, aplica e volta de versão quebrada). Debug sem cabo: `ares-inspect --device lg --app app.nyx.tv` abre o DevTools remoto (CDP em `:9998`). Lista pré-cadastrada: `XC_HOST/XC_USER/XC_PASS` (e `TMDB_KEY`) no ambiente de `scripts/webos.ts`. Falta na LG: faixas de áudio/legenda e Smart Hub Preview. Não afeta Samsung nem Fire TV.

## Regras que não podem quebrar (quebrou = não funciona na TV)

1. **ES2019 apenas.** `tsconfig` usa `lib: ES2019` para barrar APIs novas (`replaceAll`, `.at()`, `Object.hasOwn`, `structuredClone`…). `scripts/check-compat.ts` reprova o bundle com sintaxe ES2020+.
2. **CSS do Chrome 76:** nada de flex `gap`, `inset`, `aspect-ratio`, `clamp()/min()/max()`, `:is/:where/:has`, `:focus-visible`, `backdrop-filter`. Espaço entre filhos = `.stack`/`.row` (grid + gap) ou margem. O check reprova parte disso.
3. **Bundle IIFE e script clássico** (o app abre via `file://`). Não use import dinâmico nem `type="module"` no build.
4. **A UI nunca recebe a lista inteira.** O worker responde páginas (`Page<T>`, cursor keyset). Listas na tela: sempre `Rail`/`VGrid` (virtualizadas).
5. **Nunca mande store/proxy do Solid para o worker** (`DataCloneError`). `client.call` já faz `unwrap`, então não passe objetos que contenham proxies aninhados por outros caminhos.
6. **Não meça layout em caminho quente** (`getBoundingClientRect` força reflow). Se precisar (ex.: retângulo da prévia), meça uma vez, depois de `requestAnimationFrame`. Tela escondida mede 0×0.
7. **Animação só com `transform`/`opacity`.** Sem desfoque, sem `box-shadow` grande. `will-change` só no elemento ativo (memória de vídeo é pouca).
8. **Todo texto visível passa por `t()`.** Chave nova vai em `src/app/i18n/pt-BR.ts` (fonte) **e** em `en.ts`/`es.ts` (o TypeScript acusa se faltar).
9. **Credenciais nunca no Git.** Só em `.env.local` (ignorado) ou no `localStorage` da TV. Capturas do README só com o servidor demo.
10. **Limpe o que criar:** timer, intervalo e listener sempre com `onCleanup`. Cache no worker sempre com limite (LRU).
11. **A casca só muda com motivo.** `src/boot/`, `index.html`, `tizen/config.xml` e `public/` não chegam pela atualização sem cabo. Mexeu neles, o hash da casca muda (`scripts/shell.ts`) e **toda TV precisa reinstalar o `.wgt`**. Asset novo (imagem, fonte) não vai em `public/`: embuta no bundle.

## Fire TV

Mesmo app web dentro de uma casca Android (`android/`): WebView transparente por cima do ExoPlayer. Testado no Fire TV Stick Lite (Fire OS 7, WebView 132, ~1 GB).

**Regra número um: o app da Samsung não muda por causa do Fire TV.** Todo comportamento só do Fire passa por `isFireTv` (`src/app/platform.ts`), que é decidido no **build** (`VITE_PLATFORM=fire`), e texto diferente usa a chave `nome.fire` no i18n. O APK é montado em `.build/apk/web`, nunca em `dist/`; o `wgt.ts` e o `pages.ts` falham se sobrar código do Fire TV (`assertSamsung`).

| Caminho | Responsabilidade |
|---|---|
| `android/shim/android.js` | finge o `webapis.avplay` da Samsung; `NyxWorkerUrl` (a WebView não inicia worker de `file://`) |
| `android/…/AvPlayer.java` | ExoPlayer: **um player para todos os vídeos** (só recria se o buffer mudar), teto de 48 MB |
| `android/…/MainActivity.java` | teclas do controle → códigos Samsung (☰ = 93 → `menu`), YouTube, sair |
| `src/ui/ActionsMenu.tsx` | o botão ☰ faz o papel das teclas coloridas |

- O `player.seek` é nativo só no Fire TV; reabrir o vídeo para saltar (como na Samsung) fazia o provedor mandar um clipe de manutenção.
- Método Java novo chamado pelo JS precisa de `@JavascriptInterface` (o `proguard-rules.pro` mantém os anotados).
- APK de produção, assinado com a chave de debug do Mac (`~/.android/debug.keystore`). **Perder essa chave obriga todo mundo a desinstalar** para atualizar.
- O ícone quadrado sobre cinza é do launcher da Amazon (não usa o `android:banner` de app de fora). O launcher também guarda o ícone antigo por um tempo.
- **Atualização sem cabo** (1.13.0 em diante): canal próprio em `.build/pages/fire/` (`scripts/pages-fire.ts`), publicado pelo mesmo `release.yml`; se falhar, o da Samsung sai assim mesmo. A casca do Fire (`shellHash('fire')`) é o manifesto, o Java, o shim, `src/boot`, `index.html` e `public/`: mexeu neles, precisa de APK novo (o app avisa em Configurações › Sobre).
- A volta de uma versão quebrada depende do `WebViewClient` da `MainActivity`: sem ele o `location.reload()` do carregador é ignorado e a tela fica preta. Não tire.
- Testar: `UPDATE_URL=http://<mac>:8791/fire/` no `apk.ts` e no `pages-fire.ts`, com `bun tools/update-server.ts`. Espere ~1 min antes de fechar o app: a WebView demora a gravar o `localStorage`.
- Teste no emulador (`nyx-fire`) antes do aparelho. O WebView do APK de produção não aceita inspeção: use capturas e `adb logcat` (tag `Nyx`).

### Gerar e publicar o APK

A maioria das versões **não** precisa de APK novo: o `release.yml` publica o canal do Fire TV e os aparelhos se atualizam sozinhos. Precisa de APK quando a casca muda (manifesto, Java, shim, `src/boot`, `index.html`, `public/`), e vale renovar para quem for instalar do zero.

1. Lance a versão normal antes (`bun run release …`), para o APK sair com o número certo do `package.json`.
2. `bun scripts/apk.ts` (SDK em `~/Library/Android/sdk`, Java 17). **Sem** `UPDATE_URL`: ela é só para teste e ficaria gravada no APK. Sai em `.build/apk/nyx.apk`.
3. Instale no aparelho e confira: `adb connect <ip>:5555` e `adb install -r .build/apk/nyx.apk` (mantém listas e favoritos; nunca desinstale para atualizar).
4. Publique: `gh release create fire-vX.Y.Z .build/apk/nyx.apk --latest=false --title "Nyx X.Y.Z para Fire TV" --notes "…"`. O `--latest=false` é obrigatório: os instaladores da Samsung baixam o `latest`.
5. Confira que o `latest` continua sendo o `vX.Y.Z` com o `nyx.wgt`: `gh release list`.

## Mapa

| Caminho | Responsabilidade |
|---|---|
| `src/data/types.ts` | contrato UI ↔ worker (comece por aqui) |
| `src/data/worker.ts` | **API do worker** (`api`): abrir lista, sincronizar, páginas, grade, busca, progresso, favoritos |
| `src/data/client.ts` | RPC tipado: `call('método', …)`, `latest()` (descarta respostas velhas), `onWorkerEvent` |
| `src/data/catalog.ts` | catálogo em memória: listas ordenadas (LRU), `page`, `guide`, `search`, `home`, capas com progresso |
| `src/data/xtream.ts` / `m3u.ts` | clientes e conversão para o modelo. Canais SD/HD/FHD/4K são agrupados em `groupChannels` |
| `src/data/epg.ts` | XMLTV por regex + limpeza de duplicatas/sobreposição, busca binária por janela |
| `src/data/health.ts` / `app/health.ts` / `screens/Status.tsx` | saúde da lista: classificação pura e testada + rede no worker · estado, histórico e textos · tela de diagnóstico |
| `src/data/normalize.ts` / `search.ts` / `paging.ts` | funções puras (busca ranqueada, keyset, qualidade, títulos) |
| `src/data/store.ts` / `user.ts` | IndexedDB em blocos de 4000 · favoritos, progresso, histórico |
| `src/app/focus.tsx` | **motor de foco** (ver abaixo) |
| `src/app/App.tsx` | casca: pilha de telas (montadas e escondidas), teclas, Voltar, boot, segundo plano |
| `src/boot/` | **carregador** (`boot.js`, vai no `.wgt`, nunca é atualizado) e `ota.ts` (qual versão abrir, puro e testado) |
| `src/app/previewFeed.ts` / `preview.ts` / `PreviewWatcher.tsx` | fileiras no ícone do Nyx (Smart Hub Preview): JSON puro e testado · envio ao serviço e clique · quando atualizar |
| `public/service/preview.js` | serviço do pacote que só repassa o JSON para a TV (casca: mudou = reinstalar) |
| `src/app/update.ts` / `UpdateWatcher.tsx` | atualização sem cabo do lado do app: confirma a versão, baixa a próxima, avisos |
| `scripts/pages.ts` / `shell.ts` | arquivos do GitHub Pages (`manifest.json` + `app.js` + `worker.js`) · hash da casca |
| `src/app/router.ts` | `go`/`back`/`replace`/`goSection`. Seções = itens do menu lateral |
| `src/app/settings.ts` / `state.ts` | preferências (localStorage) · `dataVersion`, sync, toast |
| `src/player/engine.ts` | **motor de vídeo único** (AVPlay/`<video>`), retângulo de exibição, prévia ao vivo |
| `src/player/quality.ts` | escolha de qualidade + `StallMonitor` (troca automática). Puro, testado |
| `src/screens/*` | uma tela por arquivo |
| `src/ui/*` | design system: `tokens.css`, `components.css`, `screens.css`, `Rail`, `VGrid`, `controls`, `cards`, `overlays`, `Keyboard` |
| `site/` + `scripts/site.ts` | página do projeto na raiz do GitHub Pages (pt-BR e `/en/`), gerada no release junto com a atualização. CSS moderno (não roda na TV). Ver antes: `bun scripts/site.ts` → `.build/site`. `/instalar/` e `/en/install/` saem de `docs/INSTALAR.md` e `INSTALL.md`. APK novo do Fire TV = trocar `APK` no `site.ts` e o link nos dois guias (o teste cobra). O `nyx.ipk` da LG sai no release (`release.yml`) e o site/guias linkam `releases/latest/download/nyx.ipk` |
| `tools/diag/` | app de diagnóstico que mediu a TV (base das decisões) |
| `tools/demo-server.ts` | Xtream fictício |
| `tizen/config.xml` | manifesto (privilégios, id `NyxTvApp01.Nyx`). A versão é sobrescrita pelo `package.json` no deploy |

## Modelos mentais

**Dados.** Abrir lista → worker lê o snapshot do IndexedDB (~0,3 s) → UI pronta → se estiver velho (catálogo > 12 h, grade > 6 h), sincroniza em segundo plano e emite `updated` → `dataVersion` muda → telas recarregam. Cursor keyset = `[valorDeOrdenação, id]`. A página seguinte continua certa mesmo se o catálogo mudar.

**Foco (`src/app/focus.tsx`).** Árvore de `FocusZone` (axis `row`/`col`) com folhas `useList` (axis `row`/`col`/`grid`, N itens).
- As setas andam por índice dentro da lista. Na borda, sobem para a zona pai e entram na zona vizinha (que lembra o último filho).
- `useList` registra na zona **do contexto onde é chamado**. Se a lista é desenhada dentro de um `<FocusZone>`, crie-a num componente filho renderizado dentro dele. Senão a navegação entre irmãos quebra (bug já visto 2×).
- Tela nova sem dados: `focusZone` fica "pendente" e foca quando a primeira lista ganhar itens (escolhe pela ordem do DOM).
- Teclas: `pushKeyHandler` (camadas por cima, ex. player) → `onKey` da lista ativa → Enter/`onSelect` → setas → `onKey` das zonas → `App` (Voltar).
- Voltar numa seção: conteúdo → menu → Início → sair (2×). Grade/Filmes/Séries interceptam antes (grade: agora → categorias).
- `wrap` na lista em grade = ◀ ▶ passam de fileira (teclado da busca, condicional).

**Vídeo.** `player` (`src/player/engine.ts`) é singleton, e a camada `<object type="application/avplayer">` fica fixa no `App` (`VideoLayer`), **sempre em tela cheia**. Sair do player ou o app ir para segundo plano chama `stop()` (libera a conexão; a conta tem 2).

**Player.** Teclas do canal: OK/◀ = mini-grade (`miniGuide` no worker), CH▲▼ = troca com debounce, amarela = painel de opções (qualidade, áudio, legenda, proporção da tela, timer). A proporção (`settings.aspect` → `player.setAspect`, `setDisplayMethod` do AVPlay) vale para todos os vídeos. Faixas via `player.tracks()/selectAudio/selectText`: a legenda embutida chega por `onSubtitle` e o app desenha. O áudio no idioma do app é escolhido sozinho (`autoAudio`). Timer: `src/player/sleep.ts` + `app/SleepWatcher.tsx` (avisa 60 s antes, depois para o vídeo e fecha o app). O player cede as teclas quando há camada isolada aberta (`trapCount()`). Progresso: a cada 5 s e ao sair, via `app/progress.ts`, que também guarda o último no `localStorage` (síncrono, sobrevive ao app ser fechado por outro app) e devolve ao worker ao abrir a lista. Começado = 30 s ou 3% (`isStarted`). **Próximo episódio:** o botão aparece em `nextEpisodeAt`; apertar OK nele grava quanto faltava (`app/nextEpisodeStore.ts`, `localStorage` `nyx.nextEp`, últimas 5 por série, 60 séries). Com 2 ou mais toques a mediana vira o padrão da série e a barra enche no botão por `AUTO_NEXT_S` (4 s) terminando nesse ponto, e então passa sozinho (`player/nextEpisode.ts`, puro e testado; `settings.autoNext`). OK na barra passa na hora sem aprender; Voltar cancela só aquele episódio; pausa, painel, mini-grade e salto param a barra. Ao chegar a 100% o aviso de 8 s vale também na virada de temporada; no último episódio o player fecha e volta à tela de onde veio. Depois de sair, nada assíncrono do player pode abrir vídeo (`disposed`).

**TMDB (`src/data/tmdb.ts`, opcional).** Só complementa e NUNCA lança erro: timeout de 4 s, no máximo 2 consultas simultâneas, cache no IndexedDB (30 dias para resposta, 1 dia para falha). Filmes usam o `tmdb_id` do `get_vod_info`; séries buscam por nome e, sem resultado, por nome exato sem o ano (o ano das séries no provedor costuma vir errado). As telas abrem com o provedor e aplicam o TMDB quando chega (`tmdbMovieView`/`tmdbSeriesView`/`tmdbSeasonView`). "Semelhantes que você tem" = recomendações do TMDB casadas por título e ano com o catálogo (`matchRecommendations`). Chave: `settings.tmdbKey` (Configurações › TMDB) ou `TMDB_KEY` no `.env.local` com `--seed`. O trailer abre o app do YouTube (`app/youtube.ts`, privilégio `application.launch`).

**Atualização sem cabo (`src/boot/`).** O `index.html` chama o `boot.js`, não o `app.js`. O carregador lê `nyx.ota` no `localStorage` e escolhe: versão nova (`next`, 1 chance), a confirmada (`cur`) ou o `app.js` do pacote. A versão baixada roda como script inline e o worker vem de `blob:` (`NyxBoot.workerUrl`; mesmo IndexedDB, testado na TV). O app chama `NyxBoot.started()` logo depois do `render` (se não chamar, volta na hora) e `ok()` 3 s depois de abrir (sem isso em 30 s, volta). O `UpdateWatcher` procura 1 min depois de abrir e a cada 6 h, confere tamanho e SHA-256 e entrega para `NyxBoot.stage`. A versão entra na próxima abertura ou ao voltar de 30 min em segundo plano. `manifest.shell` diferente da casca instalada = "reinstale pelo celular/PC" em Configurações › Sobre. Sem `NyxBoot` (`bun run dev`) tudo isso fica desligado.

**Atalhos no ícone (Smart Hub Preview).** O app monta o JSON (`buildPreviewFeed`: continuar assistindo, novos episódios, canais favoritos/recentes) e chama o serviço `NyxTvApp01.preview` com app-control `pick`, dado `preview`. O serviço só chama `webapis.preview.setPreviewData` e fecha. Quando a TV o chama sozinha (a cada ~10 min), não vem JSON e ele fecha sem mexer. Atualiza 5 s depois de abrir, ao sair do player, com `dataVersion` e ao ir para segundo plano, e só se o JSON mudou (`nyx.preview` no `localStorage`). O clique chega como `eden_resume` com `PAYLOAD` = `{"values": action_data}`: na abertura (app fechado) ou pelo evento `appcontrol` (app em segundo plano, sem recarregar). `openPreviewAction` continua o vídeo, abre a série ou o canal.

**Categoria do canal no player.** `media.category` = a do Ao vivo, `fav` ou `auto` (atalho, busca, lembrete, recentes). O worker resolve com `liveCategory` (`auto` ou canal fora da categoria = o grupo do próprio canal), e o player fixa o resultado ao abrir para a mini-grade e o CH▲▼ não trocarem de grupo ao zapear.

**Lembretes e novos episódios.** Lembretes ficam em `settings.reminders` (main thread); `app/ReminderWatcher.tsx` avisa 1 min antes, em qualquer tela. "Novo ep.": `UserStore.seriesBaseline` (abriu/favoritou/assistiu) comparado com `series.added` (last_modified do provedor) diz quais conferir; `verifyNewEpisodes` compara os episódios e grava quando achou (`at`). O selo (cards, Início, Smart Hub) dura 24 h (`NEW_EP_TTL`) ou até começar um dos episódios novos, **mesmo abrindo a série**; abrir (`markSeriesSeen`) só muda a referência da próxima conferência.

**Saúde da lista.** Ao abrir, o `App` lê o cache e testa a lista em paralelo (`checkHealth`: login + categorias, 6 s no máximo, não gasta conexão). Falhou (servidor, catálogo ou conta) = tela `status` com motivo, histórico e nova tentativa a cada 30 s; segue sozinho quando volta. Aviso (vence em ≤ 3 dias, todas as telas em uso) = toast e segue. O teste completo (Configurações › Listas › Diagnóstico, ou verde no erro do player) também lê o começo de 2 canais (a pior qualidade) e dos 3 filmes mais novos (`catalog.healthSamples`; passa se algum abrir) e da grade: **gasta uma conexão por alguns segundos**, por isso nunca roda ao abrir nem com o player tocando. Erro no player e na sincronização refaz o teste rápido para dizer se é o servidor ou só aquele vídeo. Histórico em `nyx:health` (20 últimas); `[saúde]` vai para o relatório.

**Qualidade automática.** O provedor entrega cada qualidade como stream separado. `pickStart` escolhe por onde começar (salvo do canal > preferência > melhor abaixo). O `StallMonitor` decide quando trocar (não abriu em 9 s, 3 travadas por minuto ou 7 s carregando), e `nextFallback` desce primeiro e só depois sobe. A qualidade que desceu sozinha vale 10 min por canal (`liveLearned`; depois o Automático volta a abrir em FHD). Tocando 3 min sem travar, sobe um nível (`upgradeTarget`, nunca acima do alvo); se a subida travar, a espera dobra (3 → 6 → 12 min) e na 3ª falha desiste no canal (`upgradeDelay`). Não sobe com painel ou mini-grade abertos.

## Receitas

- **Tela nova:** `src/screens/X.tsx`, rota em `router.ts` (`Route`), `case` em `renderRoute` (`App.tsx`), CSS em `ui/screens.css`, textos nas 3 línguas.
- **Consulta nova no worker:** método em `api` (`worker.ts`), lógica em `catalog.ts` se mexe no catálogo. A UI chama `call('método', …)` (já tipado). Teste puro em `tests/` se tiver regra.
- **Configuração nova:** campo + padrão em `settings.ts`, painel em `screens/Settings.tsx`, textos.
- **Componente visual:** em `src/ui/`, só visual. O foco vem de quem usa (`focused` / `useList`). Cores e medidas dos tokens de `tokens.css`.
- **Lançar versão:** `bun run check` → commit → `bun run release patch|minor|major` → `git push --follow-tags`. A tag dispara `.github/workflows/release.yml`, que cria o release com o `nyx.wgt` (é de lá que Apps2Samsung/TV Installer baixam) e publica no GitHub Pages (as TVs se atualizam sozinhas). Nunca anexe o `.wgt` do `tv.sh`: ele leva o seu certificado. Se a casca mudou (regra 11), diga no CHANGELOG que precisa reinstalar.

## Testar

- Lógica pura: `bun test` (agrupamento, grade, busca, keyset, M3U, qualidade).
- Tela: `bun run demo` + `bun run dev`, depois `bun scripts/shot.ts`. Olhe as capturas.
- TV: `./scripts/tv.sh --seed --report` + `bun run report`. Erros, `console.*` e memória chegam em `tools/.reports/nyx.jsonl`. O Web Inspector da TV não responde via `sdb shell 0 debug`, então não perca tempo com ele.
- Recuperação do player na TV sem mexer na rede: no build `--report`, a tecla **vermelha** no player simula falha de abertura (1º toque = as próximas 3 aberturas falham e depois voltam; 2º toque seguido = nenhuma abre). O OK na tela de erro zera a simulação. Os logs `[player]` mostram outro formato → reconectando 1/3, 2/3, 3/3 → tocando (ou desistiu). O gancho (`testHooks` em `player/engine.ts`) só existe com `VITE_REPORT_URL`; o release não o leva. A política (fim falso, esperas, classificação do erro) está em `player/recovery.ts`, com testes.
- O Chrome do Mac não toca stream TS ao vivo. Player e prévia só se valida na TV.
- Atualização sem cabo: instale com `UPDATE_URL=http://<mac>:8791/update/ ./scripts/tv.sh --report`, suba a versão no `package.json` **sem commit**, `bun run build && bun scripts/pages.ts`, rode `bun tools/update-server.ts` e volte a versão. A TV baixa em 1 min (`boot X baixada` no relatório depois de reabrir). Para testar a volta, publique uma versão cujo `app.js` lança erro.

## Pegadinhas já resolvidas (não reintroduza)

- `.wgt` com espaço no nome falha ao instalar na TV (`tv.sh` renomeia para `nyx.wgt`).
- Plugin que tira `type="module"` só pode rodar no **build** (no dev quebra o import).
- `createMemo`/`createEffect` rodam na hora da criação: não use uma função `const` declarada depois deles. Leitura de relógio dentro de efeito que não deve repetir: use `untrack`.
- O AVPlay confirma o `seekTo` antes de voltar a tocar. O "carregando" segue até o tempo avançar depois do salto.
- Episódio grande pode levar mais de 9 s para abrir: VOD espera 25 s e tenta de novo 1× sozinho.
- **Retomada na LG:** definir `currentTime` antes de o `<video>` carregar é a causa provável do "media error 4" ao continuar (visto em foto da TV e reproduzido só em simulação; falta medir na LG). O salto só é pedido com o vídeo andando (`resuming` em `engine.ts`). Nos três aparelhos: se nem repetindo abre no ponto, abre do começo com aviso e **não grava progresso no 1º minuto** (`resumeLost`), para não apagar o ponto salvo.
- O mesmo erro de abertura chega por evento **e** pela promessa do `open`: só o primeiro conta (`failed` em `engine.ts`), senão uma falha gasta duas repetições.
- Filme/episódio que não abre: o Player fecha o vídeo e testa o próprio arquivo (`videoHealth`) para dizer se é o servidor ou a TV. Abertura sem resposta em 90 s só repete se o servidor entregar o arquivo ao teste.
- O Vite 8 embute o CSS no `app.js` (não existe `.css` separado no build). E escreve strings com crase (`` `1.3.0` ``), não aspas.
- A versão baixada roda como script inline: `document.currentScript.src` é vazio, então URL relativa (fontes) resolve pelo `index.html`, que está no pacote. Por isso asset novo não chega pela atualização.
- `tizen.systeminfo.getCapability('http://tizen.org/feature/web.service')` diz **falso** na UN50AU7700 e o serviço do preview funciona. Não use como bloqueio.
- **Vídeo em janela pequena (prévia/PIP) não funciona na UN50AU7700 / Tizen 6.** O AVPlay fica em PLAYING, com o tempo andando e o retângulo certo, e mesmo assim a área fica preta. Já foram tentados: `setDisplayRect` tocando, reabrir com o retângulo antes do `prepare`, `<object>` encolhido ou em tela cheia, e página transparente com furo. Foi removido na 1.0.1. Não tente de novo sem um modelo diferente para testar.
