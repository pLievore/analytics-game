import { adminState } from '@/lib/api';
import { cryptoRng, DrawError, runDraw } from '@/lib/game';
import { handle, HttpError, json, readBody, requireAdmin } from '@/lib/server';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    return json(await adminState(getStore()));
  });
}

// Ações: draw (sortear), undo (desfazer sorteio), remove (tirar alguém), reset (apagar tudo).
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await readBody(req);
    const store = getStore();

    switch (body.action) {
      case 'draw': {
        if (await store.getDraw()) throw new HttpError(409, 'O sorteio já foi feito. Desfaça antes de sortear de novo.');
        const all = await store.list();
        let draw;
        try {
          draw = runDraw(all, cryptoRng, Date.now());
        } catch (err) {
          if (err instanceof DrawError) throw new HttpError(400, err.message);
          throw err;
        }
        if (!(await store.createDraw(draw))) throw new HttpError(409, 'Outro sorteio acabou de ser gravado. Atualize a página.');
        break;
      }
      case 'undo':
        await store.clearDraw();
        break;
      case 'remove': {
        if (await store.getDraw()) throw new HttpError(409, 'Desfaça o sorteio antes de remover alguém.');
        const all = await store.list();
        const p = all.find((x) => x.pid === body.pid);
        if (!p) throw new HttpError(404, 'Pessoa não encontrada.');
        await store.remove(p.phone);
        break;
      }
      case 'reset':
        if (body.confirm !== 'APAGAR') throw new HttpError(400, 'Digite APAGAR para confirmar.');
        await store.reset();
        break;
      default:
        throw new HttpError(400, 'Ação desconhecida.');
    }
    return json(await adminState(store));
  });
}
