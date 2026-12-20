import { describe, expect, test } from 'bun:test';
import { classifyError, CREDITS_MAX_MS, endVerdict, reconnectDelay, RECONNECT_LIVE_MS } from '../src/player/recovery';

const MIN = 60000;

describe('endVerdict', () => {
  test('fim normal: sobra quase nada', () => expect(endVerdict(119 * MIN, 120 * MIN)).toBe('end'));
  test('saiu nos créditos longos (8 min finais de um filme de 2 h): é fim', () => expect(endVerdict(112 * MIN, 120 * MIN)).toBe('end'));
  test('créditos de exatamente o teto: é fim', () => expect(endVerdict(120 * MIN - CREDITS_MAX_MS, 120 * MIN)).toBe('end'));
  test('acabou aos 80%: conexão cortada', () => expect(endVerdict(96 * MIN, 120 * MIN)).toBe('drop'));
  test('episódio de 22 min cortado aos 5 min', () => expect(endVerdict(5 * MIN, 22 * MIN)).toBe('drop'));
  test('episódio de 22 min com créditos de 1 min: fim', () => expect(endVerdict(21 * MIN, 22 * MIN)).toBe('end'));
  test('sem duração ou sem posição: mantém o comportamento antigo (fim)', () => {
    expect(endVerdict(5 * MIN, 0)).toBe('end');
    expect(endVerdict(0, 120 * MIN)).toBe('end');
  });
});

describe('reconnectDelay', () => {
  test('anda pela lista e acaba em null', () => {
    expect(reconnectDelay(RECONNECT_LIVE_MS, 0)).toBe(2000);
    expect(reconnectDelay(RECONNECT_LIVE_MS, 2)).toBe(10000);
    expect(reconnectDelay(RECONNECT_LIVE_MS, 3)).toBeNull();
  });
});

describe('classifyError', () => {
  test('códigos do AVPlay', () => {
    expect(classifyError('PLAYER_ERROR_CONNECTION_FAILED')).toBe('connection');
    expect(classifyError('PLAYER_ERROR_NOT_SUPPORTED_FILE')).toBe('format');
    expect(classifyError('PLAYER_ERROR_INVALID_URI')).toBe('uri');
  });
  test('<video>', () => {
    expect(classifyError('media error 2')).toBe('connection');
    expect(classifyError('media error 4')).toBe('format');
  });
  test('403 e vazio', () => {
    expect(classifyError('HTTP 403')).toBe('auth');
    expect(classifyError('')).toBe('unknown');
    expect(classifyError('algo novo')).toBe('unknown');
  });
});
