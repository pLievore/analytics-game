// Sons de 8 bits gerados na hora, sem arquivos: o "bip" da fala do Dorian
// e uma musiquinha natalina original (composta para esta página).

let ctx: AudioContext | null = null;
let enabled = false;
let timer: ReturnType<typeof setInterval> | null = null;
let loopStart = 0;
let nextIdx = 0;

const EIGHTH = 0.2; // segundos por colcheia (150 bpm)

// [nota MIDI ou null, duração em colcheias]
const MELODY: [number | null, number][] = [
  [79, 2], [76, 1], [79, 1], [84, 2], [79, 2],
  [81, 2], [79, 1], [76, 1], [74, 4],
  [77, 2], [76, 1], [74, 1], [76, 2], [72, 2],
  [74, 2], [76, 1], [77, 1], [79, 4],
  [79, 2], [76, 1], [79, 1], [84, 2], [83, 1], [81, 1],
  [79, 2], [81, 1], [79, 1], [76, 4],
  [77, 2], [74, 1], [76, 1], [77, 2], [81, 2],
  [79, 2], [74, 2], [72, 4],
];
const BASS = [48, 43, 41, 43, 48, 45, 41, 48];

interface Ev {
  at: number;
  midi: number;
  len: number;
  bass: boolean;
}

const EVENTS: Ev[] = (() => {
  const out: Ev[] = [];
  let t = 0;
  for (const [m, l] of MELODY) {
    if (m) out.push({ at: t, midi: m, len: l, bass: false });
    t += l;
  }
  BASS.forEach((m, bar) => {
    out.push({ at: bar * 8, midi: m, len: 3, bass: true });
    out.push({ at: bar * 8 + 4, midi: m + 7, len: 3, bass: true });
  });
  return out.sort((a, b) => a.at - b.at);
})();
const LOOP = 64;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number) {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.03);
}

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

function tick() {
  const c = audio();
  if (!c) return;
  const now = c.currentTime;
  for (;;) {
    const ev = EVENTS[nextIdx];
    const when = loopStart + ev.at * EIGHTH;
    if (when > now + 0.5) break;
    if (when >= now - 0.05) {
      tone(hz(ev.midi), when, ev.len * EIGHTH * 0.9, ev.bass ? 'triangle' : 'square', ev.bass ? 0.06 : 0.03);
    }
    nextIdx++;
    if (nextIdx >= EVENTS.length) {
      nextIdx = 0;
      loopStart += LOOP * EIGHTH;
    }
  }
}

export function setSoundOn(on: boolean) {
  enabled = on;
  if (timer) clearInterval(timer);
  timer = null;
  if (!on) return;
  const c = audio();
  if (!c) return;
  loopStart = c.currentTime + 0.15;
  nextIdx = 0;
  tick();
  timer = setInterval(tick, 120);
}

export function blip() {
  if (!enabled) return;
  const c = audio();
  if (c) tone(560 + Math.random() * 200, c.currentTime, 0.045, 'square', 0.02);
}

export function chime() {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  [84, 88, 91, 96].forEach((m, k) => tone(hz(m), c.currentTime + k * 0.09, 0.35, 'square', 0.03));
}
