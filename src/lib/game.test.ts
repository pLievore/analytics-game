import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PEOPLE,
  DrawError,
  adminGroups,
  cleanWish,
  formatPhone,
  giftTargetIndex,
  nameMatches,
  normalizePhone,
  planGroups,
  resultFor,
  runDraw,
  sameFirstName,
  seededRng,
  selectPhrases,
  validateRegistration,
} from './game.ts';
import { PAIR_PHRASES } from './phrases.ts';
import { sanitizeLook } from './look.ts';
import type { Participant } from './types.ts';

function people(n: number): Participant[] {
  return Array.from({ length: n }, (_, i) => ({
    pid: `p${i}`,
    token: `t${i}`,
    phone: `119${String(i).padStart(8, '0')}`,
    name: `Pessoa ${i}`,
    wish: `presente ${i}`,
    look: { skin: 0, hair: 0, hairColor: 0, shirt: 0, hat: 0 },
    createdAt: i,
    updatedAt: i,
  }));
}

test('planGroups: pares, trio quando ímpar e limites', () => {
  assert.deepEqual(planGroups(2), { pairs: 1, trios: 0 });
  assert.deepEqual(planGroups(3), { pairs: 0, trios: 1 });
  assert.deepEqual(planGroups(25), { pairs: 11, trios: 1 });
  assert.deepEqual(planGroups(30), { pairs: 15, trios: 0 });
  assert.throws(() => planGroups(1), DrawError);
  assert.throws(() => planGroups(MAX_PEOPLE + 1), DrawError);
  assert.equal(MAX_PEOPLE, 41);
});

test('selectPhrases: quantidade, sem repetir, ordem do plano e ~30% cotidiano', () => {
  for (let pairs = 0; pairs <= PAIR_PHRASES.length; pairs++) {
    const sel = selectPhrases(pairs, seededRng(pairs + 1));
    assert.equal(sel.length, pairs);
    assert.equal(new Set(sel.map((p) => p.id)).size, pairs);
    assert.deepEqual(sel.map((p) => p.id), [...sel.map((p) => p.id)].sort((a, b) => a - b));
    const cot = sel.filter((p) => p.kind === 'cotidiano').length;
    assert.equal(cot, Math.min(6, Math.ceil(pairs * 0.3)));
  }
  assert.throws(() => selectPhrases(21, seededRng(1)), DrawError);
});

test('runDraw: todo mundo em exatamente um grupo, presentes fecham o ciclo', () => {
  for (let n = 2; n <= MAX_PEOPLE; n++) {
    for (let seed = 1; seed <= 5; seed++) {
      const ps = people(n);
      const draw = runDraw(ps, seededRng(seed * 100 + n), 123);
      const seen = draw.groups.flatMap((g) => g.members.map((m) => m.pid));
      assert.equal(seen.length, n, `n=${n}`);
      assert.equal(new Set(seen).size, n);
      draw.groups.forEach((g, i) => {
        assert.equal(g.number, i + 1);
        assert.equal(g.parts.length, g.members.length);
        assert.deepEqual(g.members.map((m) => m.letter), ['A', 'B', 'C'].slice(0, g.members.length));
      });
      const trios = draw.groups.filter((g) => g.members.length === 3);
      assert.equal(trios.length, n % 2);
      if (trios.length) assert.equal(draw.groups.at(-1)!.members.length, 3, 'trio fica por último');
      // cada pessoa recebe exatamente um presente e ninguém compra para si
      const receivers = new Map<string, number>();
      for (const p of ps) {
        const r = resultFor(draw, ps, p.pid)!;
        assert.ok(r, `sem resultado para ${p.pid}`);
        const g = draw.groups[r.number - 1];
        const target = g.members[giftTargetIndex(r.position, r.groupSize)];
        assert.notEqual(target.pid, p.pid);
        assert.equal(r.giftWish, ps.find((x) => x.pid === target.pid)!.wish);
        receivers.set(target.pid, (receivers.get(target.pid) ?? 0) + 1);
      }
      assert.equal(receivers.size, n);
      assert.ok([...receivers.values()].every((c) => c === 1));
    }
  }
});

test('runDraw: dupla troca entre si e o código bate com letra + número', () => {
  const ps = people(4);
  const draw = runDraw(ps, seededRng(7), 0);
  const g = draw.groups[0];
  const a = resultFor(draw, ps, g.members[0].pid)!;
  const b = resultFor(draw, ps, g.members[1].pid)!;
  assert.equal(a.code, 'A1');
  assert.equal(b.code, 'B1');
  assert.equal(a.giftWish, ps.find((p) => p.pid === g.members[1].pid)!.wish);
  assert.equal(b.giftWish, ps.find((p) => p.pid === g.members[0].pid)!.wish);
  assert.equal(resultFor(draw, ps, 'ninguem'), null);
});

test('adminGroups: mostra quem compra para quem', () => {
  const ps = people(5);
  const draw = runDraw(ps, seededRng(3), 0);
  const groups = adminGroups(draw, ps);
  const trio = groups.at(-1)!;
  assert.equal(trio.members.length, 3);
  assert.equal(trio.members[0].buysFor, trio.members[1].name);
  assert.equal(trio.members[2].buysFor, trio.members[0].name);
});

test('normalizePhone e formatPhone', () => {
  assert.equal(normalizePhone('(11) 98765-4321'), '11987654321');
  assert.equal(normalizePhone('+55 11 98765-4321'), '11987654321');
  assert.equal(normalizePhone('11 3456-7890'), '1134567890');
  assert.equal(normalizePhone('987654321'), null);
  assert.equal(normalizePhone('(11) 88765-4321'), null);
  assert.equal(normalizePhone('(01) 98765-4321'), null);
  assert.equal(formatPhone('11987654321'), '(11) 98765-4321');
  assert.equal(formatPhone('1134567890'), '(11) 3456-7890');
});

test('nameMatches reconhece o Felipe Bressane (DJ) e o Dorian de vários jeitos', () => {
  const dj = ['Felipe Bressane'];
  assert.ok(nameMatches('Felipe Bressane', dj));
  assert.ok(nameMatches('felipe  bressane', dj));
  assert.ok(nameMatches('Felipe Augusto Bressane', dj));
  assert.ok(nameMatches('FÉLIPE BRESSANE', dj));
  assert.ok(!nameMatches('Felipe Souza', dj));
  assert.ok(!nameMatches('Ana Bressane', dj));
  assert.ok(!nameMatches('Felipe', dj));
  assert.ok(!nameMatches('Felipe Bressane', ['']));
  const boss = ['Dorian'];
  assert.ok(nameMatches('Dorian', boss));
  assert.ok(nameMatches('dorian martin', boss));
  assert.ok(!nameMatches('Doriana Silva', boss));
});

test('sameFirstName ignora acento e maiúscula', () => {
  assert.ok(sameFirstName('João Silva', 'joao'));
  assert.ok(sameFirstName('  Ana  Paula ', 'ANA'));
  assert.ok(!sameFirstName('Ana', 'Anabela'));
  assert.ok(!sameFirstName('', ''));
});

test('validateRegistration e limpeza do pedido', () => {
  const ok = validateRegistration({ name: ' Dorian ', phone: '11987654321', wish: 'um livro', consent: true });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.value!.name, 'Dorian');
  const bad = validateRegistration({ name: 'D', phone: '123', wish: '', consent: false });
  assert.equal(bad.value, null);
  assert.deepEqual(Object.keys(bad.errors).sort(), ['consent', 'name', 'phone', 'wish']);
  assert.equal(cleanWish('a\r\n\r\n\r\n\r\nb'), 'a\n\nb');
  assert.equal(cleanWish('x'.repeat(500)).length, 300);
});

test('sanitizeLook devolve sempre um visual válido', () => {
  assert.deepEqual(sanitizeLook({ skin: 2, hair: 99, hairColor: -1, shirt: '3', hat: 1.5 }), {
    skin: 2,
    hair: 0,
    hairColor: 0,
    shirt: 3,
    hat: 0,
  });
  assert.deepEqual(sanitizeLook(null), { skin: 0, hair: 0, hairColor: 0, shirt: 0, hat: 0 });
});
