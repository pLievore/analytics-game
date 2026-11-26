// Motor da sala: desenha o cenário, anima os bonequinhos, as interações entre eles,
// a festa do DJ e o balão do Dorian.

import type { PublicPerson } from '@/lib/types';
import { ANCHOR_Y, buildAvatar, type AvatarSprite, type DanceFrame, type FrontFrame } from './avatar';
import { EMOTE_PAIRS, makeEmotes, makeNote, makeSpark, makeSpot, type EmoteKind } from './fx';
import { CONFETTI_COLORS, LIGHT_COLORS, OUTLINE, ROOM } from './palette';
import { Pix } from './pix';
import { H, NI, NJ, onRug, renderRoom, RUG, screenToTile, tileCenter, W, walkable, type RoomArt } from './room';

type Tile = { i: number; j: number };

interface Actor {
  id: string;
  name: string;
  lookKey: string;
  sprite: AvatarSprite;
  isDorian: boolean;
  dj: boolean;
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
  busyUntil: number; // ocupado numa interação até este instante
  pendingWith: string | null; // indo até alguém para interagir
  emote: { kind: EmoteKind; at: number; until: number } | null;
  highfive: number;
  phase: number; // em que tempo da batida entra na dança
  jump: number; // pulinho do modo festa, para a etiqueta acompanhar
  tagEl: HTMLElement | null; // etiqueta com o nome
  tagMe: boolean;
}

export interface RoomUi {
  bubble: HTMLElement;
  bubbleText: HTMLElement;
  tail: HTMLElement;
  dorianTag: HTMLElement; // etiqueta "★ Dorian"
  names: HTMLElement; // onde ficam as etiquetas com o nome de cada um
  chatter: HTMLElement[]; // balõezinhos de fala do modo festa
}

// O que os bonecos gritam no modo festa.
const CRAZY_LINES = [
  'Uhuu! 🎉',
  'Feliz Natal!',
  'Bora dançar!',
  'Que festa!',
  'Ho ho ho!',
  'Partiu Outback!',
  'JOIN feito! 🔗',
  'Sem bug hoje!',
  'Até o chão!',
  'Cadê meu par?',
  'SELECT * FROM festa',
  'O dashboard atualizou!',
  'Mais um café! ☕',
  'Desáfio aceito!',
  'Bateu a meta! 📈',
  'Amo dados! 💚',
  'Deploy na sexta? 😱',
  'Que pipeline lindo!',
];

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

interface Floater {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  img: HTMLCanvasElement;
}

export const DORIAN_ID = '__dorian__';
const SPEED = 2.3; // azulejos por segundo
const CHARS_PER_SEC = 40;
const BEAT = 0.4; // segundos por batida (150 bpm, o mesmo da musiquinha)
const DJ_STEPS: DanceFrame[] = ['up1', 'up2', 'mid1', 'mid2', 'low1', 'low2', 'low1', 'low2', 'mid1', 'mid2'];
const SPOT_COLORS = ['#00eb5e', '#17ccf9', '#ff7375'];
const NOTE_COLORS = ['#ffdc37', '#00eb5e', '#17ccf9', '#ff7375'];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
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
  private emotes = makeEmotes();
  private spark = makeSpark();
  private spots = SPOT_COLORS.map(makeSpot);
  private noteImgs = NOTE_COLORS.map(makeNote);
  private flakes: Flake[] = [];
  private stars: { x: number; y: number; p: number }[] = [];
  private actors = new Map<string, Actor>();
  private dorian: Actor;
  private myPid: string | null = null;
  private dorianPid: string | null = null; // cadastro do próprio Dorian, se ele já entrou
  private raf = 0;
  private last = 0;
  private t = 0;
  private speech: { text: string; shown: number; hideAt: number | null } | null = null;
  private lastShown = -1;
  private confetti: Bit[] = [];
  private floaters: Floater[] = [];
  private sparks: { x: number; y: number; born: number }[] = [];
  private mark: (Tile & { until: number }) | null = null;
  private reduced = false;
  private populated = false;
  private party = false; // o DJ está na sala
  private crazy = false; // modo festa ligado por quem está vendo
  private nextChat = 2;
  private noteTimer = 0;
  private nextLine = 0;
  private slots: { el: HTMLElement; actor: string | null; until: number }[] = [];

  onDorianTap?: () => void;
  onBlip?: () => void;

  constructor(canvas: HTMLCanvasElement, ui: RoomUi) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.ui = ui;
    this.slots = ui.chatter.map((el) => ({ el, actor: null, until: 0 }));
    this.room = renderRoom();
    this.reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let k = 0; k < 70; k++) {
      this.flakes.push({ x: rand(0, W), y: rand(0, H), v: rand(7, 16), drift: rand(2, 6), phase: rand(0, 6), s: Math.random() < 0.18 ? 2 : 1 });
    }
    for (let k = 0; k < 40; k++) this.stars.push({ x: Math.floor(rand(0, W)), y: Math.floor(rand(0, 120)), p: rand(0, 6) });
    this.dorian = this.newActor(DORIAN_ID, 'Dorian', buildAvatar('dorian'), { i: 4, j: 3 }, true);
    this.dorian.alpha = 1;
    this.dorian.tagEl = ui.dorianTag;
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
    for (const a of this.actors.values()) if (!a.isDorian) a.tagEl?.remove(); // etiquetas criadas por este motor
  }

  // ---------- API usada pela página ----------

  setPeople(list: PublicPerson[]) {
    const keep = new Set<string>([DORIAN_ID]);
    // o cadastro do Dorian não ganha boneco: ele já é o Dorian da sala
    this.dorianPid = list.find((p) => p.dorian)?.pid ?? null;
    // a sala tem 78 pisos livres: cabe todo mundo (máx. 41 pessoas) + o Dorian
    for (const p of list.slice(0, 60)) {
      if (p.dorian) continue;
      keep.add(p.pid);
      const dj = !!p.dj;
      const lookKey = JSON.stringify([p.look, dj]);
      const ex = this.actors.get(p.pid);
      if (ex) {
        const changed = ex.name !== p.firstName || ex.dj !== dj;
        ex.name = p.firstName;
        if (ex.lookKey !== lookKey) {
          ex.sprite = buildAvatar(p.look, { dj });
          ex.lookKey = lookKey;
          ex.dj = dj;
        }
        if (changed && ex.tagEl) {
          ex.tagEl.className = dj ? 'name name--dj' : 'name';
          ex.tagEl.textContent = dj ? `🔊 ${ex.name}` : ex.name;
          ex.tagMe = false;
        }
        continue;
      }
      const spot = (dj && this.freeTile(onRug)) || this.freeTile() || { i: 8, j: 8 };
      const a = this.newActor(p.pid, p.firstName, buildAvatar(p.look, { dj }), spot, false);
      a.lookKey = lookKey;
      a.dj = dj;
      if (!this.populated) a.alpha = 1; // quem já estava na festa aparece direto; só quem chega depois surge aos poucos
      this.makeTag(a);
      this.actors.set(p.pid, a);
    }
    for (const [id, a] of [...this.actors.entries()]) {
      if (keep.has(id)) continue;
      a.tagEl?.remove();
      this.actors.delete(id);
    }
    if (list.length) this.populated = true;
    this.party = [...this.actors.values()].some((a) => a.dj);
  }

  setMe(pid: string | null) {
    this.myPid = pid;
  }

  /** Modo festa: todo mundo pula, gira, corre pela sala e fala. */
  setCrazy(on: boolean) {
    if (on === this.crazy) return;
    this.crazy = on;
    if (on) {
      this.celebrate();
      this.nextLine = 0;
      for (const a of this.actors.values()) a.idleFor = Math.min(a.idleFor, rand(0.2, 1.5));
    } else {
      for (const s of this.slots) {
        s.actor = null;
        s.el.style.opacity = '0';
      }
    }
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
      dj: false,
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
      busyUntil: 0,
      pendingWith: null,
      emote: null,
      highfive: 0,
      phase: Math.random() < 0.5 ? 0 : 1,
      jump: 0,
      tagEl: null,
      tagMe: false,
    };
  }

  /** Cria a etiqueta com o primeiro nome em cima do boneco. */
  private makeTag(a: Actor) {
    const el = document.createElement('span');
    el.className = a.dj ? 'name name--dj' : 'name';
    el.textContent = a.dj ? `🔊 ${a.name}` : a.name;
    el.style.opacity = '0';
    this.ui.names.appendChild(el);
    a.tagEl = el;
  }

  private isSpeaking() {
    return !!this.speech && this.speech.shown < this.speech.text.length;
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

  private freeTile(filter?: (t: Tile) => boolean): Tile | null {
    const occ = this.occupied();
    const free: Tile[] = [];
    for (let i = 0; i < NI; i++) {
      for (let j = 0; j < NJ; j++) {
        if (walkable(i, j) && !occ.has(key(i, j)) && (!filter || filter({ i, j }))) free.push({ i, j });
      }
    }
    return free.length ? pick(free) : null;
  }

  private wander(a: Actor) {
    const from = { i: Math.round(a.i), j: Math.round(a.j) };
    const occ = this.occupied(a);
    let options: Tile[] = [];
    for (let di = -3; di <= 3; di++) {
      for (let dj = -3; dj <= 3; dj++) {
        const i = from.i + di;
        const j = from.j + dj;
        if ((di || dj) && walkable(i, j) && !occ.has(key(i, j))) options.push({ i, j });
      }
    }
    if (a.dj) {
      // o DJ fica pela pista (o tapete) e se mexe pouco
      const rug = options.filter(onRug);
      if (rug.length) options = rug;
      a.idleFor = rand(10, 18);
    } else if (this.crazy) {
      a.idleFor = rand(0.4, 2.2); // no modo festa ninguém para quieto
    } else {
      a.idleFor = a.isDorian ? rand(5, 10) : rand(3, 10);
    }
    if (!options.length) return;
    const path = findPath(from, pick(options), occ);
    if (path) a.path = path;
  }

  /** Escolhe alguém parado e faz interagir com o vizinho mais perto (ou vai até ele). */
  private tryInteract() {
    const now = this.t;
    const speaking = this.isSpeaking();
    const free = [...this.actors.values()].filter(
      (a) => !a.path.length && a.busyUntil < now && !a.pendingWith && a.alpha >= 1 && !(a.isDorian && speaking),
    );
    if (free.length < 2) return;
    const a = pick(free);
    let best: Actor | null = null;
    let bd = Infinity;
    for (const b of free) {
      if (b === a) continue;
      const d = Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    if (!best) return;
    if (bd <= 1.01) {
      this.interact(a, best);
      return;
    }
    if (bd > 5 || a.dj) return; // o DJ não sai da pista para conversar
    // vai até um piso livre ao lado da outra pessoa
    const occ = this.occupied(a);
    const around: Tile[] = [];
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const t = { i: Math.round(best.i) + di, j: Math.round(best.j) + dj };
        if ((di || dj) && walkable(t.i, t.j) && !occ.has(key(t.i, t.j))) around.push(t);
      }
    }
    if (!around.length) return;
    around.sort((x, y) => Math.hypot(x.i - a.i, x.j - a.j) - Math.hypot(y.i - a.i, y.j - a.j));
    const path = findPath({ i: Math.round(a.i), j: Math.round(a.j) }, around[0], occ);
    if (!path) return;
    a.path = path;
    a.pendingWith = best.id;
    best.busyUntil = now + path.length / SPEED + 1.5; // a outra pessoa espera
  }

  private arrive(a: Actor) {
    const b = a.pendingWith ? this.actors.get(a.pendingWith) : undefined;
    a.pendingWith = null;
    if (b && !b.path.length && Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j)) <= 1.01) this.interact(a, b);
    else a.idleFor = rand(2, 5);
  }

  /** Conversa com balõezinhos, "toca aqui" ou dança a dois (na festa). */
  private interact(a: Actor, b: Actor) {
    const now = this.t;
    const ax = tileCenter(a.i, a.j).x;
    const bx = tileCenter(b.i, b.j).x;
    a.facing = 'front';
    b.facing = 'front';
    if (ax !== bx) {
      a.flip = bx < ax; // vira para o outro
      b.flip = ax < bx;
    }
    let kind = pick(this.party ? (['chat', 'dance', 'five'] as const) : (['chat', 'chat', 'five'] as const));
    if (kind === 'five' && (a.dj || b.dj)) kind = 'chat'; // a mão do DJ está ocupada com a caixa
    if (kind === 'chat') {
      const [e1, e2] = pick(EMOTE_PAIRS);
      a.emote = { kind: e1, at: now, until: now + 1.8 };
      b.emote = { kind: e2, at: now + 0.9, until: now + 2.7 };
      a.busyUntil = b.busyUntil = now + 2.8;
    } else if (kind === 'five') {
      a.highfive = b.highfive = 0.9;
      const pa = tileCenter(a.i, a.j);
      const pb = tileCenter(b.i, b.j);
      this.sparks.push({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 - 30, born: now + 0.25 });
      a.busyUntil = b.busyUntil = now + 1.4;
    } else {
      a.emote = { kind: 'note', at: now, until: now + 1.6 };
      b.emote = { kind: 'note', at: now + 0.4, until: now + 2 };
      a.busyUntil = b.busyUntil = now + 3.5;
    }
    a.idleFor = Math.max(a.idleFor, rand(3, 6));
    b.idleFor = Math.max(b.idleFor, rand(3, 6));
  }

  private onPointer = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    for (const a of this.sorted().reverse()) {
      const p = tileCenter(a.i, a.j);
      const right = a.dj ? 24 : 10; // o DJ inclui a caixa de som
      if (x >= p.x - 10 && x <= p.x + right && y >= p.y - 42 && y <= p.y + 3) {
        if (a.isDorian) {
          a.wave = 1;
          this.onDorianTap?.();
        } else {
          // tocou num boneco: ele acena e solta um balãozinho
          if (!a.dj) a.wave = 0.9;
          a.emote = { kind: a.dj ? 'note' : pick(['heart', 'star', 'laugh', 'gift'] as const), at: this.t, until: this.t + 1.6 };
          a.busyUntil = Math.max(a.busyUntil, this.t + 1.6);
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
      who.pendingWith = null;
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

    const now = this.t;
    const speaking = this.isSpeaking();
    for (const a of this.actors.values()) {
      a.alpha = Math.min(1, a.alpha + dt * 2);
      a.blinkIn -= dt;
      a.blinkFor -= dt;
      if (a.blinkIn <= 0) {
        a.blinkFor = 0.14;
        a.blinkIn = rand(2, 5);
      }
      a.wave = Math.max(0, a.wave - dt);
      a.highfive = Math.max(0, a.highfive - dt);
      if (a.emote && now > a.emote.until) a.emote = null;
      if (a.path.length) {
        const target = a.path[0];
        const di = target.i - a.i;
        const dj = target.j - a.j;
        const dist = Math.hypot(di, dj);
        const sx = di - dj;
        const sy = di + dj;
        a.facing = sy < -0.01 ? 'back' : 'front';
        if (Math.abs(sx) > 0.01) a.flip = sx < 0;
        const step = SPEED * (this.crazy ? 1.6 : 1) * dt;
        a.walkT += dt;
        if (dist <= step) {
          a.i = target.i;
          a.j = target.j;
          a.path.shift();
          if (!a.path.length) {
            a.facing = 'front';
            if (a.pendingWith) this.arrive(a);
          }
        } else {
          a.i += (di / dist) * step;
          a.j += (dj / dist) * step;
        }
      } else {
        a.walkT = 0;
        const busy = a.busyUntil > now || (a.isDorian && (speaking || a.wave > 0));
        if (!busy) {
          a.idleFor -= dt;
          if (a.idleFor <= 0) this.wander(a);
        }
      }
    }

    // interações entre os bonecos: com mais gente na sala, acontecem mais vezes
    this.nextChat -= dt;
    if (this.nextChat <= 0) {
      this.tryInteract();
      const n = this.actors.size;
      this.nextChat = this.crazy ? rand(0.3, 0.9) : n > 14 ? rand(0.6, 1.6) : n > 6 ? rand(1.2, 2.6) : rand(2, 4);
    }

    // festa: notas saindo da caixa de som (e, no modo festa, da cabeça de qualquer um)
    if ((this.party || this.crazy) && !this.reduced) {
      this.noteTimer -= dt;
      if (this.noteTimer <= 0) {
        this.noteTimer = BEAT * 0.9;
        for (const a of this.actors.values()) {
          if (!a.dj) continue;
          const p = tileCenter(a.i, a.j);
          this.floaters.push({ x: p.x + 14 + rand(-3, 3), y: p.y - 34, vx: rand(-5, 9), vy: rand(-17, -11), born: now, img: pick(this.noteImgs) });
        }
        if (this.crazy) {
          const a = pick([...this.actors.values()]);
          const p = tileCenter(a.i, a.j);
          this.floaters.push({ x: p.x + rand(-6, 4), y: p.y - 46, vx: rand(-8, 8), vy: rand(-18, -12), born: now, img: pick(this.noteImgs) });
        }
      }
    }

    // modo festa: frases em balõezinhos, várias ao mesmo tempo
    if (this.crazy) {
      for (const s of this.slots) {
        if (s.actor && (now > s.until || !this.actors.has(s.actor))) {
          s.actor = null;
          s.el.style.opacity = '0';
        }
      }
      this.nextLine -= dt;
      const free = this.slots.find((s) => !s.actor);
      if (this.nextLine <= 0 && free) {
        const taken = new Set(this.slots.map((s) => s.actor));
        const who = [...this.actors.values()].filter((a) => !a.isDorian && !taken.has(a.id));
        if (who.length) {
          free.actor = pick(who).id;
          free.until = now + rand(1.6, 2.4);
          free.el.textContent = pick(CRAZY_LINES);
          free.el.style.opacity = '1';
        }
        this.nextLine = rand(0.3, 0.75);
      }
    }
    for (const f of this.floaters) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    this.floaters = this.floaters.filter((f) => now - f.born < 1.8);
    this.sparks = this.sparks.filter((s) => now - s.born < 0.6);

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
  }

  private frameFor(a: Actor): HTMLCanvasElement {
    if (a.path.length) {
      const seq = ['walkA', 'stand', 'walkB', 'stand'] as const;
      const f = seq[Math.floor(a.walkT * 8) % 4];
      return a.facing === 'back' ? a.sprite.back[f] : a.sprite.front[f];
    }
    if (a.highfive > 0) return a.sprite.front[Math.floor(a.highfive * 6) % 2 ? 'wave1' : 'wave2'];
    if (a.isDorian && this.isSpeaking()) return a.sprite.front[Math.floor(this.t * 9) % 2 ? 'talk' : 'stand'];
    if (a.wave > 0) return a.sprite.front[Math.floor(a.wave * 5) % 2 ? 'wave1' : 'wave2'];
    if (a.dj && a.sprite.dance) {
      // requebra até o chão e sobe, duas posições por batida
      return a.sprite.dance[DJ_STEPS[Math.floor(this.t / (BEAT / 2)) % DJ_STEPS.length]];
    }
    if (this.crazy) {
      // modo festa: braços para cima e para baixo, duas vezes por batida
      const seq = ['grooveA', 'wave1', 'grooveB', 'wave2'] as const;
      return a.sprite.front[seq[(Math.floor(this.t / (BEAT / 2)) + a.phase * 2) % 4]];
    }
    if (this.party || a.busyUntil > this.t) {
      // os outros dançam no ritmo, mais tranquilos
      const beat = (Math.floor(this.t / BEAT) + a.phase) % 2;
      if (this.party || a.emote?.kind === 'note') return a.sprite.front[beat ? 'grooveA' : 'grooveB'];
    }
    const f: FrontFrame = a.blinkFor > 0 ? 'blink' : 'stand';
    return a.sprite.front[f];
  }

  private draw() {
    const c = this.ctx;
    const now = this.t;
    c.globalAlpha = 1;
    c.fillStyle = ROOM.bgTop;
    c.fillRect(0, 0, W, 64);
    c.fillStyle = ROOM.bgMid;
    c.fillRect(0, 64, W, 72);
    c.fillStyle = ROOM.bgBottom;
    c.fillRect(0, 136, W, H - 136);
    for (const s of this.stars) {
      c.fillStyle = Math.sin(now * 2 + s.p) > 0.3 ? '#ffffff' : '#6f68a8';
      c.fillRect(s.x, s.y, 1, 1);
    }
    c.drawImage(this.moon, this.room.window.x0 + 10, this.room.window.y0 + 6); // aparece pela janela
    c.fillStyle = '#ffffff';
    c.globalAlpha = 0.85;
    for (const f of this.flakes) c.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
    c.globalAlpha = 1;

    c.drawImage(this.room.canvas, 0, 0);

    // luzinhas das paredes (piscam mais rápido na festa)
    const festa = this.party || this.crazy;
    const tick = Math.floor(now * (festa ? 6 : 2.5));
    this.room.lights.forEach((l, k) => {
      const on = (tick + k) % 4 !== 0;
      const col = LIGHT_COLORS[(l.color + (festa ? tick : 0)) % LIGHT_COLORS.length];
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
      const on = Math.sin(now * 3 + k * 1.7) > -0.2;
      c.fillStyle = on ? '#fff7c2' : ROOM.treeB;
      c.fillRect(l.x, l.y, 1, 1);
    });

    // luzes da pista passeando pelo chão
    if (festa) {
      c.globalAlpha = 0.22;
      this.spots.forEach((img, k) => {
        const mid = (RUG.from + RUG.to) / 2;
        const i = mid + 3.2 * Math.sin(now * 0.7 + k * 2.1);
        const j = mid + 3.2 * Math.cos(now * 0.9 + k * 1.3);
        const p = tileCenter(i, j);
        c.drawImage(img, Math.round(p.x - 24), Math.round(p.y - 20));
      });
      c.globalAlpha = 1;
    }

    if (this.mark) {
      const m = tileCenter(this.mark.i, this.mark.j);
      c.globalAlpha = 0.75;
      c.drawImage(this.tileMark, m.x - 16, m.y - 8);
      c.globalAlpha = 1;
    }

    const sorted = this.sorted();
    for (const a of sorted) {
      const p = tileCenter(a.i, a.j);
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      c.globalAlpha = 0.28 * a.alpha;
      c.drawImage(this.shadow, x - 8, y - 3);
      c.globalAlpha = a.alpha;
      const img = this.frameFor(a);
      const ax = a.sprite.anchorX;
      // modo festa: pulinhos e meia-volta a cada batida
      const wild = this.crazy && !a.dj && !a.path.length && !(a.isDorian && this.isSpeaking());
      const beat = Math.floor(now / BEAT) + a.phase;
      const jump = wild ? Math.round(Math.abs(Math.sin((now / BEAT + a.phase * 0.5) * Math.PI)) * 3) : 0;
      a.jump = jump;
      const flip = wild ? beat % 2 === 0 : a.flip;
      if (flip && !a.dj) {
        c.save();
        c.translate(x, 0);
        c.scale(-1, 1);
        c.drawImage(img, -ax, y - ANCHOR_Y - jump);
        c.restore();
      } else {
        c.drawImage(img, x - ax, y - ANCHOR_Y - jump);
      }
      c.globalAlpha = 1;
      const isMe = a.id === this.myPid || (a.isDorian && this.myPid !== null && this.myPid === this.dorianPid);
      if (isMe) {
        const bounce = Math.round(Math.sin(now * 6) * 1.5);
        c.drawImage(this.arrow, x - 4, y - ANCHOR_Y - 21 - jump + bounce); // acima da etiqueta com o nome
      }
    }

    // balõezinhos por cima de todo mundo
    for (const a of sorted) {
      const e = a.emote;
      if (!e || now < e.at) continue;
      const life = now - e.at;
      const p = tileCenter(a.i, a.j);
      c.globalAlpha = Math.min(1, (e.until - now) / 0.3);
      c.drawImage(this.emotes[e.kind], Math.round(p.x - 7), Math.round(p.y - ANCHOR_Y - 25 - a.jump - Math.min(3, life * 12)));
    }
    c.globalAlpha = 1;

    for (const s of this.sparks) {
      if (now < s.born) continue;
      c.globalAlpha = 1 - (now - s.born) / 0.6;
      c.drawImage(this.spark, Math.round(s.x - 5), Math.round(s.y - 5));
    }
    for (const f of this.floaters) {
      c.globalAlpha = Math.max(0, 1 - (now - f.born) / 1.8);
      c.drawImage(f.img, Math.round(f.x), Math.round(f.y));
    }
    c.globalAlpha = 1;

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
    // etiquetas com o nome em cima de cada um (a do Dorian some enquanto ele fala)
    const meIsDorian = this.myPid !== null && this.myPid === this.dorianPid;
    for (const a of this.actors.values()) {
      const el = a.tagEl;
      if (!el) continue;
      const p = tileCenter(a.i, a.j);
      el.style.transform = `translate(${Math.round(p.x * scale)}px, ${Math.round((p.y - ANCHOR_Y + 3 - a.jump) * scale)}px) translate(-50%, -100%)`;
      el.style.zIndex = String(10 + Math.round((a.i + a.j) * 4)); // quem está na frente fica por cima
      el.style.opacity = a.isDorian && s ? '0' : String(a.alpha);
      const me = a.id === this.myPid || (a.isDorian && meIsDorian);
      if (me !== a.tagMe) {
        el.classList.toggle('is-me', me);
        a.tagMe = me;
      }
    }

    // falas do modo festa, acima das etiquetas
    for (const slot of this.slots) {
      const a = slot.actor ? this.actors.get(slot.actor) : undefined;
      if (!a) continue;
      const p = tileCenter(a.i, a.j);
      const el = slot.el;
      const left = Math.max(2, Math.min(cw - el.offsetWidth - 2, p.x * scale - el.offsetWidth / 2));
      el.style.transform = `translate(${Math.round(left)}px, ${Math.round((p.y - ANCHOR_Y - 13 - a.jump) * scale - el.offsetHeight)}px)`;
    }
  }
}
