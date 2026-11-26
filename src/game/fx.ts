// Efeitos da sala (desenho original): balõezinhos de emoção, notas musicais,
// faísca do "toca aqui", luzes da pista e a caixa de som do DJ.

import { OUTLINE } from './palette';
import { Pix } from './pix';

export type EmoteKind = 'heart' | 'note' | 'bang' | 'star' | 'gift' | 'laugh';

const ICON_COLORS: Record<string, string> = {
  r: '#e0414b',
  w: '#ffffff',
  y: '#ffc928',
  n: '#2b2457',
  g: '#00b84a',
  o: '#8a5a00',
};

const ICONS: Record<EmoteKind, string[]> = {
  heart: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  note: ['...nn..', '...n.n.', '...n..n', '...n...', '.nnn...', 'nnnn...', '.nn....'],
  bang: ['..rrr..', '..rrr..', '..rrr..', '...r...', '...r...', '.......', '...r...'],
  star: ['...y...', '...y...', '..yyy..', 'yyywyyy', '..yyy..', '...y...', '...y...'],
  gift: ['.r...r.', '..r.r..', 'ggggggg', 'gggrggg', '.ggrgg.', '.ggrgg.', '.ggrgg.'],
  laugh: ['.yyyyy.', 'yyyyyyy', 'yynynyy', 'yyyyyyy', 'yoooooy', 'yyoooyy', '.yyyyy.'],
};

export const EMOTE_PAIRS: [EmoteKind, EmoteKind][] = [
  ['heart', 'heart'],
  ['note', 'note'],
  ['bang', 'laugh'],
  ['gift', 'star'],
  ['laugh', 'laugh'],
  ['star', 'heart'],
  ['gift', 'heart'],
];

/** Balão branco com o ícone dentro e uma pontinha embaixo (15 x 14). */
export function makeEmotes(): Record<EmoteKind, HTMLCanvasElement> {
  const out = {} as Record<EmoteKind, HTMLCanvasElement>;
  for (const kind of Object.keys(ICONS) as EmoteKind[]) {
    const p = new Pix(15, 14);
    p.rect(1, 1, 13, 9, '#ffffff');
    for (const [x, y] of [[1, 1], [13, 1], [1, 9], [13, 9]] as const) p.set(x, y, null);
    p.row(10, 6, 8, '#ffffff');
    p.set(7, 11, '#ffffff');
    p.grid(ICONS[kind], ICON_COLORS, 4, 2);
    p.outline(OUTLINE);
    out[kind] = p.toCanvas();
  }
  return out;
}

export function makeNote(color: string): HTMLCanvasElement {
  const p = new Pix(7, 8);
  p.grid(['..cc..', '..c.c.', '..c...', '.cc...', 'ccc...', '.c....'], { c: color }, 1, 1);
  p.outline(OUTLINE);
  return p.toCanvas();
}

export function makeSpark(): HTMLCanvasElement {
  const p = new Pix(11, 11);
  p.grid(
    ['....y....', '.y..y..y.', '..y.y.y..', '...yyy...', 'yyyywyyyy', '...yyy...', '..y.y.y..', '.y..y..y.', '....y....'],
    { y: '#ffdc37', w: '#ffffff' },
    1,
    1,
  );
  return p.toCanvas();
}

/** Mancha de luz colorida no chão (losango). */
export function makeSpot(color: string): HTMLCanvasElement {
  const p = new Pix(48, 24);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 48; x++) {
      if (Math.abs(x + 0.5 - 24) / 24 + Math.abs(y + 0.5 - 12) / 12 <= 1) p.set(x, y, color);
    }
  }
  return p.toCanvas();
}

/** Caixa de som grande (16 x 22 com contorno). Com "pulse", o alto-falante estufa e o LED acende. */
export function speakerPix(pulse: boolean): Pix {
  const p = new Pix(16, 22);
  const body = '#2b2935';
  const panel = '#3d3a4a';
  const ring = '#6d6a7c';
  const cone = '#17161d';
  const cap = '#a3a0b3';
  // alça
  p.row(1, 5, 10, '#4c4959');
  p.rect(5, 2, 1, 2, '#4c4959');
  p.rect(10, 2, 1, 2, '#4c4959');
  // corpo
  p.rect(1, 4, 14, 17, body);
  for (const [x, y] of [[1, 4], [14, 4], [1, 20], [14, 20]] as const) p.set(x, y, null);
  p.rect(2, 5, 1, 15, panel);
  p.row(6, 3, 12, pulse ? '#00eb5e' : '#0c6b39');
  // tweeter
  for (let y = 7; y <= 12; y++) {
    for (let x = 4; x <= 11; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 10);
      if (d < 1.4) p.set(x, y, cap);
      else if (d < 2.4) p.set(x, y, ring);
    }
  }
  // woofer
  const coneR = pulse ? 3.9 : 3.3;
  for (let y = 11; y <= 20; y++) {
    for (let x = 2; x <= 13; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 16);
      if (d < 1.3) p.set(x, y, cap);
      else if (d < coneR) p.set(x, y, cone);
      else if (d < 4.6) p.set(x, y, ring);
      else if (pulse && d < 5.4 && p.get(x, y)) p.set(x, y, '#17ccf9');
    }
  }
  p.outline(OUTLINE);
  return p;
}
