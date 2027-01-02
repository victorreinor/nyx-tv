import { expect, test } from 'bun:test';
import { addRecent, freshRecents, RECENT_MAX, RECENT_TTL } from '../src/app/recentSearches';

test('busca nova entra na frente e engole o pedaço digitado antes', () => {
  const list = addRecent([{ q: 'drag', at: 1 }, { q: 'chee', at: 1 }], ' Dragon Ba ', 2);
  expect(list.map((r) => r.q)).toEqual(['Dragon Ba', 'chee']);
});

test('vencidas somem e o limite vale', () => {
  const now = RECENT_TTL + 10;
  expect(freshRecents([{ q: 'velha', at: 5 }, { q: 'nova', at: 20 }], now).map((r) => r.q)).toEqual(['nova']);
  expect(freshRecents('abcdefghij'.split(''), now).length).toBe(RECENT_MAX);
});

test('formato antigo conta a partir de agora', () => {
  expect(freshRecents(['quel'], 100)).toEqual([{ q: 'quel', at: 100 }]);
});
