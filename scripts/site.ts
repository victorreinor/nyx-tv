// Página do Nyx para a raiz do GitHub Pages: HTML estático, em pt-BR (/) e inglês (/en/),
// e o guia de instalação (/instalar/ e /en/install/), gerado a partir de docs/.
// O scripts/pages.ts chama no release. Para ver antes: bun scripts/site.ts (sai em .build/site).
//
// Não toca em update/, fire/ nem webos/, os canais de atualização das TVs.
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { en, pt, type Copy } from '../site/content';

const root = fileURLToPath(new URL('..', import.meta.url));
export const SITE = 'https://victorreinor.github.io/nyx-tv/';
const REPO = 'https://github.com/victorreinor/nyx-tv';
/** APK do Fire TV que o site manda baixar. Troque quando publicar um release fire-* novo. */
const APK = `${REPO}/releases/download/fire-v1.13.0/nyx.apk`;
const WGT = `${REPO}/releases/latest/download/nyx.wgt`;
/** Pacote da LG (webOS): o release.yml anexa com este nome. */
const IPK = `${REPO}/releases/latest/download/nyx.ipk`;
/** Prova de dono no Google Search Console. Não tire: a propriedade perde a verificação. */
const GOOGLE_VERIFICATION = 'dX1TIckrUB2i6NKA9CVA-ynqEZq5MaYRoiffNBELYVA';

// lua crescente + estrela, a mesma geometria do scripts/make-icon.py
const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><mask id="m"><rect width="24" height="24" fill="#fff"/><circle cx="15.6" cy="8.6" r="7" fill="#000"/></mask><circle cx="11.2" cy="13" r="8.6" fill="#8e7bff" mask="url(#m)"/><circle cx="18" cy="5" r="1.3" fill="#edecf6"/></svg>';
const COLORS = ['var(--red)', 'var(--green)', 'var(--yellow)', 'var(--blue)'];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');

const SCRIPT = `
var tabs = [].slice.call(document.querySelectorAll('.menu button'));
function pick(i, focus) {
  tabs.forEach(function (t, n) {
    t.setAttribute('aria-selected', n === i);
    t.tabIndex = n === i ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = n !== i;
  });
  if (focus) tabs[i].focus();
}
tabs.forEach(function (t, i) {
  t.addEventListener('click', function () { pick(i); });
  t.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    pick((i + d + tabs.length) % tabs.length, true);
  });
});
pick(0);
[].forEach.call(document.querySelectorAll('.url button'), function (b) {
  b.addEventListener('click', function () {
    var label = b.textContent;
    navigator.clipboard.writeText(b.previousElementSibling.textContent).then(function () {
      b.textContent = b.getAttribute('data-done');
      setTimeout(function () { b.textContent = label; }, 2000);
    });
  });
});`;

/** Guia de instalação: endereço no site e arquivo de origem em docs/. */
const GUIDES = { 'pt-BR': { path: 'instalar/', doc: 'INSTALAR.md' }, en: { path: 'en/install/', doc: 'INSTALL.md' } } as const;

interface Shell {
  c: Copy;
  /** caminho da página a partir da raiz do site: '', 'en/', 'instalar/'… */
  path: string;
  /** o mesmo conteúdo nos dois idiomas, para hreflang e para o botão de idioma */
  alt: { pt: string; en: string };
  title: string;
  description: string;
  version: string;
  main: string;
  /** JSON-LD, preload e outras tags só desta página */
  head?: string;
  script?: string;
}

function shell({ c, path, alt, title, description, version, main, head = '', script = '' }: Shell): string {
  const up = '../'.repeat(path.split('/').length - 1) || './';
  const url = SITE + path;
  const home = c.lang === 'en' ? 'en/' : '';
  const isHome = path === home;
  // âncoras da página inicial: no guia, precisam voltar para ela
  const anchor = isHome ? '' : up + home;
  const other = c.lang === 'en' ? { path: alt.pt, lang: 'pt-BR' } : { path: alt.en, lang: 'en' };
  const css = readFileSync(join(root, 'site/style.css'), 'utf8').split('{{root}}').join(up);

  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${path ? '' : `<meta name="google-site-verification" content="${GOOGLE_VERIFICATION}">\n`}<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}${alt.pt}">
<link rel="alternate" hreflang="en" href="${SITE}${alt.en}">
<link rel="alternate" hreflang="x-default" href="${SITE}${alt.pt}">
<meta name="theme-color" content="#0a0a12">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nyx">
<meta property="og:locale" content="${c.lang === 'en' ? 'en_US' : 'pt_BR'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="${up}assets/icon.svg">
<link rel="apple-touch-icon" href="${up}img/apple-touch-icon.png">
<link rel="preload" href="${up}assets/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<script>document.documentElement.className='js'</script>${head}
</head>
<body>
<a class="skip" href="#main">${c.skip}</a>
<header class="top">
  <div class="wrap">
    <a class="logo" href="${up}${home}">${MARK}nyx</a>
    <nav>
      <a href="${anchor}#screens">${c.nav.screens}</a>
      <a href="${anchor}#features">${c.nav.features}</a>
      <a href="${anchor}#install">${c.nav.install}</a>
      <a href="${anchor}#faq">${c.nav.faq}</a>
    </nav>
    <a class="util" href="${up}${other.path}" hreflang="${other.lang}" lang="${other.lang}">${c.other}</a>
    <a class="util" href="${REPO}">GitHub</a>
  </div>
</header>
<main id="main">
${main}</main>
<footer>
  <div class="wrap">
    <p><a href="${up}${GUIDES[c.lang].path}">${c.installTitle}</a></p>
    <p>${c.legal}</p>
    <p>${c.trademarks} Nyx ${version}.</p>
  </div>
</footer>${script ? `\n<script>${script}</script>` : ''}
</body>
</html>
`;
}

function page(c: Copy, path: string, version: string): string {
  const up = path ? '../' : './';
  const url = SITE + path;
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Nyx',
      description: c.description,
      url,
      inLanguage: c.lang,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Samsung Tizen 6.0+, LG webOS 5+, Fire OS',
      softwareVersion: version,
      downloadUrl: `${REPO}/releases`,
      license: `${REPO}/blob/main/LICENSE`,
      image: SITE + 'img/og.png',
      screenshot: c.shots.map((s) => `${SITE}img/${c.img}/${s.id}-1600.webp`),
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const guide = up + GUIDES[c.lang].path;

  const main = `  <div class="hero wrap">
    <h1>${c.h1[0]} <em>${c.h1[1]}</em></h1>
    <p class="sub">${c.lead}</p>
    <div class="actions">
      <a class="btn btn-main" href="#install">${c.install}</a>
      <a class="btn btn-ghost" href="#screens">${c.see}</a>
    </div>
    <ul class="facts">${c.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
  </div>

  <section id="screens" class="screens wrap" aria-labelledby="h-screens">
    <div class="stage">
      <div>
        <div class="menu" role="tablist" aria-label="${c.screensLabel}">
          ${c.shots.map((s) => `<button type="button" role="tab" id="tab-${s.id}" aria-controls="shot-${s.id}">${s.tab}</button>`).join('')}
        </div>
        <p class="hint">${c.hint}</p>
      </div>
      <div class="shots">
        ${c.shots
          .map(
            (s, i) => `<div class="panel" id="shot-${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}">
          <figure class="tv">
          <img src="${up}img/${c.img}/${s.id}-800.webp" srcset="${up}img/${c.img}/${s.id}-800.webp 800w, ${up}img/${c.img}/${s.id}-1600.webp 1600w" sizes="(max-width: 920px) 100vw, 940px" width="1600" height="900" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>
          <figcaption>${s.caption}</figcaption>
          </figure>
        </div>`,
          )
          .join('\n        ')}
      </div>
    </div>
    <div class="about">
      <h2 id="h-screens">${c.screensTitle}</h2>
      <p class="sub">${c.screensSub}</p>
    </div>
  </section>

  <section id="features" class="block wrap" aria-labelledby="h-features">
    <h2 id="h-features">${c.featuresTitle}</h2>
    <p class="sub">${c.featuresSub}</p>
    <div class="grid">
      ${c.features
        .map(
          (f) => `<div class="cell${f.wide ? ' w' + f.wide : ''}${f.now ? ' now' : ''}"><h3>${f.title}</h3><p>${f.text}</p>${f.chips ? `<ul class="chips">${f.chips.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}</div>`,
        )
        .join('\n      ')}
    </div>
  </section>

  <section id="install" class="block wrap" aria-labelledby="h-install">
    <h2 id="h-install">${c.installTitle}</h2>
    <p class="sub">${c.installSub}</p>
    <div class="ways">
      <article class="way">
        <h3>${c.samsung.title}</h3>
        <p>${c.samsung.needs}</p>
        <ol>${c.samsung.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
        <div class="actions">
          <a class="btn btn-main" href="${guide}">${c.samsung.guide}</a>
          <a class="btn btn-ghost" href="${WGT}">${c.samsung.download}</a>
        </div>
      </article>
      <article class="way">
        <h3>${c.lg.title}</h3>
        <p>${c.lg.needs}</p>
        <ol>${c.lg.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
        <p>${c.lg.after}</p>
        <div class="actions">
          <a class="btn btn-main" href="${guide}#${c.lang === 'en' ? '-lg-tv-webos' : '-tv-lg-webos'}">${c.lg.guide}</a>
          <a class="btn btn-ghost" href="${IPK}">${c.lg.download}</a>
        </div>
      </article>
      <article class="way">
        <h3>${c.fire.title}</h3>
        <p>${c.fire.needs}</p>
        <ol>${c.fire.steps.map((s, i) => `<li>${s}${i === c.fire.steps.length - 1 ? `<div class="url"><code>${APK}</code><button type="button" data-done="${c.copied}">${c.copy}</button></div>` : ''}</li>`).join('')}</ol>
        <p>${c.fire.after}</p>
        <div class="actions"><a class="btn btn-ghost" href="${guide}#-fire-tv-stick">${c.fire.guide}</a></div>
      </article>
    </div>
  </section>

  <section class="block wrap" aria-labelledby="h-keys">
    <h2 id="h-keys">${c.keysTitle}</h2>
    <p class="sub">${c.keysSub}</p>
    <ul class="keys">${c.keys.map(([k, v], i) => `<li style="border-color:${COLORS[i]}"><strong>${k}</strong><span>${v}</span></li>`).join('')}</ul>
  </section>

  <section id="faq" class="block wrap" aria-labelledby="h-faq">
    <h2 id="h-faq">${c.faqTitle}</h2>
    <div class="faq">${c.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </section>

  <section class="block wrap last" aria-labelledby="h-last">
    <h2 id="h-last">${c.lastTitle}</h2>
    <p class="sub">${c.lastSub}</p>
    <div class="actions">
      <a class="btn btn-main" href="#install">${c.install}</a>
      <a class="btn btn-ghost" href="${REPO}">${c.source}</a>
    </div>
  </section>
`;

  return shell({
    c,
    path,
    alt: { pt: '', en: 'en/' },
    title: c.title,
    description: c.description,
    version,
    main,
    head: `\n<script type="application/ld+json">${json(ld)}</script>`,
    script: SCRIPT,
  });
}

/** Âncora igual à do GitHub, para os links internos do Markdown valerem nos dois lugares. */
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');

/** O guia é o próprio docs/INSTALAR.md (ou INSTALL.md): um texto só para o GitHub e o site. */
function guidePage(c: Copy, version: string): string {
  const { path, doc } = GUIDES[c.lang];
  const md = readFileSync(join(root, 'docs', doc), 'utf8')
    // o título e a troca de idioma do GitHub dão lugar aos da página
    .replace(/^# .*\n+<sub>.*<\/sub>\n/, '');
  const article = Bun.markdown
    .html(md)
    .replace(/<h([23])>(.*?)<\/h\1>/g, (_, n, t) => `<h${n} id="${slug(t.replace(/<[^>]+>/g, ''))}">${t}</h${n}>`)
    .replace(/<table>/g, '<div class="table"><table>')
    .replace(/<\/table>/g, '</table></div>');

  return shell({
    c,
    path,
    alt: { pt: GUIDES['pt-BR'].path, en: GUIDES.en.path },
    title: c.guide.title,
    description: c.guide.description,
    version,
    main: `  <article class="doc wrap">
    <h1>${c.guide.h1}</h1>
    <p class="sub">${c.guide.lead}</p>
${article}  </article>
`,
  });
}

export function buildSite(out: string) {
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
  for (const { path } of Object.values(GUIDES)) mkdirSync(join(out, path), { recursive: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  cpSync(join(root, 'site/img'), join(out, 'img'), { recursive: true });
  for (const f of ['manrope-latin.woff2', 'manrope-latin-ext.woff2']) copyFileSync(join(root, 'public/fonts', f), join(out, 'assets', f));
  writeFileSync(join(out, 'assets/icon.svg'), MARK.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true"', '').replace('<mask', '<rect width="24" height="24" rx="6" fill="#0a0a12"/><mask'));
  writeFileSync(join(out, 'index.html'), page(pt, '', version));
  writeFileSync(join(out, 'en/index.html'), page(en, 'en/', version));
  for (const c of [pt, en]) writeFileSync(join(out, GUIDES[c.lang].path, 'index.html'), guidePage(c, version));
  writeFileSync(
    join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'en/', GUIDES['pt-BR'].path, GUIDES.en.path].map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
  );
}

if (import.meta.main) {
  const out = join(root, '.build/site');
  buildSite(out);
  console.log(`ok  site em ${out}`);
}
