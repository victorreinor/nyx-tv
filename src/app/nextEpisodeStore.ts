// Padrão de "Próximo episódio" por série, guardado no localStorage (pequeno e com limite, ver MAX_SERIES).
import { addSample, learnedLeft, type Samples } from '../player/nextEpisode';

const KEY = 'nyx.nextEp';

function read(): Samples {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Samples) : {};
  } catch {
    return {};
  }
}

/** A pessoa apertou o botão com `left` s para acabar; `window` = quando ele aparece (configuração). */
export function recordNextPress(seriesId: number, left: number, window: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify(addSample(read(), String(seriesId), left, window)));
  } catch {
    // cheio ou bloqueado: só deixa de aprender
  }
}

export function learnedNextLeft(seriesId: number): number | null {
  return learnedLeft(read(), String(seriesId));
}

/** Configurações › Histórico: apagar o histórico também esquece o padrão. */
export function forgetNextPatterns() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem localStorage
  }
}
