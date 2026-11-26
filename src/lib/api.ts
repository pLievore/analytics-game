// Montagem das respostas da API a partir do que está guardado.

import { adminGroups, firstName, formatPhone, MAX_PEOPLE, nameMatches, resultFor } from './game.ts';
import { eventInfo } from './server.ts';
import type { Store } from './store.ts';
import type { AdminState, Draw, MeResponse, Participant, Phase } from './types.ts';

export function phaseOf(draw: Draw | null): Phase {
  return draw ? 'sorteado' : 'cadastro';
}

export function meResponse(p: Participant, draw: Draw | null, all: readonly Participant[]): MeResponse {
  return {
    token: p.token,
    me: { pid: p.pid, name: p.name, phone: formatPhone(p.phone), wish: p.wish, look: p.look },
    phase: phaseOf(draw),
    result: draw ? resultFor(draw, all, p.pid) : null,
  };
}

// Quem ganha a caixa de som. Dá para trocar pela variável DJ_NAMES (nomes separados por vírgula).
const DJ_NAMES = (process.env.DJ_NAMES ?? 'Felipe Bressane').split(',');
// O cadastro do Dorian vira o próprio Dorian da sala (nada de dois bonecos dele). Variável DORIAN_NAMES.
const DORIAN_NAMES = (process.env.DORIAN_NAMES ?? 'Dorian').split(',');

export function publicPeople(all: readonly Participant[]) {
  return all.map((p) => ({
    pid: p.pid,
    firstName: firstName(p.name),
    look: p.look,
    ...(nameMatches(p.name, DJ_NAMES) ? { dj: true } : {}),
    ...(nameMatches(p.name, DORIAN_NAMES) ? { dorian: true } : {}),
  }));
}

export async function adminState(store: Store): Promise<AdminState> {
  const [all, draw] = await Promise.all([store.list(), store.getDraw()]);
  const inDraw = new Set(draw?.groups.flatMap((g) => g.members.map((m) => m.pid)) ?? []);
  return {
    event: eventInfo(),
    phase: phaseOf(draw),
    storage: store.kind,
    maxPeople: MAX_PEOPLE,
    people: all.map((p) => ({
      pid: p.pid,
      name: p.name,
      phone: formatPhone(p.phone),
      wish: p.wish,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
    drawnAt: draw?.drawnAt ?? null,
    groups: draw ? adminGroups(draw, all) : [],
    withoutGroup: draw ? all.filter((p) => !inDraw.has(p.pid)).map((p) => p.name) : [],
  };
}
