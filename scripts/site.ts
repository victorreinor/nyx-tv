// Página do Nyx para a raiz do GitHub Pages: HTML estático, em pt-BR (/) e inglês (/en/).
// O scripts/pages.ts chama no release. Para ver antes: bun scripts/site.ts (sai em .build/site).
//
// Não toca em update/ nem em fire/, os canais de atualização das TVs.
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

function page(c: Copy, path: string, version: string): string {
  const up = path ? '../' : './';
  const url = SITE + path;
  const otherPath = path ? '' : 'en/';
  const css = readFileSync(join(root, 'site/style.css'), 'utf8').split('{{root}}').join(up);
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Nyx',
      description: c.description,
      url,
      inLanguage: c.lang,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Samsung Tizen 6.0+, Fire OS',
      softwareVersion: version,
      downloadUrl: `${REPO}/releases`,
      license: `${REPO}/blob/main/LICENSE`,
      image: SITE + 'img/og.png',
      screenshot: c.shots.map((s) => `${SITE}img/${c.img}/${s.id}-1600.webp`),
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const guide = `${REPO}/blob/main/docs/${c.lang === 'en' ? 'INSTALL.md' : 'INSTALAR.md'}`;

  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)}</title>
<meta name="description" content="${esc(c.description)}">
${path ? '' : `<meta name="google-site-verification" content="${GOOGLE_VERIFICATION}">\n`}<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}">
<link rel="alternate" hreflang="en" href="${SITE}en/">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<meta name="theme-color" content="#0a0a12">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nyx">
<meta property="og:locale" content="${c.lang === 'en' ? 'en_US' : 'pt_BR'}">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.description)}">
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
<script>document.documentElement.className='js'</script>
<script type="application/ld+json">${json(ld)}</script>
</head>
<body>
<a class="skip" href="#main">${c.skip}</a>
<header class="top">
  <div class="wrap">
    <a class="logo" href="${up}${path}">${MARK}nyx</a>
    <nav>
      <a href="#screens">${c.nav.screens}</a>
      <a href="#features">${c.nav.features}</a>
      <a href="#install">${c.nav.install}</a>
      <a href="#faq">${c.nav.faq}</a>
    </nav>
    <a class="util" href="${up}${otherPath}" hreflang="${c.lang === 'en' ? 'pt-BR' : 'en'}" lang="${c.lang === 'en' ? 'pt-BR' : 'en'}">${c.other}</a>
    <a class="util" href="${REPO}">GitHub</a>
  </div>
</header>
<main id="main">
  <div class="hero wrap">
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
            (s, i) => `<figure class="tv" id="shot-${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}">
          <img src="${up}img/${c.img}/${s.id}-800.webp" srcset="${up}img/${c.img}/${s.id}-800.webp 800w, ${up}img/${c.img}/${s.id}-1600.webp 1600w" sizes="(max-width: 920px) 100vw, 940px" width="1600" height="900" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>
          <figcaption>${s.caption}</figcaption>
        </figure>`,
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
</main>
<footer>
  <div class="wrap">
    <p>${c.legal}</p>
    <p>${c.trademarks} Nyx ${version}.</p>
  </div>
</footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

export function buildSite(out: string) {
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
  mkdirSync(join(out, 'en'), { recursive: true });
  mkdirSync(join(out, 'assets'), { recursive: true });
  cpSync(join(root, 'site/img'), join(out, 'img'), { recursive: true });
  for (const f of ['manrope-latin.woff2', 'manrope-latin-ext.woff2']) copyFileSync(join(root, 'public/fonts', f), join(out, 'assets', f));
  writeFileSync(join(out, 'assets/icon.svg'), MARK.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true"', '').replace('<mask', '<rect width="24" height="24" rx="6" fill="#0a0a12"/><mask'));
  writeFileSync(join(out, 'index.html'), page(pt, '', version));
  writeFileSync(join(out, 'en/index.html'), page(en, 'en/', version));
  writeFileSync(
    join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'en/'].map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`,
  );
}

if (import.meta.main) {
  const out = join(root, '.build/site');
  buildSite(out);
  console.log(`ok  site em ${out}`);
}
