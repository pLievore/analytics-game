// Buffer de pixels simples: desenha com retângulos e linhas, contorna e vira <canvas>.

export type Px = string | null;

const rgbaCache = new Map<string, [number, number, number, number]>();

export function hexToRgba(hex: string): [number, number, number, number] {
  let c = rgbaCache.get(hex);
  if (!c) {
    const h = hex.replace('#', '');
    const n = parseInt(h.slice(0, 6), 16);
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
    rgbaCache.set(hex, c);
  }
  return c;
}

export class Pix {
  readonly w: number;
  readonly h: number;
  private d: Px[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Array(w * h).fill(null);
  }

  set(x: number, y: number, c: Px) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[(y | 0) * this.w + (x | 0)] = c;
  }

  get(x: number, y: number): Px {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.d[y * this.w + x];
  }

  rect(x: number, y: number, w: number, h: number, c: Px) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
  }

  /** Linha horizontal de x0 a x1 (inclusive). */
  row(y: number, x0: number, x1: number, c: Px) {
    for (let i = x0; i <= x1; i++) this.set(i, y, c);
  }

  spans(list: readonly (readonly [number, number, number])[], c: Px, dx = 0, dy = 0) {
    for (const [y, x0, x1] of list) this.row(y + dy, x0 + dx, x1 + dx, c);
  }

  pts(list: readonly (readonly [number, number])[], c: Px, dx = 0, dy = 0) {
    for (const [x, y] of list) this.set(x + dx, y + dy, c);
  }

  /** Pinta só onde já existe pixel (para sombras e brilhos por cima). */
  paintOver(list: readonly (readonly [number, number])[], c: Px, dx = 0, dy = 0) {
    for (const [x, y] of list) if (this.get(x + dx, y + dy)) this.set(x + dx, y + dy, c);
  }

  /** Cola outro buffer por cima (pixels vazios do outro não apagam nada). */
  blit(src: Pix, dx: number, dy: number) {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c) this.set(x + dx, y + dy, c);
      }
    }
  }

  /** Pinta a partir de linhas de texto: cada letra é uma cor da paleta, '.' é vazio. */
  grid(rows: readonly string[], palette: Record<string, string>, dx = 0, dy = 0) {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = palette[row[x]];
        if (c) this.set(x + dx, y + dy, c);
      }
    });
  }

  /** Contorno de 1 px em volta de tudo que foi pintado. */
  outline(c: string) {
    const src = this.d.slice();
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? null : src[y * this.w + x]);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x]) continue;
        if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) this.d[y * this.w + x] = c;
      }
    }
  }

  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.d.length; i++) {
      const c = this.d[i];
      if (!c) continue;
      const [r, g, b, a] = hexToRgba(c);
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
