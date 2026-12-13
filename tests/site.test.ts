import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildSite } from '../scripts/site';

test('site: um h1 por página, dados estruturados válidos e nenhum arquivo local faltando', () => {
  const out = mkdtempSync(join(tmpdir(), 'nyx-site-'));
  try {
    buildSite(out);
    for (const page of ['index.html', 'en/index.html']) {
      const html = readFileSync(join(out, page), 'utf8');
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      const ld = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1];
      expect(() => JSON.parse(ld)).not.toThrow();
      const refs = [...html.matchAll(/(?:src|href)="(\.[^"#]*)|url\('(\.[^']*)'\)|(\.{1,2}\/img\/[^ "]+) \d+w/g)].map((m) => m[1] || m[2] || m[3]);
      expect(refs.length).toBeGreaterThan(5);
      for (const ref of refs) expect({ ref, ok: existsSync(join(out, dirname(page), ref)) }).toEqual({ ref, ok: true });
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
