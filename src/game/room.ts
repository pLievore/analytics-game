// Sala isométrica de Natal (desenho original): piso, paredes, janela, quadro de dados,
// guirlanda, árvore e presentes. Tudo é pintado pixel a pixel uma vez só.

import { LIGHT_COLORS, OUTLINE, ROOM } from './palette';
import { hexToRgba, Pix } from './pix';

export const W = 320;
export const H = 256;
export const OX = 160; // canto do fundo do piso
export const OY = 92;
export const NI = 9; // azulejos no eixo i (desce para a direita)
export const NJ = 9; // azulejos no eixo j (desce para a esquerda)
export const WALL_H = 76;

/** Tapete 5x5 no meio da sala: a pista de dança. */
export const RUG = { from: 2, to: 7 };
export const onRug = (t: { i: number; j: number }) => t.i >= RUG.from && t.i < RUG.to && t.j >= RUG.from && t.j < RUG.to;

export const BLOCKED = new Set(['0,0', '1,0', '0,1']); // árvore e presentes

export function tileCenter(i: number, j: number) {
  return { x: OX + (i - j) * 16, y: OY + (i + j) * 8 + 8 };
}

export function screenToTile(x: number, y: number) {
  const dx = x - OX;
  const dy = y - OY;
  return { i: Math.floor((dx / 16 + dy / 8) / 2), j: Math.floor((dy / 8 - dx / 16) / 2) };
}

export function walkable(i: number, j: number) {
  return i >= 0 && j >= 0 && i < NI && j < NJ && !BLOCKED.has(`${i},${j}`);
}

export interface LightPoint {
  x: number;
  y: number;
  color: number;
}

export interface RoomArt {
  canvas: HTMLCanvasElement;
  lights: LightPoint[];
  treeLights: LightPoint[];
  window: { x0: number; x1: number; y0: number; y1: number };
}

const frac = (v: number) => v - Math.floor(v);

function floorColor(fi: number, fj: number): string {
  // tapete 5x5 no meio (pista de dança)
  const { from, to } = RUG;
  if (fi >= from && fi < to && fj >= from && fj < to) {
    const e = Math.min(fi - from, to - fi, fj - from, to - fj);
    if (e < 0.13) return ROOM.rugGold;
    if (e < 0.22) return ROOM.rugDark;
    const c = (from + to) / 2;
    const r = Math.max(Math.abs(fi - c), Math.abs(fj - c));
    if (r > 1.92 && r < 2.04) return ROOM.rugCream;
    if (r > 1.34 && r < 1.44) return ROOM.rugGold;
    if (r > 0.76 && r < 0.86) return ROOM.rugCream;
    if (r < 0.24) return ROOM.rugGold;
    return ROOM.rug;
  }
  if (frac(fi) < 0.055 || frac(fj) < 0.055) return ROOM.floorLine;
  // tábuas: duas por azulejo, no sentido de i
  if (Math.abs(frac(fj) - 0.5) < 0.03) return ROOM.floorLine;
  return (Math.floor(fi) + Math.floor(fj)) % 2 === 0 ? ROOM.floorA : ROOM.floorB;
}

/** Cor da parede no ponto (a = distância ao longo da parede em px, h = altura). */
function wallColor(side: 'L' | 'R', a: number, h: number): string | null {
  const L = side === 'L';
  if (h > WALL_H) return L ? ROOM.rim : ROOM.rimR;
  if (h < 2.5) return ROOM.cap;
  if (h < 24) {
    if (frac(a / 16) < 0.07) return L ? ROOM.wallLLow : ROOM.wallRLow;
    return L ? '#332d6c' : '#29245b';
  }
  if (h < 27) return L ? ROOM.rail : ROOM.railR;
  if (frac(a / 12) < 0.17) return L ? ROOM.wallLStripe : ROOM.wallRStripe;
  return L ? ROOM.wallL : ROOM.wallR;
}

// Janela na parede da direita (b = distância ao longo da parede).
const WIN = { b0: 36, b1: 80, h0: 30, h1: 66, frame: 3 };

// Meias de Natal penduradas na parede da direita, depois da janela.
const STOCKINGS = [102, 116, 130];

function stocking(b: number, h: number): string | null {
  if (h >= 56 && h < 58 && b >= 98 && b < 142) return h < 57 ? ROOM.gold : ROOM.goldShade; // varal
  for (const [k, b0] of STOCKINGS.entries()) {
    const color = k % 2 ? ROOM.treeA : ROOM.curtain;
    const shade = k % 2 ? ROOM.treeB : ROOM.curtainShade;
    if (b >= b0 + 2 && b < b0 + 4 && h >= 54 && h < 56) return ROOM.goldShade; // pregador
    if (b >= b0 && b < b0 + 7 && h >= 49 && h < 54) return h < 50.5 ? '#d3d6e2' : '#f7f7fb'; // barra branca
    if (b >= b0 && b < b0 + 6 && h >= 40 && h < 49) return b >= b0 + 5 ? shade : color; // cano
    if (b >= b0 + 1 && b < b0 + 10 && h >= 35 && h < 41) return h < 36.5 ? shade : color; // pé
  }
  return null;
}

function rightWallDecor(b: number, h: number): string | 'hole' | null {
  const st = stocking(b, h);
  if (st) return st;
  const inWin = b >= WIN.b0 && b < WIN.b1 && h >= WIN.h0 && h < WIN.h1;
  if (inWin) {
    const inner = b >= WIN.b0 + WIN.frame && b < WIN.b1 - WIN.frame && h >= WIN.h0 + WIN.frame && h < WIN.h1 - WIN.frame;
    const mullV = Math.abs(b - (WIN.b0 + WIN.b1) / 2) < 1.2;
    const mullH = Math.abs(h - (WIN.h0 + WIN.h1) / 2) < 1;
    if (inner && !mullV && !mullH) return 'hole';
    return h < WIN.h0 + 1.5 || b > WIN.b1 - 1.5 ? ROOM.windowShade : ROOM.windowFrame;
  }
  // parapeito
  if (h >= WIN.h0 - 3 && h < WIN.h0 && b >= WIN.b0 - 3 && b < WIN.b1 + 3) return h < WIN.h0 - 2 ? ROOM.windowShade : ROOM.sill;
  // bandô e cortinas
  if (h >= WIN.h1 + 1 && h < WIN.h1 + 7 && b >= WIN.b0 - 8 && b < WIN.b1 + 8) {
    return frac(b / 4) < 0.25 ? ROOM.curtainShade : ROOM.curtain;
  }
  const leftC = b >= WIN.b0 - 8 && b < WIN.b0 - 1;
  const rightC = b >= WIN.b1 + 1 && b < WIN.b1 + 8;
  if ((leftC || rightC) && h >= WIN.h0 - 8 && h < WIN.h1 + 1) {
    if (Math.abs(h - 40) < 1.5) return ROOM.rugGold; // amarração
    return frac(b / 3) < 0.34 ? ROOM.curtainShade : ROOM.curtain;
  }
  return null;
}

// Quadro com gráfico de barras na parede da esquerda (a cresce para a esquerda na tela).
const POSTER = { a0: 40, a1: 86, h0: 34, h1: 68 };
const BARS = [
  { a0: 74, a1: 79, top: 46, color: '#17ccf9' },
  { a0: 66, a1: 71, top: 51, color: '#ffdc37' },
  { a0: 58, a1: 63, top: 56, color: '#ff7375' },
  { a0: 50, a1: 55, top: 61, color: '#00eb5e' },
];

function leftWallDecor(a: number, h: number): string | null {
  const P = POSTER;
  if (a >= P.a0 && a < P.a1 && h >= P.h0 && h < P.h1) {
    const edge = Math.min(a - P.a0, P.a1 - a, h - P.h0, P.h1 - h);
    if (edge < 1.2) return ROOM.posterFrameShade;
    if (edge < 2.6) return ROOM.posterFrame;
    for (const bar of BARS) if (a >= bar.a0 && a < bar.a1 && h >= 39 && h < bar.top) return bar.color;
    if (h >= 38 && h < 39 && a >= 46 && a < 82) return '#5b5676';
    if (h >= 63 && h < 64.2 && a >= 62 && a < 80) return '#5b5676'; // "título"
    // estrela em cima da maior barra
    const sx = a - 52.5;
    const sy = h - 64;
    if ((Math.abs(sx) < 0.8 && Math.abs(sy) < 2.2) || (Math.abs(sy) < 0.8 && Math.abs(sx) < 2.2)) return ROOM.gold;
    return ROOM.posterPaper;
  }
  // guirlanda
  const ga = a - 118;
  const gh = (h - 50) * 1.05;
  const d = Math.sqrt(ga * ga + gh * gh);
  if (d >= 4 && d < 8.5) {
    if (h < 47 && Math.abs(ga) < 2.4) return ROOM.curtain; // laço
    const ang = Math.atan2(gh, ga);
    if (frac((ang / (Math.PI * 2)) * 9) < 0.18 && d > 5 && d < 7.5) return '#ff3b3b';
    return d > 7 ? ROOM.treeB : ROOM.treeA;
  }
  if (h >= 43 && h < 46 && Math.abs(ga) < 3.5 && Math.abs(ga) > 0.6) return ROOM.curtain; // pontas do laço
  return null;
}

function paintRoom(ctx: CanvasRenderingContext2D) {
  const img = ctx.createImageData(W, H);
  const put = (x: number, y: number, hex: string) => {
    const [r, g, b, a] = hexToRgba(hex);
    const k = (y * W + x) * 4;
    img.data[k] = r;
    img.data[k + 1] = g;
    img.data[k + 2] = b;
    img.data[k + 3] = a;
  };
  const leftEnd = 16 * NJ;
  const rightEnd = 16 * NI;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - OX;
      const dy = y + 0.5 - OY;
      const fi = (dx / 16 + dy / 8) / 2;
      const fj = (dy / 8 - dx / 16) / 2;
      if (fi >= 0 && fj >= 0 && fi < NI && fj < NJ) {
        put(x, y, floorColor(fi, fj));
        continue;
      }
      // espessura do piso nas bordas da frente
      const frontL = 16 * NJ + dx / 2; // borda frente-esquerda
      const frontR = 16 * NI - dx / 2; // borda frente-direita
      if (dx >= -leftEnd && dx < 0 && dy >= frontL && dy < frontL + 6) {
        put(x, y, dy < frontL + 1 ? ROOM.floorLine : ROOM.floorEdgeL);
        continue;
      }
      if (dx >= 0 && dx < rightEnd && dy >= frontR && dy < frontR + 6) {
        put(x, y, dy < frontR + 1 ? ROOM.floorLine : ROOM.floorEdgeR);
        continue;
      }
      // paredes
      if (dx < 0 && -dx <= leftEnd) {
        const a = -dx;
        const h = a / 2 - dy;
        if (h > 0 && h <= WALL_H + 3) {
          const deco = h <= WALL_H ? leftWallDecor(a, h) : null;
          put(x, y, deco ?? wallColor('L', a, h)!);
          continue;
        }
      }
      if (dx >= 0 && dx <= rightEnd) {
        const b = dx;
        const h = b / 2 - dy;
        if (h > 0 && h <= WALL_H + 3) {
          const deco = h <= WALL_H ? rightWallDecor(b, h) : null;
          if (deco === 'hole') continue; // janela: deixa ver o céu de fundo
          put(x, y, deco ?? wallColor('R', b, h)!);
          continue;
        }
      }
      // pontas das paredes (espessura)
      if (dx < -leftEnd && dx >= -leftEnd - 3) {
        const a = -dx;
        const h = a / 2 - dy;
        if (h > -6 && h <= WALL_H + 3) put(x, y, ROOM.cap);
      } else if (dx > rightEnd && dx <= rightEnd + 3) {
        const h = dx / 2 - dy;
        if (h > -6 && h <= WALL_H + 3) put(x, y, ROOM.cap);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- árvore ----------

function paintTree(): { pix: Pix; lights: { x: number; y: number }[] } {
  const p = new Pix(46, 70);
  const cx = 22.5;
  // vaso
  for (let r = 0; r < 8; r++) {
    const hw = 7 - Math.floor(r / 3);
    for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
      p.set(x, 60 + r, x > cx + hw - 4 ? ROOM.potShade : ROOM.pot);
    }
  }
  p.row(60, 15, 29, ROOM.gold);
  p.row(63, 16, 28, ROOM.goldShade);
  // tronco
  p.rect(20, 55, 5, 5, ROOM.trunk);
  // três andares de galhos
  const tiers = [
    { top: 38, bottom: 56, a: 6, b: 21 },
    { top: 24, bottom: 43, a: 4, b: 17 },
    { top: 10, bottom: 29, a: 1, b: 12 },
  ];
  for (const t of tiers) {
    for (let r = t.top; r <= t.bottom; r++) {
      const k = (r - t.top) / (t.bottom - t.top);
      const hw = t.a + (t.b - t.a) * k;
      const x0 = Math.round(cx - hw);
      const x1 = Math.round(cx + hw);
      for (let x = x0; x < x1; x++) {
        if (r >= t.bottom - 1 && (x + r) % 4 === 0) continue; // barra recortada
        const rel = (x - cx) / hw;
        p.set(x, r, rel > 0.35 ? ROOM.treeB : rel < -0.55 ? ROOM.treeC : ROOM.treeA);
      }
    }
  }
  // festão dourado em diagonal
  for (const [x0, y0, len] of [[10, 50, 22], [13, 36, 16], [16, 23, 10]] as const) {
    for (let s = 0; s < len; s += 2) p.paintOver([[x0 + s, y0 - Math.floor(s / 3)]], ROOM.gold);
  }
  // bolas fixas
  const balls: [number, number, string][] = [
    [12, 52, '#ff3b3b'], [33, 51, '#17ccf9'], [22, 45, '#ffdc37'], [16, 39, '#878dfa'],
    [29, 37, '#ff3b3b'], [20, 31, '#17ccf9'], [26, 26, '#ffdc37'], [18, 19, '#ff7375'], [27, 54, '#878dfa'],
  ];
  for (const [x, y, c] of balls) {
    p.rect(x, y, 2, 2, c);
    p.set(x, y, '#ffffff');
  }
  // estrela
  p.spans([[2, 22, 23], [3, 22, 23], [4, 18, 27], [5, 19, 26], [6, 20, 25], [7, 19, 21], [7, 24, 26], [8, 18, 19], [8, 26, 27]], ROOM.gold);
  p.paintOver([[24, 5], [25, 5], [25, 4], [26, 4], [24, 6], [25, 7], [26, 8]], ROOM.goldShade);
  p.outline(OUTLINE);
  const lights = [
    [9, 47], [15, 49], [24, 50], [31, 47], [36, 53], [11, 34], [19, 35], [26, 33], [31, 30],
    [14, 25], [21, 23], [28, 22], [19, 15], [24, 17],
  ].map(([x, y]) => ({ x, y }));
  return { pix: p, lights };
}

// ---------- presentes (caixas isométricas) ----------

function paintBox(ctx: CanvasRenderingContext2D, cx: number, by: number, w: number, hgt: number, colors: { top: string; left: string; right: string; ribbon: string; ribbonShade: string }) {
  const p = new Pix(2 * w + 4, w + hgt + 10);
  const ox = w + 2; // centro x dentro do buffer
  const oy = w + hgt + 7; // base (ponta de baixo) dentro do buffer
  for (let yy = 0; yy < p.h; yy++) {
    for (let xx = 0; xx < p.w; xx++) {
      const x = xx + 0.5 - ox;
      const y = yy + 0.5 - oy;
      const ax = Math.abs(x);
      if (ax >= w) continue;
      const lower = -ax / 2; // borda de baixo das faces laterais
      // faces laterais
      if (y <= lower && y > lower - hgt) {
        const left = x < 0;
        const rib = Math.abs(ax - w / 2) < 1;
        p.set(xx, yy, rib ? colors.ribbonShade : left ? colors.left : colors.right);
        continue;
      }
      // tampa: losango centrado em (0, -w/2 - hgt)
      const ty = y + w / 2 + hgt;
      if (ax / w + Math.abs(ty) / (w / 2) <= 1) {
        const u = x / 2 + ty; // eixos da tampa
        const v = ty - x / 2;
        const rib = Math.abs(u) < 1 || Math.abs(v) < 1;
        p.set(xx, yy, rib ? colors.ribbon : colors.top);
      }
    }
  }
  // laço
  const topY = oy - w / 2 - hgt;
  p.pts([[ox - 3, topY - 2], [ox - 2, topY - 3], [ox - 2, topY - 2], [ox + 1, topY - 3], [ox + 1, topY - 2], [ox + 2, topY - 2], [ox - 1, topY - 1], [ox, topY - 1]], colors.ribbon);
  p.outline(OUTLINE);
  ctx.drawImage(p.toCanvas(), Math.round(cx - ox), Math.round(by - oy));
}

// ---------- luzinhas no alto das paredes ----------

function lightPath(): { pts: LightPoint[]; wire: { x: number; y: number }[] } {
  const pts: LightPoint[] = [];
  const wire: { x: number; y: number }[] = [];
  const sag = (s: number) => 3 * Math.sin((Math.PI * (s % 24)) / 24);
  for (let s = 2; s <= 16 * NJ - 2; s++) {
    const h = WALL_H - 3 - sag(s);
    const x = OX - s;
    const y = Math.round(OY + s / 2 - h);
    wire.push({ x, y });
    if (s % 8 === 4) pts.push({ x, y: y + 1, color: pts.length % LIGHT_COLORS.length });
  }
  for (let s = 2; s <= 16 * NI - 2; s++) {
    const h = WALL_H - 3 - sag(s);
    const x = OX + s;
    const y = Math.round(OY + s / 2 - h);
    wire.push({ x, y });
    if (s % 8 === 4) pts.push({ x, y: y + 1, color: pts.length % LIGHT_COLORS.length });
  }
  return { pts, wire };
}

export function renderRoom(): RoomArt {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  paintRoom(ctx);

  const { pts, wire } = lightPath();
  ctx.fillStyle = '#1d3a2a';
  for (const w of wire) ctx.fillRect(w.x, w.y, 1, 1);

  const tree = paintTree();
  const base = tileCenter(0, 0);
  const tx = Math.round(base.x - 23);
  const ty = Math.round(base.y + 4 - 70);
  ctx.drawImage(tree.pix.toCanvas(), tx, ty);

  // presentes perto da árvore (do fundo para a frente)
  const t10 = tileCenter(1, 0);
  const t01 = tileCenter(0, 1);
  paintBox(ctx, t10.x + 5, t10.y - 2, 6, 6, { top: '#ffe98a', left: '#ffdc37', right: '#d6af18', ribbon: '#ff3b3b', ribbonShade: '#c42c3c' });
  paintBox(ctx, t10.x - 3, t10.y + 3, 9, 9, { top: '#5cff9a', left: '#00eb5e', right: '#00a443', ribbon: '#2a2457', ribbonShade: '#1b1433' });
  paintBox(ctx, t01.x - 4, t01.y - 1, 7, 11, { top: '#8fe6ff', left: '#17ccf9', right: '#0b96bc', ribbon: '#ffffff', ribbonShade: '#d3d6e2' });
  paintBox(ctx, t01.x + 5, t01.y + 4, 5, 5, { top: '#ffb0b1', left: '#ff7375', right: '#d6494e', ribbon: '#ffdc37', ribbonShade: '#d6a91a' });

  const winTop = OY + WIN.b0 / 2 - WIN.h1;
  return {
    canvas,
    lights: pts,
    treeLights: tree.lights.map((l, k) => ({ x: tx + l.x, y: ty + l.y, color: k % LIGHT_COLORS.length })),
    window: { x0: OX + WIN.b0, x1: OX + WIN.b1, y0: winTop, y1: OY + WIN.b1 / 2 - WIN.h0 },
  };
}
