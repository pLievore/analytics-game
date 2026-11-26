// Regras do JOIN dos Dados: validação do cadastro e sorteio.
// Sem dependências do Next, para rodar nos testes com `node --test`.

import { PAIR_PHRASES, TRIO_PHRASES, type PairPhrase } from './phrases.ts';
import type { AdminGroup, Draw, DrawGroup, Letter, MyResult, Participant } from './types.ts';

export type Rng = () => number; // número em [0, 1)

export class DrawError extends Error {}

/** Sorteio de verdade: usa o gerador criptográfico. */
export const cryptoRng: Rng = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
};

/** Gerador previsível, só para os testes. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Com número ímpar de pessoas, as três últimas formam um trio. */
export const MAX_PEOPLE = PAIR_PHRASES.length * 2 + 1;

export function planGroups(count: number): { pairs: number; trios: number } {
  if (count < 2) throw new DrawError('Precisa de pelo menos 2 pessoas cadastradas para sortear.');
  if (count > MAX_PEOPLE) {
    throw new DrawError(`Temos frases para até ${MAX_PEOPLE} pessoas e há ${count} cadastros. Acrescente frases em src/lib/phrases.ts.`);
  }
  if (count % 2 === 0) return { pairs: count / 2, trios: 0 };
  return { pairs: (count - 3) / 2, trios: 1 };
}

/**
 * Escolhe as frases mantendo a proporção do plano (cerca de 30% do cotidiano)
 * e a ordem original: as de dados abrem a festa e as do cotidiano fecham.
 */
export function selectPhrases(pairs: number, rng: Rng): PairPhrase[] {
  if (pairs > PAIR_PHRASES.length) throw new DrawError('Frases insuficientes para esse número de pessoas.');
  const dados = PAIR_PHRASES.filter((p) => p.kind === 'dados');
  const cotidiano = PAIR_PHRASES.filter((p) => p.kind === 'cotidiano');
  let nCot = Math.min(cotidiano.length, Math.ceil(pairs * 0.3));
  let nDados = pairs - nCot;
  if (nDados > dados.length) {
    nCot += nDados - dados.length;
    nDados = dados.length;
  }
  const chosen = [...shuffle(dados, rng).slice(0, nDados), ...shuffle(cotidiano, rng).slice(0, nCot)];
  return chosen.sort((a, b) => a.id - b.id);
}

const LETTERS: Letter[] = ['A', 'B', 'C'];

export function runDraw(participants: readonly Participant[], rng: Rng, now: number): Draw {
  const { pairs, trios } = planGroups(participants.length);
  const people = shuffle(participants, rng);
  const phrases = selectPhrases(pairs, rng);
  const groups: DrawGroup[] = [];
  let k = 0;
  for (const ph of phrases) {
    const members = [people[k++], people[k++]];
    groups.push({
      number: groups.length + 1,
      phraseId: `P${String(ph.id).padStart(2, '0')}`,
      parts: [...ph.parts],
      members: members.map((p, i) => ({ pid: p.pid, letter: LETTERS[i] })),
    });
  }
  if (trios) {
    const trio = TRIO_PHRASES[Math.floor(rng() * TRIO_PHRASES.length)];
    const members = [people[k++], people[k++], people[k++]];
    groups.push({
      number: groups.length + 1,
      phraseId: trio.id,
      parts: [...trio.parts],
      members: members.map((p, i) => ({ pid: p.pid, letter: LETTERS[i] })),
    });
  }
  return { drawnAt: now, groups };
}

/** Quem cada pessoa presenteia: na dupla, um ao outro; no trio, A→B→C→A. */
export function giftTargetIndex(position: number, groupSize: number): number {
  return (position + 1) % groupSize;
}

export function resultFor(draw: Draw, participants: readonly Participant[], pid: string): MyResult | null {
  for (const g of draw.groups) {
    const idx = g.members.findIndex((m) => m.pid === pid);
    if (idx === -1) continue;
    const target = g.members[giftTargetIndex(idx, g.members.length)];
    const targetPerson = participants.find((p) => p.pid === target.pid);
    return {
      code: `${g.members[idx].letter}${g.number}`,
      letter: g.members[idx].letter,
      number: g.number,
      phrase: g.parts[idx],
      groupSize: g.members.length,
      position: idx,
      giftWish: targetPerson?.wish ?? '(não achei o pedido dessa pessoa: fale com a organização)',
      totalGroups: draw.groups.length,
    };
  }
  return null;
}

export function adminGroups(draw: Draw, participants: readonly Participant[]): AdminGroup[] {
  const byPid = new Map(participants.map((p) => [p.pid, p]));
  return draw.groups.map((g) => ({
    number: g.number,
    phraseId: g.phraseId,
    members: g.members.map((m, i) => {
      const p = byPid.get(m.pid);
      const target = byPid.get(g.members[giftTargetIndex(i, g.members.length)].pid);
      return {
        pid: m.pid,
        letter: m.letter,
        name: p?.name ?? '(removido)',
        phone: p ? formatPhone(p.phone) : '',
        phrase: g.parts[i],
        wish: p?.wish ?? '',
        buysFor: target?.name ?? '(removido)',
      };
    }),
  }));
}

// ---------- validação do cadastro ----------

/** Só dígitos, com DDD, sem o 55. Devolve null se não parecer telefone do Brasil. */
export function normalizePhone(raw: string): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d[0] === '0' || d[1] === '0') return null; // DDD não começa nem termina com 0
  if (d.length === 11 && d[2] !== '9') return null; // celular tem 9 depois do DDD
  return d;
}

export function formatPhone(d: string): string {
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function cleanName(raw: string): string {
  return String(raw ?? '').replace(CONTROL, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function cleanWish(raw: string): string {
  return String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 300);
}

export function firstName(name: string): string {
  return cleanName(name).split(' ')[0] ?? '';
}

export function foldText(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Reconhece pessoas especiais (o DJ, o Dorian): cada item da lista é um nome, e todas
 * as palavras dele precisam estar no nome cadastrado (sem diferenciar acento e maiúscula).
 */
export function nameMatches(name: string, list: readonly string[]): boolean {
  const words = new Set(foldText(cleanName(name)).split(' '));
  return list.some((entry) => {
    const need = foldText(entry).split(/\s+/).filter(Boolean);
    return need.length > 0 && need.every((w) => words.has(w));
  });
}

export function sameFirstName(a: string, b: string): boolean {
  const fa = foldText(firstName(a));
  return fa.length > 0 && fa === foldText(firstName(b));
}

export function randomId(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface RegistrationInput {
  name: string;
  phone: string;
  wish: string;
}

export type ValidationErrors = Partial<Record<'name' | 'phone' | 'wish' | 'consent', string>>;

export function validateRegistration(raw: { name?: unknown; phone?: unknown; wish?: unknown; consent?: unknown }): {
  value: RegistrationInput | null;
  errors: ValidationErrors;
} {
  const errors: ValidationErrors = {};
  const name = cleanName(String(raw.name ?? ''));
  const phone = normalizePhone(String(raw.phone ?? ''));
  const wish = cleanWish(String(raw.wish ?? ''));
  if (name.length < 2) errors.name = 'Escreva seu nome.';
  if (!phone) errors.phone = 'Telefone com DDD, ex.: (11) 98765-4321.';
  if (wish.length < 3) errors.wish = 'Conte o que você quer ganhar.';
  if (raw.consent !== true) errors.consent = 'Precisamos do seu ok para guardar esses dados.';
  if (Object.keys(errors).length) return { value: null, errors };
  return { value: { name, phone: phone!, wish }, errors };
}
