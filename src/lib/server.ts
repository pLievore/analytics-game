// Utilitários das rotas da API (só no servidor).

import { createHash, timingSafeEqual } from 'node:crypto';
import { StoreNotConfigured } from './store.ts';
import type { EventInfo } from './types.ts';

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export class HttpError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = { error: message, ...extra };
  }
}

/** Lê o JSON do pedido com limite de tamanho. */
export async function readBody(req: Request, maxBytes = 4096): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Pedido grande demais.');
  try {
    const data = JSON.parse(text || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'Pedido inválido.');
  }
}

export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) return json(err.body, err.status);
    if (err instanceof StoreNotConfigured) return json({ error: err.message, code: 'store' }, 503);
    console.error(err);
    return json({ error: 'Erro inesperado no servidor. Tente de novo.' }, 500);
  }
}

function sha(s: string) {
  return createHash('sha256').update(s).digest();
}

/** Senha do admin: variável ADMIN_PASSWORD. No computador, sem ela, a senha é "natal". */
export async function requireAdmin(req: Request): Promise<void> {
  const expected = process.env.ADMIN_PASSWORD || (process.env.VERCEL ? '' : 'natal');
  if (!expected) throw new HttpError(503, 'Defina a variável ADMIN_PASSWORD na Vercel para liberar o admin.');
  const got = req.headers.get('x-admin-password') ?? '';
  if (!timingSafeEqual(sha(got), sha(expected))) {
    await new Promise((r) => setTimeout(r, 400)); // freia tentativas de adivinhar
    throw new HttpError(401, 'Senha errada.');
  }
}

/** Datas e local. Os padrões são os combinados; as variáveis EVENT_* trocam sem mexer no código. */
export function eventInfo(): EventInfo {
  return {
    place: process.env.EVENT_PLACE?.trim() || 'Outback · Shopping Eldorado',
    dateLabel: process.env.EVENT_DATE?.trim() || 'sexta, 11/12, a partir das 16h',
    deadlineLabel: process.env.EVENT_DEADLINE?.trim() || 'domingo, 29/11',
    drawLabel: process.env.EVENT_DRAW?.trim() || 'segunda, 30/11',
    giftValue: 'R$ 100',
  };
}
