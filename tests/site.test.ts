import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildSite } from '../scripts/site';

test('site: os guias mandam baixar o mesmo APK do site', () => {
  const read = (f: string) => readFileSync(join(import.meta.dir, '..', f), 'utf8');
  const apk = read('scripts/site.ts').match(/fire-v[\d.]+\/nyx\.apk/)![0];
  for (const doc of ['docs/INSTALAR.md', 'docs/INSTALL.md']) expect(read(doc)).toContain(apk);
});

test('site: o nyx.ipk da LG tem o mesmo link no site, nos guias e no release', () => {
  const read = (f: string) => readFileSync(join(import.meta.dir, '..', f), 'utf8');
  const link = 'releases/latest/download/nyx.ipk';
  for (const f of ['scripts/site.ts', 'docs/INSTALAR.md', 'docs/INSTALL.md']) expect(read(f)).toContain(link);
  // o release.yml anexa o arquivo com esse nome, e o webos.ts o gera
  expect(read('.github/workflows/release.yml')).toContain('.build/webos/nyx.ipk');
  expect(read('scripts/webos.ts')).toContain("'nyx.ipk'");
});

test('site: um h1 por página, dados estruturados válidos e nenhum arquivo local faltando', () => {
  const out = mkdtempSync(join(tmpdir(), 'nyx-site-'));
  try {
    buildSite(out);
    for (const page of ['index.html', 'en/index.html', 'instalar/index.html', 'en/install/index.html']) {
      const html = readFileSync(join(out, page), 'utf8');
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]).filter((id) => id !== 'm'); // 'm' = máscara da logo, repetida de propósito
      expect({ page, dup: ids.filter((id, n) => ids.indexOf(id) !== n) }).toEqual({ page, dup: [] });
      const ld = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
      if (ld) expect(() => JSON.parse(ld)).not.toThrow();
      // links para outra página do site, com a âncora quando houver
      for (const [, path, id] of html.matchAll(/href="(\.{1,2}\/[^"#]*\/|\.\/|\.\.\/)(?:#([^"]+))?"/g)) {
        const target = join(out, dirname(page), path, 'index.html');
        expect({ path, ok: existsSync(target) }).toEqual({ path, ok: true });
        if (id) expect(readFileSync(target, 'utf8')).toContain(`id="${id}"`);
      }
      const refs = [...html.matchAll(/(?:src|href)="(\.[^"#]*)|url\('(\.[^']*)'\)|(\.{1,2}\/img\/[^ "]+) \d+w/g)].map((m) => m[1] || m[2] || m[3]);
      expect(refs.length).toBeGreaterThan(5);
      for (const ref of refs) expect({ ref, ok: existsSync(join(out, dirname(page), ref)) }).toEqual({ ref, ok: true });
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
