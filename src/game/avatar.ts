// Bonequinhos em pixel art (desenho original). Cada visual vira um conjunto de quadros:
// de frente (parado, piscando, falando, andando, acenando) e de costas (parado, andando).

import type { Look } from '@/lib/types';
import { speakerPix } from './fx';
import { DORIAN, EYE, HAIR_COLORS, HAT, MOUTH, OUTLINE, PANTS, SHIRTS, SHOES, SKINS, TEETH, type Tone } from './palette';
import { Pix } from './pix';

export const SPRITE_W = 24;
export const SPRITE_H = 44;
/** Ponto do sprite que fica sobre o centro do piso (entre os pés). */
export const ANCHOR_X = 12;
export const ANCHOR_Y = 42;

const Y0 = 2; // folga em cima para chapéus

type HairStyle = 'curto' | 'longo' | 'coque' | 'cacheado' | 'raspado' | 'chanel' | 'dorian';
const HAIR_STYLES: HairStyle[] = ['curto', 'longo', 'coque', 'cacheado', 'raspado', 'chanel'];

interface Spec {
  skin: Tone & { blush: string };
  hair: Tone;
  hairStyle: HairStyle;
  shirt: Tone;
  collar?: Tone;
  pants: Tone;
  shoes: string;
  hat: number; // 0 nenhum, 1 gorro, 2 chifres, 3 elfo
  dorian: boolean;
}

type Legs = 'stand' | 'walkA' | 'walkB';
type Arms = 'stand' | 'walkA' | 'walkB' | 'wave1' | 'wave2';

interface Pose {
  legs: Legs;
  arms: Arms;
  eyes: 'open' | 'closed';
  mouth: 'smile' | 'open';
  bob: number;
}

export type FrontFrame = 'stand' | 'blink' | 'talk' | 'walkA' | 'walkB' | 'wave1' | 'wave2' | 'grooveA' | 'grooveB';
export type BackFrame = 'stand' | 'walkA' | 'walkB';
/** Requebrado do DJ: em pé, joelho dobrado e até o chão, balançando para os dois lados. */
export type DanceFrame = 'up1' | 'up2' | 'mid1' | 'mid2' | 'low1' | 'low2';

export interface AvatarSprite {
  anchorX: number;
  front: Record<FrontFrame, HTMLCanvasElement>;
  back: Record<BackFrame, HTMLCanvasElement>;
  dance?: Record<DanceFrame, HTMLCanvasElement>;
}

type Span = readonly [number, number, number];
type Pt = readonly [number, number];

// ---------- cabelo (vista de frente) ----------

interface HairShape {
  back?: Span[]; // atrás do corpo
  front: Span[];
  shade?: Pt[];
  light?: Pt[];
  backView?: Span[]; // extra na vista de costas
}

const HAIR: Record<HairStyle, HairShape> = {
  curto: {
    front: [
      [6, 8, 15], [7, 6, 17], [8, 5, 18], [9, 5, 18], [10, 5, 18],
      [11, 5, 7], [11, 10, 11], [11, 15, 18], [12, 5, 6], [12, 17, 18],
    ],
    shade: [[16, 10], [17, 10], [18, 10], [15, 11], [16, 11], [17, 11], [18, 11], [17, 12], [18, 12], [10, 11], [11, 11]],
    light: [[9, 6], [10, 6], [7, 7], [8, 7], [6, 8]],
  },
  longo: {
    back: [[12, 5, 18], [13, 5, 18], [14, 5, 18], [15, 5, 18], [16, 5, 18], [17, 5, 18], [18, 5, 18], [19, 5, 18], [20, 5, 18], [21, 5, 18], [22, 5, 18], [23, 5, 18], [24, 6, 17], [25, 6, 17]],
    front: [
      [6, 8, 15], [7, 6, 17], [8, 5, 18], [9, 5, 18], [10, 5, 18],
      [11, 4, 9], [11, 14, 19], [12, 4, 7], [12, 16, 19],
      [13, 4, 6], [13, 17, 19], [14, 4, 6], [14, 17, 19], [15, 4, 6], [15, 17, 19], [16, 4, 6], [16, 17, 19],
      [17, 4, 6], [17, 17, 19], [18, 4, 6], [18, 17, 19], [19, 4, 6], [19, 17, 19], [20, 4, 6], [20, 17, 19],
      [21, 4, 5], [21, 18, 19], [22, 4, 5], [22, 18, 19],
    ],
    shade: [[17, 13], [17, 14], [17, 15], [17, 16], [17, 17], [17, 18], [6, 13], [6, 14], [6, 15], [6, 16], [12, 11], [13, 11], [8, 11], [9, 11]],
    light: [[9, 6], [10, 6], [7, 7], [8, 7], [6, 8], [4, 14], [4, 15]],
    backView: [[20, 5, 18], [21, 5, 18], [22, 5, 18], [23, 5, 18], [24, 6, 17], [25, 6, 17], [26, 7, 16]],
  },
  coque: {
    front: [
      [3, 10, 13], [4, 9, 14], [5, 9, 14], [7, 7, 16], [8, 6, 17], [9, 5, 18], [10, 5, 8], [10, 15, 18],
      [11, 5, 6], [11, 17, 18],
    ],
    shade: [[13, 4], [14, 4], [14, 5], [16, 9], [17, 9], [18, 9], [17, 10], [18, 10], [17, 11], [18, 11]],
    light: [[10, 3], [10, 4], [8, 8], [9, 8], [7, 9]],
  },
  cacheado: {
    back: [[12, 3, 20], [13, 3, 20], [14, 3, 20], [15, 4, 19], [16, 4, 19], [17, 5, 18]],
    front: [
      [3, 8, 15], [4, 6, 17], [5, 4, 19], [6, 3, 20], [7, 3, 20], [8, 3, 20], [9, 3, 20], [10, 3, 20],
      [11, 3, 7], [11, 9, 10], [11, 13, 14], [11, 16, 20],
      [12, 3, 6], [12, 17, 20], [13, 3, 5], [13, 18, 20], [14, 3, 5], [14, 18, 20], [15, 4, 5], [15, 18, 19],
    ],
    shade: [[18, 9], [19, 9], [20, 9], [17, 11], [18, 11], [19, 11], [20, 12], [19, 13], [19, 14], [10, 10], [14, 10], [6, 10], [4, 12]],
    light: [[8, 4], [12, 4], [6, 6], [10, 6], [14, 6], [4, 8], [8, 8], [12, 8], [16, 7], [5, 11]],
  },
  raspado: {
    front: [[7, 8, 15], [8, 6, 17], [9, 6, 7], [9, 16, 17]],
    shade: [[16, 8], [17, 8], [16, 9], [17, 9]],
    light: [[9, 7], [10, 7]],
  },
  chanel: {
    front: [
      [6, 8, 15], [7, 6, 17], [8, 5, 18], [9, 5, 18], [10, 5, 18], [11, 5, 18],
      [12, 5, 6], [12, 17, 18], [13, 5, 6], [13, 17, 18], [14, 5, 6], [14, 17, 18], [15, 5, 6], [15, 17, 18],
      [16, 5, 6], [16, 17, 18], [17, 5, 6], [17, 17, 18], [18, 5, 7], [18, 16, 18], [19, 4, 7], [19, 16, 19],
    ],
    shade: [[17, 12], [17, 13], [17, 14], [17, 15], [17, 16], [17, 17], [7, 11], [9, 11], [11, 11], [13, 11], [15, 11], [17, 11]],
    light: [[9, 6], [10, 6], [7, 7], [8, 7], [6, 8], [5, 13]],
  },
  // Loiro, volume em cima e varrido para o lado (parte na esquerda, franja indo para a direita).
  dorian: {
    front: [
      [2, 11, 15], [3, 9, 17], [4, 7, 18], [5, 6, 19], [6, 5, 19], [7, 5, 19], [8, 5, 18],
      [9, 5, 6], [9, 10, 18], [10, 5, 5], [10, 13, 18], [11, 15, 18], [12, 17, 18],
    ],
    shade: [
      [18, 5], [19, 5], [18, 6], [19, 6], [18, 7], [19, 7], [17, 8], [18, 8],
      [16, 9], [17, 9], [18, 9], [16, 10], [17, 10], [18, 10], [16, 11], [17, 11], [18, 11], [17, 12], [18, 12],
      [10, 9], [11, 9], [13, 10], [14, 10],
    ],
    light: [[11, 2], [12, 2], [9, 3], [10, 3], [8, 4], [9, 4], [7, 5], [6, 6], [13, 3], [14, 4], [15, 5], [16, 6], [11, 5], [12, 6], [13, 7], [14, 8]],
  },
};

// ---------- partes do corpo ----------

function legs(p: Pix, s: Spec, pose: Legs) {
  const P = s.pants;
  if (pose === 'stand') {
    p.rect(8, 30 + Y0, 4, 8, P.base);
    p.rect(11, 31 + Y0, 1, 7, P.shade);
    p.rect(12, 30 + Y0, 4, 8, P.base);
    p.rect(15, 31 + Y0, 1, 7, P.shade);
    p.rect(7, 38 + Y0, 4, 2, s.shoes);
    p.rect(13, 38 + Y0, 4, 2, s.shoes);
    return;
  }
  const leftFwd = pose === 'walkA';
  const lh = leftFwd ? 9 : 7;
  const rh = leftFwd ? 7 : 9;
  p.rect(7, 30 + Y0, 4, lh, P.base);
  p.rect(10, 31 + Y0, 1, lh - 1, P.shade);
  p.rect(13, 30 + Y0, 4, rh, P.base);
  p.rect(16, 31 + Y0, 1, rh - 1, P.shade);
  p.rect(6, 30 + lh + Y0, 4, 2, s.shoes);
  p.rect(14, 30 + rh + Y0, 4, 2, s.shoes);
}

/** Pernas do DJ descendo: 1 = joelhos dobrados, 2 = agachado até o chão. */
function squatLegs(p: Pix, s: Spec, level: 1 | 2) {
  const P = s.pants;
  if (level === 1) {
    p.rect(6, 35, 4, 5, P.base);
    p.set(5, 37, P.base);
    p.rect(9, 36, 1, 4, P.shade);
    p.rect(14, 35, 4, 5, P.base);
    p.set(18, 37, P.base);
    p.rect(17, 36, 1, 4, P.shade);
    p.rect(5, 40, 5, 2, s.shoes);
    p.rect(14, 40, 5, 2, s.shoes);
  } else {
    p.rect(3, 34, 5, 3, P.base);
    p.rect(16, 34, 5, 3, P.base);
    p.rect(3, 37, 3, 3, P.base);
    p.rect(18, 37, 3, 3, P.base);
    p.row(36, 3, 7, P.shade);
    p.row(36, 16, 20, P.shade);
    p.rect(2, 40, 5, 2, s.shoes);
    p.rect(17, 40, 5, 2, s.shoes);
  }
}

function torso(p: Pix, s: Spec, dy: number) {
  const T = s.shirt;
  const y = Y0 + dy;
  p.rect(7, 21 + y, 10, 10, T.base);
  p.rect(16, 22 + y, 1, 8, T.shade);
  p.row(30 + y, 7, 16, T.shade);
  p.rect(10, 20 + y, 4, 1, s.skin.shade); // pescoço
  if (s.collar) {
    // suéter com a gola da camisa por fora (como na foto do Dorian)
    p.pts([[9, 21], [10, 21], [13, 21], [14, 21], [11, 21], [12, 21]], s.collar.base, 0, y);
    p.pts([[10, 22], [13, 22], [11, 22], [12, 22]], s.collar.shade, 0, y);
    p.pts([[11, 23], [12, 23]], s.shirt.shade, 0, y);
    // faixa natalina em zigue-zague no peito
    for (let x = 8; x <= 15; x++) p.set(x, (x % 2 ? 25 : 26) + y, '#f4f4f8');
    for (const x of [9, 12, 15]) p.set(x, 28 + y, '#e0414b');
    for (let x = 8; x <= 16; x += 2) p.set(x, 29 + y, T.shade); // barra canelada
  } else {
    p.row(21 + y, 10, 13, T.shade); // gola
  }
}

function arms(p: Pix, s: Spec, dy: number, pose: Arms) {
  const T = s.shirt;
  const k = s.skin;
  const y = Y0 + dy;
  // ombros
  p.pts([[6, 21], [5, 22], [6, 22]], T.base, 0, y);
  p.pts([[17, 21], [17, 22], [18, 22]], T.shade, 0, y);
  const swing = pose === 'walkA' ? 1 : pose === 'walkB' ? -1 : 0;
  // braço esquerdo (da tela)
  p.rect(4, 23 + y, 2, 6 + swing, T.base);
  p.rect(4, 29 + swing + y, 2, 2, k.base);
  if (pose === 'wave1' || pose === 'wave2') return; // braço direito vem depois da cabeça
  p.rect(18, 23 + y, 2, 6 - swing, T.shade);
  p.rect(18, 29 - swing + y, 2, 2, k.shade);
}

function waveArm(p: Pix, s: Spec, dy: number, pose: Arms) {
  const y = Y0 + dy;
  if (pose === 'wave1') {
    p.rect(19, 15 + y, 2, 8, s.shirt.shade);
    p.rect(19, 13 + y, 2, 2, s.skin.base);
  } else {
    p.rect(19, 17 + y, 2, 6, s.shirt.shade);
    p.rect(20, 15 + y, 2, 2, s.shirt.shade);
    p.rect(20, 13 + y, 2, 2, s.skin.base);
  }
}

function head(p: Pix, s: Spec, dy: number) {
  const K = s.skin;
  const y = Y0 + dy;
  p.rect(6, 8 + y, 12, 12, K.base);
  for (const [x, yy] of [[6, 8], [7, 8], [16, 8], [17, 8], [6, 9], [17, 9], [6, 19], [17, 19]] as const) p.set(x, yy + y, null);
  p.rect(17, 10 + y, 1, 9, K.shade);
  p.row(19 + y, 7, 16, K.shade);
  p.rect(5, 13 + y, 1, 2, K.base);
  p.rect(18, 13 + y, 1, 2, K.shade);
}

function face(p: Pix, s: Spec, dy: number, pose: Pose) {
  const y = Y0 + dy;
  if (pose.eyes === 'open') {
    p.rect(9, 13 + y, 1, 2, EYE);
    p.rect(14, 13 + y, 1, 2, EYE);
  } else {
    p.set(9, 14 + y, EYE);
    p.set(14, 14 + y, EYE);
    p.set(8, 14 + y, EYE);
    p.set(15, 14 + y, EYE);
  }
  p.set(12, 15 + y, s.skin.shade); // nariz
  p.set(8, 16 + y, s.skin.blush);
  p.set(15, 16 + y, s.skin.blush);
  if (pose.mouth === 'open') {
    p.rect(11, 16 + y, 2, 2, MOUTH);
    if (s.dorian) p.row(16 + y, 11, 12, TEETH);
  } else if (s.dorian) {
    p.pts([[10, 16], [13, 16], [11, 17], [12, 17]], MOUTH, 0, y);
    p.pts([[11, 16], [12, 16]], TEETH, 0, y);
  } else {
    p.pts([[10, 16], [13, 16], [11, 17], [12, 17]], MOUTH, 0, y);
  }
}

function hairFront(p: Pix, s: Spec, dy: number) {
  const h = HAIR[s.hairStyle];
  const y = Y0 + dy;
  const base = s.hairStyle === 'raspado' ? s.hair.shade : s.hair.base;
  p.spans(h.front, base, 0, y);
  if (h.shade) p.paintOver(h.shade, s.hair.shade, 0, y);
  if (h.light) p.paintOver(h.light, s.hair.light ?? s.hair.base, 0, y);
  if (s.hairStyle === 'coque') p.row(6 + y, 10, 13, HAT.red); // xuxinha
}

function hairBackLayer(p: Pix, s: Spec, dy: number) {
  const h = HAIR[s.hairStyle];
  if (h.back) p.spans(h.back, s.hair.shade, 0, Y0 + dy);
}

/** Vista de costas: a cabeça fica coberta de cabelo. */
function hairBackView(p: Pix, s: Spec, dy: number) {
  const h = HAIR[s.hairStyle];
  const y = Y0 + dy;
  if (s.hairStyle === 'raspado') {
    p.spans([[7, 8, 15], [8, 6, 17], [9, 6, 17], [10, 6, 17], [11, 6, 17], [12, 6, 17]], s.hair.shade, 0, y);
    return;
  }
  p.spans(h.front, s.hair.base, 0, y);
  p.spans([[10, 6, 17], [11, 6, 17], [12, 6, 17], [13, 5, 18], [14, 5, 18], [15, 6, 17], [16, 6, 17], [17, 7, 16]], s.hair.base, 0, y);
  if (h.back) p.spans(h.back, s.hair.base, 0, y);
  if (h.backView) p.spans(h.backView, s.hair.base, 0, y);
  if (s.hairStyle === 'chanel') p.spans([[18, 5, 18], [19, 5, 18]], s.hair.base, 0, y);
  // sombra do lado direito e brilho no alto
  for (let yy = 8; yy <= 26; yy++) {
    for (let x = 16; x <= 20; x++) if (p.get(x, yy + y) === s.hair.base && x >= 17) p.set(x, yy + y, s.hair.shade);
  }
  if (h.light) p.paintOver(h.light.filter(([, yy]) => yy < 10), s.hair.light ?? s.hair.base, 0, y);
  if (s.hairStyle === 'coque') p.row(6 + y, 10, 13, HAT.red);
}

function hat(p: Pix, s: Spec, dy: number, facing: 'front' | 'back') {
  const y = Y0 + dy;
  if (s.hat === 1) {
    // gorro de Papai Noel caindo para a direita
    p.spans([[6, 6, 17], [5, 7, 17], [4, 8, 17], [3, 10, 18], [2, 12, 19], [1, 14, 20], [2, 20, 21], [3, 20, 21]], HAT.red, 0, y);
    p.paintOver([[16, 4], [17, 4], [16, 5], [17, 5], [16, 6], [17, 6], [18, 3], [19, 2], [21, 2], [21, 3]], HAT.redShade, 0, y);
    p.rect(5, 7 + y, 14, 2, HAT.fur);
    p.pts([[6, 8], [8, 8], [10, 8], [12, 8], [14, 8], [16, 8], [18, 8]], HAT.furShade, 0, y);
    p.rect(20, 4 + y, 3, 3, HAT.fur);
    p.set(22, 6 + y, HAT.furShade);
  } else if (s.hat === 2) {
    // chifres de rena
    const left: Pt[] = [[8, 7], [7, 7], [7, 6], [7, 5], [6, 4], [6, 3], [5, 2], [5, 1], [8, 4], [9, 3], [9, 2], [5, 4], [4, 3]];
    const right: Pt[] = left.map(([x, yy]) => [23 - x, yy] as const);
    p.pts(left, HAT.antler, 0, y);
    p.pts(right, HAT.antler, 0, y);
    p.paintOver([[7, 7], [16, 7], [6, 3], [17, 3]], HAT.antlerShade, 0, y);
    if (facing === 'front') p.rect(11, 15 + y, 2, 2, HAT.nose);
  } else if (s.hat === 3) {
    // gorro de elfo apontando para a esquerda, com sininho
    p.spans([[6, 6, 17], [5, 6, 16], [4, 5, 14], [3, 4, 12], [2, 3, 9], [1, 3, 6]], HAT.elf, 0, y);
    p.paintOver([[14, 4], [15, 5], [16, 5], [16, 6], [17, 6], [12, 3], [9, 2]], HAT.elfShade, 0, y);
    p.rect(5, 7 + y, 14, 2, HAT.red);
    p.pts([[6, 8], [9, 8], [12, 8], [15, 8], [18, 8]], HAT.redShade, 0, y);
    p.rect(1, 0 + y, 2, 2, HAT.bell);
  }
}

// ---------- montagem ----------

function paintFront(s: Spec, pose: Pose): Pix {
  const p = new Pix(SPRITE_W, SPRITE_H);
  const dy = pose.bob;
  hairBackLayer(p, s, dy);
  legs(p, s, pose.legs);
  torso(p, s, dy);
  arms(p, s, dy, pose.arms);
  head(p, s, dy);
  face(p, s, dy, pose);
  hairFront(p, s, dy);
  hat(p, s, dy, 'front');
  if (pose.arms === 'wave1' || pose.arms === 'wave2') waveArm(p, s, dy, pose.arms);
  p.outline(OUTLINE);
  return p;
}

function paintBack(s: Spec, legPose: Legs): Pix {
  const p = new Pix(SPRITE_W, SPRITE_H);
  const dy = legPose === 'stand' ? 0 : 1;
  legs(p, s, legPose);
  torso(p, { ...s, collar: undefined }, dy);
  arms(p, s, dy, legPose);
  head(p, s, dy);
  hairBackView(p, s, dy);
  hat(p, s, dy, 'back');
  p.outline(OUTLINE);
  return p;
}

function specFor(look: Look | 'dorian'): Spec {
  if (look === 'dorian') {
    return {
      skin: DORIAN.skin,
      hair: DORIAN.hair,
      hairStyle: 'dorian',
      shirt: DORIAN.sweater,
      collar: DORIAN.collar,
      pants: DORIAN.pants,
      shoes: DORIAN.shoes,
      hat: 0,
      dorian: true,
    };
  }
  return {
    skin: SKINS[look.skin] ?? SKINS[0],
    hair: HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0],
    hairStyle: HAIR_STYLES[look.hair] ?? 'curto',
    shirt: SHIRTS[look.shirt] ?? SHIRTS[0],
    pants: PANTS,
    shoes: SHOES,
    hat: look.hat,
    dorian: false,
  };
}

// ---------- DJ: caixa de som no ombro ----------

const DJ_W = 40; // sprite mais largo para caber a caixa
const DJ_OX = 2; // onde o corpo começa dentro do sprite do DJ

/** Corpo do DJ segurando a caixa com o braço direito; level 0 = em pé, 1 = joelhos dobrados, 2 = até o chão. */
function dancerBody(s: Spec, level: 0 | 1 | 2, mouth: 'smile' | 'open', legPose: Legs = 'stand', bob = 0): Pix {
  const p = new Pix(SPRITE_W, SPRITE_H);
  const dy = level === 0 ? bob : level === 1 ? 4 : 8;
  hairBackLayer(p, s, dy);
  if (level === 0) legs(p, s, legPose);
  else squatLegs(p, s, level);
  torso(p, s, dy);
  arms(p, s, dy, 'wave1');
  head(p, s, dy);
  face(p, s, dy, { legs: legPose, arms: 'wave1', eyes: 'open', mouth, bob: dy });
  hairFront(p, s, dy);
  hat(p, s, dy, 'front');
  waveArm(p, s, dy, 'wave1');
  p.outline(OUTLINE);
  return p;
}

/** Junta corpo e caixa: a caixa vai primeiro, para a mão ficar por cima segurando. */
function withSpeaker(body: Pix, dy: number, pulse: boolean, sway: number): HTMLCanvasElement {
  const out = new Pix(DJ_W, SPRITE_H);
  out.blit(speakerPix(pulse), DJ_OX + sway + 19, 4 + dy);
  out.blit(body, DJ_OX + sway, 0);
  return out.toCanvas();
}

function buildDj(s: Spec): AvatarSprite {
  const stand = withSpeaker(dancerBody(s, 0, 'smile'), 0, false, 0);
  const walkA = withSpeaker(dancerBody(s, 0, 'smile', 'walkA', 1), 1, false, 0);
  const walkB = withSpeaker(dancerBody(s, 0, 'smile', 'walkB', 1), 1, true, 0);
  const dance: Record<DanceFrame, HTMLCanvasElement> = {
    up1: withSpeaker(dancerBody(s, 0, 'smile'), 0, false, -1),
    up2: withSpeaker(dancerBody(s, 0, 'open'), 0, true, 1),
    mid1: withSpeaker(dancerBody(s, 1, 'smile'), 4, false, -1),
    mid2: withSpeaker(dancerBody(s, 1, 'open'), 4, true, 1),
    low1: withSpeaker(dancerBody(s, 2, 'open'), 8, false, -1),
    low2: withSpeaker(dancerBody(s, 2, 'open'), 8, true, 1),
  };
  return {
    anchorX: DJ_OX + ANCHOR_X,
    front: {
      stand,
      blink: stand,
      talk: dance.up2,
      walkA,
      walkB,
      wave1: dance.up1,
      wave2: dance.up2,
      grooveA: dance.up1,
      grooveB: dance.up2,
    },
    back: { stand, walkA, walkB }, // o DJ nunca dá as costas para a pista
    dance,
  };
}

const cache = new Map<string, AvatarSprite>();

export function buildAvatar(look: Look | 'dorian', opts: { santaHat?: boolean; dj?: boolean } = {}): AvatarSprite {
  const key = JSON.stringify([look, opts.santaHat ?? false, opts.dj ?? false]);
  const hit = cache.get(key);
  if (hit) return hit;
  const s = specFor(look);
  if (opts.santaHat) s.hat = 1;
  if (opts.dj) {
    const dj = buildDj(s);
    cache.set(key, dj);
    return dj;
  }
  const base: Pose = { legs: 'stand', arms: 'stand', eyes: 'open', mouth: 'smile', bob: 0 };
  const sprite: AvatarSprite = {
    anchorX: ANCHOR_X,
    front: {
      grooveA: paintFront(s, { ...base, arms: 'walkA', bob: 1 }).toCanvas(),
      grooveB: paintFront(s, { ...base, arms: 'walkB' }).toCanvas(),
      stand: paintFront(s, base).toCanvas(),
      blink: paintFront(s, { ...base, eyes: 'closed' }).toCanvas(),
      talk: paintFront(s, { ...base, mouth: 'open' }).toCanvas(),
      walkA: paintFront(s, { ...base, legs: 'walkA', arms: 'walkA', bob: 1 }).toCanvas(),
      walkB: paintFront(s, { ...base, legs: 'walkB', arms: 'walkB', bob: 1 }).toCanvas(),
      wave1: paintFront(s, { ...base, arms: 'wave1' }).toCanvas(),
      wave2: paintFront(s, { ...base, arms: 'wave2', mouth: 'open' }).toCanvas(),
    },
    back: {
      stand: paintBack(s, 'stand').toCanvas(),
      walkA: paintBack(s, 'walkA').toCanvas(),
      walkB: paintBack(s, 'walkB').toCanvas(),
    },
  };
  cache.set(key, sprite);
  return sprite;
}
