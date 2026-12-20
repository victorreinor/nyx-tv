import { describe, expect, test } from 'bun:test';
import { VOD_OPEN_MAX_MS, VOD_STARTUP_MS, vodOpenVerdict } from '../src/player/vodOpen';

const v = (elapsedMs: number, o: { preparing?: boolean; retries?: number; bufferMs?: number } = {}) =>
  vodOpenVerdict({ elapsedMs, bufferMs: o.bufferMs || 0, preparing: !!o.preparing, retries: o.retries || 0 });

describe('vodOpenVerdict', () => {
  test('dentro do prazo espera', () => expect(v(10000)).toBe('wait'));
  test('sem o AVPlay responder, passou de 25 s: tenta de novo uma vez', () => expect(v(VOD_STARTUP_MS + 1)).toBe('retry'));
  test('já tentou: erro', () => expect(v(VOD_STARTUP_MS + 1, { retries: 1 })).toBe('error'));
  test('4K preparando aos 40 s: NÃO derruba, continua esperando', () => {
    expect(v(40000, { preparing: true })).toBe('wait');
    expect(v(40000, { preparing: true, retries: 1 })).toBe('wait');
  });
  test('preparando além do teto: desiste', () => expect(v(VOD_OPEN_MAX_MS + 1, { preparing: true })).toBe('retry'));
  test('buffer maior alarga os dois prazos', () => {
    expect(v(VOD_STARTUP_MS + 5000, { bufferMs: 10000 })).toBe('wait');
    expect(v(VOD_OPEN_MAX_MS + 5000, { preparing: true, bufferMs: 10000 })).toBe('wait');
  });
});
