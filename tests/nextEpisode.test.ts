import { describe, expect, test } from 'bun:test';
import { addSample, AUTO_NEXT_S, autoNextActive, autoStartLeft, learnedLeft, MAX_SAMPLES, MAX_SERIES, median } from '../src/player/nextEpisode';

describe('median', () => {
  test('ímpar e par', () => {
    expect(median([90, 80, 85])).toBe(85);
    expect(median([90, 80])).toBe(85);
  });
  test('um episódio fora do padrão não pesa', () => expect(median([85, 80, 90, 12, 88])).toBe(85));
});

describe('addSample / learnedLeft', () => {
  test('um toque só não basta', () => {
    const s = addSample({}, '7', 90, 180);
    expect(learnedLeft(s, '7')).toBeNull();
  });
  test('dois toques: mediana (1:30 e 1:20 = 1:25)', () => {
    let s = addSample({}, '7', 90, 180);
    s = addSample(s, '7', 80, 180);
    expect(learnedLeft(s, '7')).toBe(85);
  });
  test('é por série', () => {
    let s = addSample({}, '1', 90, 180);
    s = addSample(s, '1', 80, 180);
    expect(learnedLeft(s, '2')).toBeNull();
  });
  test('guarda só as últimas amostras', () => {
    let s = {};
    for (let i = 1; i <= MAX_SAMPLES + 3; i++) s = addSample(s, '1', 100 + i, 180);
    expect((s as Record<string, number[]>)['1']).toHaveLength(MAX_SAMPLES);
    expect((s as Record<string, number[]>)['1'][0]).toBe(104);
  });
  test('ignora toque fora da janela do botão', () => {
    const s = {};
    expect(addSample(s, '1', 200, 180)).toBe(s);
    expect(addSample(s, '1', 0, 180)).toBe(s);
    expect(addSample(s, '1', 30, 0)).toBe(s);
  });
  test('limita o número de séries lembradas e tira a mais antiga', () => {
    let s = {};
    for (let i = 0; i < MAX_SERIES + 5; i++) s = addSample(s, 's' + i, 60, 180);
    const keys = Object.keys(s);
    expect(keys).toHaveLength(MAX_SERIES);
    expect(keys[0]).toBe('s5');
    expect(keys[keys.length - 1]).toBe('s' + (MAX_SERIES + 4));
  });
  test('tocar de novo uma série a deixa como a mais recente', () => {
    let s = addSample({}, 'a', 60, 180);
    s = addSample(s, 'b', 60, 180);
    s = addSample(s, 'a', 70, 180);
    expect(Object.keys(s)).toEqual(['b', 'a']);
  });
});

describe('barra do automático', () => {
  test('começa AUTO_NEXT_S antes do ponto aprendido', () => expect(autoStartLeft(85, 180)).toBe(85 + AUTO_NEXT_S));
  test('nunca antes do botão aparecer', () => expect(autoStartLeft(178, 180)).toBe(180));
  test('sem padrão ou sem janela, nada', () => {
    expect(autoStartLeft(null, 180)).toBeNull();
    expect(autoStartLeft(85, 0)).toBeNull();
  });
  test('ativa só dentro da janela da barra e antes do fim', () => {
    expect(autoNextActive(120, 89)).toBe(false);
    expect(autoNextActive(89, 89)).toBe(true);
    expect(autoNextActive(86, 89)).toBe(true);
    expect(autoNextActive(0, 89)).toBe(false);
    expect(autoNextActive(50, null)).toBe(false);
  });
});
