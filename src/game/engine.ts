// Motor da sala: desenha o cenário, anima os bonequinhos e cuida do balão do Dorian.

import type { PublicPerson } from '@/lib/types';
import { ANCHOR_X, ANCHOR_Y, buildAvatar, type AvatarSprite, type FrontFrame } from './avatar';
import { CONFETTI_COLORS, LIGHT_COLORS, OUTLINE, ROOM } from './palette';
import { Pix } from './pix';
import { H, NI, NJ, renderRoom, screenToTile, tileCenter, W, walkable, type RoomArt } from './room';

type Tile = { i: number; j: number };

interface Actor {
  id: string;
  name: string;
  lookKey: string;
  sprite: AvatarSprite;
  isDorian: boolean;
  i: number;
  j: number;
  path: Tile[];
  facing: 'front' | 'back';
  flip: boolean;
  idleFor: number;
  walkT: number;
  blinkIn: number;
  blinkFor: number;
  wave: number;
  alpha: number;
}

export interface RoomUi {
  bubble: HTMLElement;
  bubbleText: HTMLElement;
  tail: HTMLElement;
  dorianTag: HTMLElement;
  tip: HTMLElement;
}

interface Flake {
  x: number;
  y: number;
  v: number;
  drift: number;
  phase: number;
  s: number;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  w: number;
}

export const DORIAN_ID = '__dorian__';
const SPEED = 2.3; // azulejos por segundo
const CHARS_PER_SEC = 40;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const key = (i: number, j: number) => i * 32 + j;

function findPath(from: Tile, to: Tile, avoid: Set<number>): Tile[] | null {
  if (!walkable(to.i, to.j)) return null;
  const prev = new Map<number, number>();
  const start = key(from.i, from.j);
  prev.set(start, -1);
  const queue: Tile[] = [from];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  while (queue.length) {
    const c = queue.shift()!;
    if (c.i === to.i && c.j === to.j) {
      const path: Tile[] = [];
      let k = key(c.i, c.j);
      while (k !== start) {
        path.unshift({ i: Math.floor(k / 32), j: k % 32 });
        k = prev.get(k)!;
      }
      return path;
    }
    for (const [di, dj] of dirs) {
      const ni = c.i + di;
      const nj = c.j + dj;
      const k = key(ni, nj);
      if (prev.has(k) || !walkable(ni, nj) || (avoid.has(k) && !(ni === to.i && nj === to.j))) continue;
      if (di && dj && (!walkable(c.i + di, c.j) || !walkable(c.i, c.j + dj))) continue; // sem cortar quina
      prev.set(k, key(c.i, c.j));
      queue.push({ i: ni, j: nj });
    }
  }
  return null;
}

function makeMoon(): HTMLCanvasElement {
  const p = new Pix(15, 15);
  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < 15; x++) {
      const d = Math.hypot(x - 7, y - 7);
      if (d < 6.6) p.set(x, y, Math.hypot(x - 10, y - 5) < 6.2 ? '#fdf6d8' : '#e9dfb4');
    }
  }
  p.pts([[5, 8], [6, 8], [8, 10], [4, 5]], '#d8cc9c');
  return p.toCanvas();
}

function makeShadow(): HTMLCanvasElement {
  const p = new Pix(16, 6);
  p.row(0, 4, 11, '#000000');
  p.row(1, 1, 14, '#000000');
  p.row(2, 0, 15, '#000000');
  p.row(3, 1, 14, '#000000');
  p.row(4, 4, 11, '#000000');
  return p.toCanvas();
}

function makeArrow(): HTMLCanvasElement {
  const p = new Pix(9, 8);
  p.spans([[1, 3, 5], [2, 3, 5], [3, 1, 7], [4, 2, 6], [5, 3, 5], [6, 4, 4]], '#00eb5e');
  p.pts([[3, 1], [3, 2], [1, 3]], '#9dffc2');
  p.outline(OUTLINE);
  return p.toCanvas();
}

function makeTileMark(): HTMLCanvasElement {
  const p = new Pix(32, 16);
  for (let r = 0; r < 16; r++) {
    const hw = r < 8 ? 2 * (r + 1) : 2 * (16 - r);
    p.set(16 - hw, r, '#ffffff');
    p.set(16 - hw + 1, r, '#ffffff');
    p.set(15 + hw, r, '#ffffff');
    p.set(15 + hw - 1, r, '#ffffff');
  }
  return p.toCanvas();
}

export class RoomEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ui: RoomUi;
  private room: RoomArt;
  private moon = makeMoon();
  private shadow = makeShadow();
  private arrow = makeArrow();
  private tileMark = makeTileMark();
  private flakes: Flake[] = [];
  private stars: { x: number; y: number; p: number }[] = [];
  private actors = new Map<string, Actor>();
  private dorian: Actor;
  private myPid: string | null = null;
  private raf = 0;
  private last = 0;
  private t = 0;
  private speech: { text: string; shown: number; hideAt: number | null } | null = null;
  private lastShown = -1;
  private confetti: Bit[] = [];
  private mark: (Tile & { until: number }) | null = null;
  private tip: { id: string; until: number } | null = null;
  private reduced = false;
  private populated = false;

  onDorianTap?: () => void;
  onBlip?: () => void;

  constructor(canvas: HTMLCanvasElement, ui: RoomUi) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.ui = ui;
    this.room = renderRoom();
    this.reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let k = 0; k < 70; k++) {
      this.flakes.push({ x: rand(0, W), y: rand(0, H), v: rand(7, 16), drift: rand(2, 6), phase: rand(0, 6), s: Math.random() < 0.18 ? 2 : 1 });
    }
    for (let k = 0; k < 40; k++) this.stars.push({ x: Math.floor(rand(0, W)), y: Math.floor(rand(0, 120)), p: rand(0, 6) });
    this.dorian = this.newActor(DORIAN_ID, 'Dorian', buildAvatar('dorian'), { i: 3, j: 2 }, true);
    this.dorian.alpha = 1;
    this.actors.set(DORIAN_ID, this.dorian);
  }

  start() {
    this.canvas.addEventListener('pointerdown', this.onPointer);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointer);
  }

  // ---------- API usada pela página ----------

  setPeople(list: PublicPerson[]) {
    const keep = new Set<string>([DORIAN_ID]);
    for (const p of list.slice(0, 40)) {
      keep.add(p.pid);
      const lookKey = JSON.stringify(p.look);
      const ex = this.actors.get(p.pid);
      if (ex) {
        ex.name = p.firstName;
        if (ex.lookKey !== lookKey) {
          ex.sprite = buildAvatar(p.look);
          ex.lookKey = lookKey;
        }
        continue;
      }
      const a = this.newActor(p.pid, p.firstName, buildAvatar(p.look), this.freeTile() ?? { i: 6, j: 6 }, false);
      a.lookKey = lookKey;
      if (!this.populated) a.alpha = 1; // quem já estava na festa aparece direto; só quem chega depois surge aos poucos
      this.actors.set(p.pid, a);
    }
    for (const id of [...this.actors.keys()]) if (!keep.has(id)) this.actors.delete(id);
    if (list.length) this.populated = true;
  }

  setMe(pid: string | null) {
    this.myPid = pid;
  }

  say(text: string, opts: { wave?: boolean; instant?: boolean } = {}) {
    this.speech = { text, shown: this.reduced || opts.instant ? text.length : 0, hideAt: null };
    this.lastShown = -1;
    if (this.dorian.path.length > 1) this.dorian.path = this.dorian.path.slice(0, 1);
    if (opts.wave) this.dorian.wave = 1.3;
    this.ui.bubble.classList.add('is-on');
  }

  celebrate() {
    this.dorian.wave = 2;
    if (this.reduced) return;
    for (let k = 0; k < 90; k++) {
      this.confetti.push({
        x: rand(0, W),
        y: rand(-60, -2),
        vx: rand(-18, 18),
        vy: rand(15, 55),
        c: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
        w: Math.random() < 0.5 ? 2 : 1,
      });
    }
  }

  // ---------- internos ----------

  private newActor(id: string, name: string, sprite: AvatarSprite, at: Tile, isDorian: boolean): Actor {
    return {
      id,
      name,
      lookKey: '',
      sprite,
      isDorian,
      i: at.i,
      j: at.j,
      path: [],
      facing: 'front',
      flip: Math.random() < 0.5,
      idleFor: rand(1, 5),
      walkT: 0,
      blinkIn: rand(1, 4),
      blinkFor: 0,
      wave: 0,
      alpha: 0,
    };
  }

  private occupied(except?: Actor): Set<number> {
    const s = new Set<number>();
    for (const a of this.actors.values()) {
      if (a === except) continue;
      s.add(key(Math.round(a.i), Math.round(a.j)));
      const end = a.path.at(-1);
      if (end) s.add(key(end.i, end.j));
    }
    return s;
  }

  private freeTile(): Tile | null {
    const occ = this.occupied();
    const free: Tile[] = [];
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) if (walkable(i, j) && !occ.has(key(i, j))) free.push({ i, j });
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  private wander(a: Actor) {
    const from = { i: Math.round(a.i), j: Math.round(a.j) };
    const occ = this.occupied(a);
    const options: Tile[] = [];
    for (let di = -3; di <= 3; di++) {
      for (let dj = -3; dj <= 3; dj++) {
        const i = from.i + di;
        const j = from.j + dj;
        if ((di || dj) && walkable(i, j) && !occ.has(key(i, j))) options.push({ i, j });
      }
    }
    a.idleFor = a.isDorian ? rand(5, 10) : rand(3, 10);
    if (!options.length) return;
    const target = options[Math.floor(Math.random() * options.length)];
    const path = findPath(from, target, occ);
    if (path) a.path = path;
  }

  private onPointer = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    for (const a of this.sorted().reverse()) {
      const p = tileCenter(a.i, a.j);
      if (x >= p.x - 10 && x <= p.x + 10 && y >= p.y - 42 && y <= p.y + 3) {
        if (a.isDorian) {
          a.wave = 1;
          this.onDorianTap?.();
        } else {
          this.tip = { id: a.id, until: this.t + 2.5 };
          this.ui.tip.textContent = a.id === this.myPid ? `${a.name} (você)` : a.name;
        }
        return;
      }
    }
    const t = screenToTile(x, y);
    if (!walkable(t.i, t.j)) return;
    const who = (this.myPid && this.actors.get(this.myPid)) || this.dorian;
    const path = findPath({ i: Math.round(who.i), j: Math.round(who.j) }, t, new Set());
    if (path) {
      who.path = path;
      who.idleFor = rand(8, 14);
      this.mark = { ...t, until: this.t + 0.6 };
    }
  };

  private sorted(): Actor[] {
    return [...this.actors.values()].sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - a.j - (b.i - b.j));
  }

  private frame = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.t += dt;
    this.update(dt);
    this.draw();
    this.syncUi();
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(dt: number) {
    for (const f of this.flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(this.t * 0.9 + f.phase) * f.drift * dt;
      if (f.y > H) {
        f.y = -2;
        f.x = rand(0, W);
      }
      if (f.x < -2) f.x = W;
      if (f.x > W + 2) f.x = 0;
    }

    const speaking = !!this.speech && this.speech.shown < this.speech.text.length;
    for (const a of this.actors.values()) {
      a.alpha = Math.min(1, a.alpha + dt * 2);
      a.blinkIn -= dt;
      a.blinkFor -= dt;
      if (a.blinkIn <= 0) {
        a.blinkFor = 0.14;
        a.blinkIn = rand(2, 5);
      }
      a.wave = Math.max(0, a.wave - dt);
      if (a.path.length) {
        const target = a.path[0];
        const di = target.i - a.i;
        const dj = target.j - a.j;
        const dist = Math.hypot(di, dj);
        const sx = di - dj;
        const sy = di + dj;
        a.facing = sy < -0.01 ? 'back' : 'front';
        if (Math.abs(sx) > 0.01) a.flip = sx < 0;
        const step = SPEED * dt;
        if (dist <= step) {
          a.i = target.i;
          a.j = target.j;
          a.path.shift();
          if (!a.path.length) a.facing = 'front';
        } else {
          a.i += (di / dist) * step;
          a.j += (dj / dist) * step;
        }
        a.walkT += dt;
      } else {
        a.walkT = 0;
        if (!(a.isDorian && (speaking || a.wave > 0))) {
          a.idleFor -= dt;
          if (a.idleFor <= 0) this.wander(a);
        }
      }
    }

    if (this.speech) {
      const s = this.speech;
      if (s.shown < s.text.length) {
        s.shown = Math.min(s.text.length, s.shown + CHARS_PER_SEC * dt);
        if (s.shown >= s.text.length) s.hideAt = this.t + Math.min(10, Math.max(4, s.text.length * 0.07));
      } else if (s.hideAt !== null && this.t > s.hideAt) {
        this.speech = null;
        this.ui.bubble.classList.remove('is-on');
      }
    }

    for (const b of this.confetti) {
      b.vy += 40 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.confetti = this.confetti.filter((b) => b.y < H + 4);
    if (this.mark && this.t > this.mark.until) this.mark = null;
    if (this.tip && this.t > this.tip.until) this.tip = null;
  }

  private frameFor(a: Actor): HTMLCanvasElement {
    if (a.path.length) {
      const seq = ['walkA', 'stand', 'walkB', 'stand'] as const;
      const f = seq[Math.floor(a.walkT * 8) % 4];
      return a.facing === 'back' ? a.sprite.back[f] : a.sprite.front[f];
    }
    if (a.wave > 0) return a.sprite.front[Math.floor(a.wave * 5) % 2 ? 'wave1' : 'wave2'];
    if (a.isDorian && this.speech && this.speech.shown < this.speech.text.length) {
      return a.sprite.front[Math.floor(this.t * 9) % 2 ? 'talk' : 'stand'];
    }
    const f: FrontFrame = a.blinkFor > 0 ? 'blink' : 'stand';
    return a.sprite.front[f];
  }

  private draw() {
    const c = this.ctx;
    c.globalAlpha = 1;
    c.fillStyle = ROOM.bgTop;
    c.fillRect(0, 0, W, 64);
    c.fillStyle = ROOM.bgMid;
    c.fillRect(0, 64, W, 72);
    c.fillStyle = ROOM.bgBottom;
    c.fillRect(0, 136, W, H - 136);
    for (const s of this.stars) {
      c.fillStyle = Math.sin(this.t * 2 + s.p) > 0.3 ? '#ffffff' : '#6f68a8';
      c.fillRect(s.x, s.y, 1, 1);
    }
    c.drawImage(this.moon, 174, 54);
    c.fillStyle = '#ffffff';
    c.globalAlpha = 0.85;
    for (const f of this.flakes) c.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
    c.globalAlpha = 1;

    c.drawImage(this.room.canvas, 0, 0);

    // luzinhas das paredes
    const tick = Math.floor(this.t * 2.5);
    this.room.lights.forEach((l, k) => {
      const on = (tick + k) % 4 !== 0;
      const col = LIGHT_COLORS[l.color];
      if (on) {
        c.globalAlpha = 0.28;
        c.fillStyle = col;
        c.fillRect(l.x - 2, l.y - 1, 5, 4);
        c.globalAlpha = 1;
      }
      c.fillStyle = on ? col : '#3d3858';
      c.fillRect(l.x - 1, l.y, 2, 2);
    });
    this.room.treeLights.forEach((l, k) => {
      const on = Math.sin(this.t * 3 + k * 1.7) > -0.2;
      c.fillStyle = on ? '#fff7c2' : ROOM.treeB;
      c.fillRect(l.x, l.y, 1, 1);
    });

    if (this.mark) {
      const m = tileCenter(this.mark.i, this.mark.j);
      c.globalAlpha = 0.75;
      c.drawImage(this.tileMark, m.x - 16, m.y - 8);
      c.globalAlpha = 1;
    }

    for (const a of this.sorted()) {
      const p = tileCenter(a.i, a.j);
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      c.globalAlpha = 0.28 * a.alpha;
      c.drawImage(this.shadow, x - 8, y - 3);
      c.globalAlpha = a.alpha;
      const img = this.frameFor(a);
      if (a.flip) {
        c.save();
        c.translate(x, 0);
        c.scale(-1, 1);
        c.drawImage(img, -ANCHOR_X, y - ANCHOR_Y);
        c.restore();
      } else {
        c.drawImage(img, x - ANCHOR_X, y - ANCHOR_Y);
      }
      c.globalAlpha = 1;
      if (a.id === this.myPid) {
        const bounce = Math.round(Math.sin(this.t * 6) * 1.5);
        c.drawImage(this.arrow, x - 4, y - ANCHOR_Y - 9 + bounce);
      }
    }

    for (const b of this.confetti) {
      c.fillStyle = b.c;
      c.fillRect(Math.round(b.x), Math.round(b.y), b.w, 3 - b.w);
    }
  }

  private syncUi() {
    const cw = this.canvas.clientWidth;
    if (!cw) return;
    const scale = cw / W;
    const ch = this.canvas.clientHeight;
    const d = tileCenter(this.dorian.i, this.dorian.j);
    const headX = d.x * scale;
    const headY = (d.y - ANCHOR_Y + 2) * scale;

    const s = this.speech;
    if (s) {
      const n = Math.floor(s.shown);
      if (n !== this.lastShown) {
        if (n > this.lastShown && n % 2 === 0 && n < s.text.length) this.onBlip?.();
        this.lastShown = n;
        this.ui.bubbleText.textContent = s.text.slice(0, n);
      }
      const b = this.ui.bubble;
      const bw = b.offsetWidth;
      const bh = b.offsetHeight;
      const left = Math.max(4, Math.min(cw - bw - 4, headX - bw / 2));
      const top = Math.max(4, Math.min(ch - bh - 4, headY - bh - 10));
      b.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      this.ui.tail.style.left = `${Math.round(Math.max(10, Math.min(bw - 16, headX - left - 5)))}px`;
    }
    // a etiqueta acompanha o Dorian sempre; só some enquanto ele fala
    const tag = this.ui.dorianTag;
    tag.style.transform = `translate(${Math.round(headX - tag.offsetWidth / 2)}px, ${Math.round(headY - tag.offsetHeight - 2)}px)`;
    tag.style.opacity = s ? '0' : '1';

    const tipEl = this.ui.tip;
    const ta = this.tip && this.actors.get(this.tip.id);
    if (ta) {
      const p = tileCenter(ta.i, ta.j);
      tipEl.style.opacity = '1';
      tipEl.style.transform = `translate(${Math.round(p.x * scale - tipEl.offsetWidth / 2)}px, ${Math.round((p.y - ANCHOR_Y) * scale - tipEl.offsetHeight - 4)}px)`;
    } else {
      tipEl.style.opacity = '0';
    }
  }
}
