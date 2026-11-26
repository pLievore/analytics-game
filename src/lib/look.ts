import type { Look } from './types.ts';

// Nomes das opções do bonequinho. As cores ficam em src/game/palette.ts, na mesma ordem.
export const LOOK_OPTIONS = {
  skin: ['Pele clara', 'Pele média clara', 'Pele média', 'Pele morena', 'Pele escura'],
  hair: ['Cabelo curto', 'Cabelo longo', 'Coque', 'Cacheado', 'Raspado', 'Chanel'],
  hairColor: ['Fios castanhos', 'Fios pretos', 'Fios loiros', 'Fios ruivos', 'Fios grisalhos', 'Fios rosa', 'Fios azuis'],
  shirt: ['Blusa verde', 'Blusa azul-céu', 'Blusa amarela', 'Blusa coral', 'Blusa marinho', 'Blusa lilás', 'Blusa vermelha', 'Blusa branca'],
  hat: ['Sem acessório', 'Gorro de Noel', 'Chifres de rena', 'Gorro de elfo'],
} as const;

export type LookKey = keyof typeof LOOK_OPTIONS;
export const LOOK_KEYS: LookKey[] = ['skin', 'hair', 'hairColor', 'shirt', 'hat'];

export function randomLook(rng: () => number = Math.random): Look {
  const pick = (k: LookKey) => Math.floor(rng() * LOOK_OPTIONS[k].length);
  return { skin: pick('skin'), hair: pick('hair'), hairColor: pick('hairColor'), shirt: pick('shirt'), hat: pick('hat') };
}

/** Aceita qualquer coisa vinda do navegador e devolve um Look válido. */
export function sanitizeLook(raw: unknown): Look {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Look;
  for (const k of LOOK_KEYS) {
    const n = Number(src[k]);
    const max = LOOK_OPTIONS[k].length;
    out[k] = Number.isInteger(n) && n >= 0 && n < max ? n : 0;
  }
  return out;
}
