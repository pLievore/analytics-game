import { meResponse } from '@/lib/api';
import { normalizePhone, sameFirstName } from '@/lib/game';
import { handle, HttpError, json, readBody } from '@/lib/server';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

// Devolve o cadastro e, depois do sorteio, o resultado da própria pessoa.
// Entrada: { token } (aparelho já conhecido) ou { phone, name } (outro aparelho).
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readBody(req);
    const store = getStore();
    const [all, draw] = await Promise.all([store.list(), store.getDraw()]);

    const token = typeof body.token === 'string' ? body.token : '';
    let person = token ? all.find((p) => p.token === token) : undefined;

    if (!person && (body.phone || body.name)) {
      const phone = normalizePhone(String(body.phone ?? ''));
      const found = phone ? all.find((p) => p.phone === phone) : undefined;
      if (found && sameFirstName(found.name, String(body.name ?? ''))) person = found;
      if (!person) throw new HttpError(404, 'Não achei esse cadastro. Confira o telefone e o primeiro nome.', { code: 'not_found' });
    }
    if (!person) throw new HttpError(404, 'Cadastro não encontrado.', { code: 'not_found' });

    return json(meResponse(person, draw, all));
  });
}
