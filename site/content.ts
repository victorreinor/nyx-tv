// Textos do site (nyx-tv no GitHub Pages). Só afirme o que o app faz: ver README e docs/INSTALAR.md.

export interface Copy {
  lang: 'pt-BR' | 'en';
  img: 'pt' | 'en';
  title: string;
  description: string;
  skip: string;
  nav: { screens: string; features: string; install: string; faq: string };
  other: string;
  h1: [string, string];
  lead: string;
  install: string;
  see: string;
  facts: string[];
  screensTitle: string;
  screensSub: string;
  screensLabel: string;
  hint: string;
  shots: { id: string; tab: string; alt: string; caption: string }[];
  featuresTitle: string;
  featuresSub: string;
  features: { title: string; text: string; wide?: 6 | 8; now?: boolean; chips?: string[] }[];
  installTitle: string;
  installSub: string;
  samsung: { title: string; needs: string; steps: string[]; guide: string; download: string };
  lg: { title: string; needs: string; steps: string[]; after: string; guide: string; download: string };
  fire: { title: string; needs: string; steps: string[]; after: string; guide: string };
  copy: string;
  copied: string;
  keysTitle: string;
  keysSub: string;
  keys: [string, string][];
  faqTitle: string;
  faq: [string, string][];
  lastTitle: string;
  lastSub: string;
  source: string;
  legal: string;
  trademarks: string;
  ogAlt: string;
  /** página do guia de instalação; o corpo vem de docs/ */
  guide: { title: string; description: string; h1: string; lead: string };
}

export const pt: Copy = {
  lang: 'pt-BR',
  img: 'pt',
  title: 'Nyx: player IPTV e M3U grátis para TV Samsung, LG e Fire TV',
  description: 'Player IPTV grátis e de código aberto para TV Samsung (Tizen), LG (webOS) e Fire TV Stick. Lista M3U ou Xtream Codes, guia de programação e continuar assistindo.',
  skip: 'Ir para o conteúdo',
  nav: { screens: 'Telas', features: 'Recursos', install: 'Instalar', faq: 'Dúvidas' },
  other: 'English',
  h1: ['Player IPTV para TV\u00a0Samsung, LG e Fire\u00a0TV\u00a0Stick,', 'feito para a noite.'],
  lead: 'Abra a sua lista M3U ou Xtream Codes com guia de programação, busca rápida e continuar assistindo. Grátis, sem anúncios e de código aberto.',
  install: 'Instalar na minha TV',
  see: 'Ver as telas',
  facts: ['Grátis e sem cadastro', 'Atualiza sozinho', 'Não vem com canais: você usa a sua lista'],
  screensTitle: 'Feito para ver a 3 metros, do sofá',
  screensSub: 'Fundo escuro que não dá clarão e um foco que você enxerga de longe. Tudo navegável só com o controle remoto.',
  screensLabel: 'Telas do Nyx',
  hint: 'Use ▲ ▼ no teclado, como no controle.',
  shots: [
    { id: 'inicio', tab: 'Início', alt: 'Tela inicial do player IPTV Nyx com destaque e filmes adicionados', caption: 'Início: destaques e o que entrou de novo na sua lista.' },
    { id: 'ao-vivo', tab: 'Ao vivo', alt: 'Guia de programação (EPG) de canais ao vivo no Nyx', caption: 'Ao vivo: guia de programação com a linha do agora e filtro por categoria.' },
    { id: 'filmes', tab: 'Filmes', alt: 'Catálogo de filmes em capas no Nyx', caption: 'Filmes: capas, categorias, favoritos e o que você já começou.' },
    { id: 'series', tab: 'Séries', alt: 'Catálogo de séries no Nyx', caption: 'Séries: volta no episódio e no segundo em que você parou.' },
    { id: 'busca', tab: 'Busca', alt: 'Busca com teclado na tela encontrando filmes e séries no Nyx', caption: 'Busca: canais, filmes e séries enquanto você digita, sem ligar para acentos.' },
  ],
  featuresTitle: 'O que o Nyx faz com a sua lista',
  featuresSub: 'Uma lista M3U crua vira um aplicativo de TV.',
  features: [
    { title: 'Guia de programação (EPG)', text: 'Grade com até 8 dias, conforme o que o seu provedor enviar. Ande no tempo com ◀ ▶ e peça um lembrete 1 minuto antes de o programa começar.', wide: 8, now: true },
    { title: 'Um canal, várias qualidades', text: 'As versões repetidas viram um canal só. Se travar, o Nyx baixa a qualidade sozinho.', chips: ['4K', 'FHD', 'HD', 'SD'] },
    { title: 'Continuar assistindo', text: 'Filmes e episódios voltam no segundo exato, com botão de próximo episódio e aviso de episódio novo.' },
    { title: 'Busca instantânea', text: 'Feita para catálogos grandes: dezenas de milhares de títulos respondem em milissegundos.' },
    { title: 'Áudio, legenda e timer', text: 'Escolha a faixa de áudio e a legenda (Samsung e Fire TV), ajuste a proporção da imagem e programe a TV para parar em 15 a 90 minutos.' },
    { title: 'Leve em TV de entrada', text: 'Abre do cache em menos de 1 segundo numa Samsung de 2021 com 2 GB de memória.', wide: 6 },
    { title: 'Sua lista fica no aparelho', text: 'Não há servidor do Nyx nem conta para criar. Endereço, usuário e senha ficam na sua TV, e o vídeo vem direto do seu provedor. Categorias adultas ficam escondidas atrás de um PIN.', wide: 6 },
    { title: 'Detalhes com TMDB (opcional)', text: 'Com uma chave gratuita: sinopse, elenco, classificação, trailer e sugestões que existem na sua lista.', wide: 8 },
    { title: 'Três idiomas', text: 'Português do Brasil, inglês e espanhol.' },
  ],
  installTitle: 'Como instalar o Nyx',
  installSub: 'Você instala uma vez. Depois as versões novas chegam sozinhas pela internet.',
  samsung: {
    title: 'TV Samsung (Tizen)',
    needs: 'TV de 2021 em diante (Tizen 6.0+) e um celular Android ou computador no mesmo Wi‑Fi. Em TVs de 2023 em diante, uma conta Samsung gratuita.',
    steps: [
      'Instale o <a href="https://github.com/Apps2Samsung/Apps2Samsung">Apps2Samsung</a> no celular ou no computador e anote o IP dele.',
      'Na TV, abra <kbd>Apps</kbd>, digite <kbd>12345</kbd>, ligue o <b>Modo desenvolvedor</b>, informe esse IP e reinicie a TV.',
      'No Apps2Samsung, escolha a TV, procure <b>Nyx</b> em <i>IPTV &amp; Live TV</i> e toque em <b>Instalar</b>.',
    ],
    guide: 'Passo a passo completo e problemas comuns',
    download: 'Baixar o nyx.wgt',
  },
  lg: {
    title: 'TV LG (webOS)',
    needs: 'TV LG de 2020 em diante (webOS 5+) e um computador no mesmo Wi‑Fi com o Node.js instalado. Testado numa LG com webOS 25.',
    steps: [
      'Crie uma conta grátis em <a href="https://webostv.developer.lge.com">webostv.developer.lge.com</a> e, na TV, instale o app <b>Developer Mode</b> pela LG Content Store.',
      'No Developer Mode, entre com a conta e ligue <b>Dev Mode Status</b> e <b>Key Server</b>. Anote o IP e a passphrase que aparecem.',
      'No computador, baixe o <b>nyx.ipk</b> e instale com os comandos do passo a passo.',
    ],
    after: 'O Modo Desenvolvedor expira: abra o app Developer Mode de vez em quando e toque em <b>Extend Session Time</b>.',
    guide: 'Passo a passo completo e problemas comuns',
    download: 'Baixar o nyx.ipk',
  },
  fire: {
    title: 'Fire TV Stick',
    needs: 'Aparelhos com Fire OS. Testado no Fire TV Stick Lite (Fire OS 7). Os modelos com Vega OS não instalam APK.',
    steps: [
      'Na loja da Amazon, instale o app <b>Downloader</b>.',
      'Em <kbd>Configurações</kbd> → <kbd>Minha Fire TV</kbd> → <kbd>Opções do desenvolvedor</kbd>, libere <b>apps desconhecidos</b> para o Downloader.',
      'No Downloader, digite o endereço abaixo e toque em <b>Instalar</b>.',
    ],
    after: 'Se as opções do desenvolvedor não aparecerem, clique 7 vezes no nome do aparelho em Minha Fire TV → Sobre.',
    guide: 'Passo a passo do Fire TV',
  },
  copy: 'Copiar',
  copied: 'Copiado',
  keysTitle: 'Tudo no controle remoto',
  keysSub: 'As teclas coloridas (Samsung e LG) são atalhos. No Fire TV, o botão ☰ abre as mesmas ações.',
  keys: [
    ['Vermelha', 'Na grade, volta para o que está passando agora.'],
    ['Verde', 'Abre as categorias de canais.'],
    ['Amarela', 'Cria um lembrete. No player, abre qualidade, áudio e legenda.'],
    ['Azul', 'Coloca nos favoritos.'],
  ],
  faqTitle: 'Dúvidas frequentes',
  faq: [
    ['O Nyx vem com canais, filmes ou lista IPTV?', 'Não. O Nyx é só o player: ele não fornece, hospeda nem vende conteúdo. Você usa uma lista que tem o direito de assistir.'],
    ['É um player de M3U?', 'Sim. Aceita lista M3U por endereço e acesso Xtream Codes (servidor, usuário e senha), com guia de programação XMLTV.'],
    ['É grátis?', 'Sim, sem plano pago e sem anúncios. O código é aberto, sob a licença MIT.'],
    ['Funciona em quais TVs?', 'Smart TVs Samsung com Tizen 6.0 ou mais novo (2021 em diante), TVs LG com webOS 5 ou mais novo (2020 em diante, testado numa LG com webOS 25) e Fire TV Stick com Fire OS. Não há versão para Roku, Apple TV ou para os Fire TV com Vega OS.'],
    ['Por que ele não está na loja da Samsung nem da LG?', 'O Nyx é um projeto independente e é instalado pelo Modo Desenvolvedor da própria TV: na Samsung com um instalador gratuito da comunidade, na LG com as ferramentas de desenvolvedor da LG.'],
    ['Preciso reinstalar a cada versão?', 'Não, em quase todas. O Nyx baixa a versão nova, confere o arquivo e usa na próxima abertura. Quando uma mudança pede reinstalação, ele avisa em Configurações › Sobre.'],
    ['Minha senha é enviada para algum lugar?', 'Ela vai só para o provedor da sua lista, para o Nyx entrar nele. O Nyx não tem servidor próprio; fora o seu provedor, ele consulta o GitHub para atualizar e, se você configurar, o TMDB.'],
  ],
  lastTitle: 'A sua lista merece um player melhor',
  lastSub: 'Instale em poucos minutos e continue de onde parou.',
  source: 'Código no GitHub',
  legal: 'O Nyx é um player de mídia. Não fornece, hospeda, indexa nem vende canais, filmes, séries ou listas. Use apenas conteúdo que você tem direito de assistir. As telas mostram um servidor de demonstração com títulos fictícios.',
  trademarks: 'Projeto independente, sem vínculo com Samsung, LG ou Amazon. Samsung, Tizen, LG, webOS e Fire TV são marcas dos seus donos.',
  ogAlt: 'Nyx, player IPTV para TV Samsung, LG e Fire TV Stick',
  guide: {
    title: 'Como instalar IPTV na TV Samsung, LG e Fire TV Stick | Nyx',
    description: 'Passo a passo para instalar o Nyx, player IPTV grátis, na TV Samsung (Tizen), na TV LG (webOS) e no Fire TV Stick. Com problemas comuns.',
    h1: 'Como instalar IPTV na TV Samsung, na LG e no Fire TV Stick',
    lead: 'Instale o Nyx, um player IPTV grátis e de código aberto. Ele não vem com canais: você usa a sua própria lista M3U ou Xtream Codes.',
  },
};

export const en: Copy = {
  lang: 'en',
  img: 'en',
  title: 'Nyx: free IPTV & M3U player for Samsung, LG TV and Fire TV',
  description: 'Free, open source IPTV player for Samsung Tizen TVs, LG webOS TVs and Fire TV Stick. M3U or Xtream Codes playlists, TV guide and continue watching.',
  skip: 'Skip to content',
  nav: { screens: 'Screens', features: 'Features', install: 'Install', faq: 'FAQ' },
  other: 'Português',
  h1: ['IPTV player for Samsung, LG\u00a0TV and Fire\u00a0TV\u00a0Stick,', 'made for the night.'],
  lead: 'Open your M3U or Xtream Codes playlist with a TV guide, fast search and continue watching. Free, ad-free and open source.',
  install: 'Install on my TV',
  see: 'See the screens',
  facts: ['Free, no sign-up', 'Updates itself', 'No channels included: bring your own playlist'],
  screensTitle: 'Built to be read from the couch',
  screensSub: 'A dark interface that never flashes white and focus you can see across the room. Everything works with the TV remote.',
  screensLabel: 'Nyx screens',
  hint: 'Use ▲ ▼ on your keyboard, like on the remote.',
  shots: [
    { id: 'inicio', tab: 'Home', alt: 'Nyx IPTV player home screen with a highlight and recently added movies', caption: 'Home: highlights and what is new in your playlist.' },
    { id: 'ao-vivo', tab: 'Live TV', alt: 'Live TV guide (EPG) in Nyx', caption: 'Live TV: a guide with a "now" line and category filters.' },
    { id: 'filmes', tab: 'Movies', alt: 'Movie poster catalog in Nyx', caption: 'Movies: posters, categories, favorites and what you already started.' },
    { id: 'series', tab: 'Series', alt: 'Series catalog in Nyx', caption: 'Series: resume the episode at the second you stopped.' },
    { id: 'busca', tab: 'Search', alt: 'On-screen keyboard search finding movies and series in Nyx', caption: 'Search: channels, movies and series as you type, accent-insensitive.' },
  ],
  featuresTitle: 'What Nyx does with your playlist',
  featuresSub: 'A raw M3U list becomes a TV app.',
  features: [
    { title: 'TV guide (EPG)', text: 'Up to 8 days of programming, depending on what your provider sends. Move through time with ◀ ▶ and get a reminder 1 minute before a show starts.', wide: 8, now: true },
    { title: 'One channel, many qualities', text: 'Duplicate versions become a single channel. If a stream stalls, Nyx lowers the quality on its own.', chips: ['4K', 'FHD', 'HD', 'SD'] },
    { title: 'Continue watching', text: 'Movies and episodes resume at the exact second, with a next episode button and new episode badges.' },
    { title: 'Instant search', text: 'Made for large catalogs: tens of thousands of titles answer in milliseconds.' },
    { title: 'Audio, subtitles, sleep timer', text: 'Pick the audio track and subtitles (Samsung and Fire TV), adjust the aspect ratio and have playback stop in 15 to 90 minutes.' },
    { title: 'Light on entry-level TVs', text: 'Opens from cache in under a second on a 2021 Samsung with 2 GB of memory.', wide: 6 },
    { title: 'Your playlist stays on the device', text: 'There is no Nyx server and no account to create. Address and password stay on your TV, and video comes straight from your provider. Adult categories are hidden behind a PIN.', wide: 6 },
    { title: 'TMDB details (optional)', text: 'With a free key: synopsis, cast, age rating, trailer and suggestions that exist in your playlist.', wide: 8 },
    { title: 'Three languages', text: 'Brazilian Portuguese, English and Spanish.' },
  ],
  installTitle: 'How to install Nyx',
  installSub: 'Install it once. New versions then arrive over the internet.',
  samsung: {
    title: 'Samsung TV (Tizen)',
    needs: 'A 2021 or newer TV (Tizen 6.0+) and an Android phone or computer on the same Wi‑Fi. 2023 and newer TVs also need a free Samsung account.',
    steps: [
      'Install <a href="https://github.com/Apps2Samsung/Apps2Samsung">Apps2Samsung</a> on your phone or computer and note its IP address.',
      'On the TV, open <kbd>Apps</kbd>, type <kbd>12345</kbd>, turn on <b>Developer mode</b>, enter that IP and restart the TV.',
      'In Apps2Samsung, pick the TV, find <b>Nyx</b> under <i>IPTV &amp; Live TV</i> and tap <b>Install</b>.',
    ],
    guide: 'Full guide and troubleshooting',
    download: 'Download nyx.wgt',
  },
  lg: {
    title: 'LG TV (webOS)',
    needs: 'A 2020 or newer LG TV (webOS 5+) and a computer on the same Wi‑Fi with Node.js installed. Tested on an LG running webOS 25.',
    steps: [
      'Create a free account at <a href="https://webostv.developer.lge.com">webostv.developer.lge.com</a> and, on the TV, install the <b>Developer Mode</b> app from the LG Content Store.',
      'In Developer Mode, sign in and turn on <b>Dev Mode Status</b> and <b>Key Server</b>. Note the IP and passphrase it shows.',
      'On the computer, download <b>nyx.ipk</b> and install it with the commands in the step by step guide.',
    ],
    after: 'Developer Mode expires: open the Developer Mode app now and then and select <b>Extend Session Time</b>.',
    guide: 'Full guide and troubleshooting',
    download: 'Download nyx.ipk',
  },
  fire: {
    title: 'Fire TV Stick',
    needs: 'Devices running Fire OS. Tested on a Fire TV Stick Lite (Fire OS 7). Vega OS models cannot install APKs.',
    steps: [
      'Install the <b>Downloader</b> app from the Amazon store.',
      'In <kbd>Settings</kbd> → <kbd>My Fire TV</kbd> → <kbd>Developer options</kbd>, allow <b>unknown apps</b> for Downloader.',
      'In Downloader, type the address below and select <b>Install</b>.',
    ],
    after: 'If developer options are missing, click the device name 7 times in My Fire TV → About.',
    guide: 'Fire TV step by step',
  },
  copy: 'Copy',
  copied: 'Copied',
  keysTitle: 'Everything on the remote',
  keysSub: 'The color keys (Samsung and LG) are shortcuts. On Fire TV, the ☰ button opens the same actions.',
  keys: [
    ['Red', 'In the guide, jumps back to what is on now.'],
    ['Green', 'Opens channel categories.'],
    ['Yellow', 'Sets a reminder. In the player, opens quality, audio and subtitles.'],
    ['Blue', 'Adds to favorites.'],
  ],
  faqTitle: 'Frequently asked questions',
  faq: [
    ['Does Nyx come with channels, movies or an IPTV list?', 'No. Nyx is only the player: it does not provide, host or sell any content. Use a playlist you have the right to watch.'],
    ['Is it an M3U player?', 'Yes. It accepts an M3U playlist by URL and Xtream Codes logins (server, user and password), with XMLTV guides.'],
    ['Is it free?', 'Yes, with no paid plan and no ads. The code is open source under the MIT license.'],
    ['Which TVs does it run on?', 'Samsung smart TVs with Tizen 6.0 or newer (2021 onwards), LG TVs with webOS 5 or newer (2020 onwards, tested on webOS 25) and Fire TV Stick with Fire OS. There is no version for Roku, Apple TV or Vega OS Fire TVs.'],
    ['Why is it not in the Samsung or LG store?', 'Nyx is an independent project, installed through the TV’s own Developer Mode: on Samsung with a free community installer, on LG with LG’s developer tools.'],
    ['Do I need to reinstall for every version?', 'Almost never. Nyx downloads the new version, verifies the file and uses it on the next start. When a change needs a reinstall, it says so in Settings › About.'],
    ['Is my password sent anywhere?', 'Only to your playlist provider, so Nyx can sign in. Nyx has no server of its own; besides your provider it contacts GitHub for updates and, if you set it up, TMDB.'],
  ],
  lastTitle: 'Your playlist deserves a better player',
  lastSub: 'Install in a few minutes and pick up where you left off.',
  source: 'Source on GitHub',
  legal: 'Nyx is a media player. It does not provide, host, index or sell channels, movies, series or playlists. Only use content you have the right to watch. Screenshots show a demo server with fictional titles.',
  trademarks: 'Independent project, not affiliated with Samsung, LG or Amazon. Samsung, Tizen, LG, webOS and Fire TV are trademarks of their owners.',
  ogAlt: 'Nyx, IPTV player for Samsung TV, LG TV and Fire TV Stick',
  guide: {
    title: 'How to install IPTV on Samsung TV, LG TV and Fire TV Stick | Nyx',
    description: 'Step by step to install Nyx, a free IPTV player, on a Samsung Tizen TV, an LG webOS TV and a Fire TV Stick. With troubleshooting.',
    h1: 'How to install IPTV on Samsung TV, LG TV and Fire TV Stick',
    lead: 'Install Nyx, a free and open source IPTV player. It comes with no channels: you use your own M3U or Xtream Codes playlist.',
  },
};
