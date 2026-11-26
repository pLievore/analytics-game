import { meResponse } from '@/lib/api';
import { MAX_PEOPLE, randomId, sameFirstName, validateRegistration } from '@/lib/game';
import { sanitizeLook } from '@/lib/look';
import { handle, HttpError, json, readBody } from '@/lib/server';
import { getStore } from '@/lib/store';
import type { Participant } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readBody(req);
    const { value, errors } = validateRegistration(body);
    if (!value) return json({ error: 'Confira os campos marcados.', fields: errors }, 400);

    const store = getStore();
    if (await store.getDraw()) {
      throw new HttpError(409, 'O sorteio já foi feito e o cadastro fechou. Fale com a organização.', { code: 'closed' });
    }

    const token = typeof body.token === 'string' ? body.token.slice(0, 64) : '';
    const look = sanitizeLook(body.look);
    const now = Date.now();
    const existing = await store.get(value.phone);

    if (existing) {
      const isOwner = (token !== '' && token === existing.token) || sameFirstName(existing.name, value.name);
      if (!isOwner) {
        throw new HttpError(409, 'Esse telefone já está cadastrado com outro nome.', {
          code: 'phone_taken',
          fields: { phone: 'Esse telefone já está na festa com outro nome.' },
        });
      }
      const updated: Participant = { ...existing, name: value.name, wish: value.wish, look, updatedAt: now };
      await store.put(updated);
      return json(meResponse(updated, null, await store.list()));
    }

    const all = await store.list();
    // Mesmo aparelho trocando o telefone: mantém o id e apaga o cadastro antigo.
    const previous = token ? all.find((p) => p.token === token) : undefined;
    if (!previous && all.length >= MAX_PEOPLE) {
      throw new HttpError(409, `A festa lotou: temos frases para ${MAX_PEOPLE} pessoas. Fale com a organização.`, { code: 'full' });
    }
    const person: Participant = {
      pid: previous?.pid ?? randomId(8),
      token: previous?.token ?? randomId(16),
      phone: value.phone,
      name: value.name,
      wish: value.wish,
      look,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    await store.put(person);
    if (previous) await store.remove(previous.phone);
    return json(meResponse(person, null, await store.list()), previous ? 200 : 201);
  });
}
