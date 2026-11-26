// Onde os cadastros ficam guardados.
// Na Vercel: Upstash Redis (variáveis UPSTASH_REDIS_REST_* ou KV_REST_API_*).
// No computador, sem essas variáveis: um arquivo em .data/ (só para testar).

import { Redis } from '@upstash/redis';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Draw, Participant } from './types.ts';

export interface Store {
  kind: 'redis' | 'arquivo';
  list(): Promise<Participant[]>;
  get(phone: string): Promise<Participant | null>;
  put(p: Participant): Promise<void>;
  remove(phone: string): Promise<void>;
  getDraw(): Promise<Draw | null>;
  /** Grava o sorteio só se ainda não existir um. Devolve false se já existia. */
  createDraw(d: Draw): Promise<boolean>;
  clearDraw(): Promise<void>;
  reset(): Promise<void>;
}

export class StoreNotConfigured extends Error {
  constructor() {
    super('Banco não configurado: conecte o Upstash Redis ao projeto na Vercel (veja o README).');
  }
}

const PREFIX = process.env.STORE_PREFIX || 'match-dos-dados';
const K_PEOPLE = `${PREFIX}:participants`;
const K_DRAW = `${PREFIX}:draw`;

function byCreation(a: Participant, b: Participant) {
  return a.createdAt - b.createdAt;
}

function redisStore(redis: Redis): Store {
  return {
    kind: 'redis',
    async list() {
      const all = await redis.hgetall<Record<string, Participant>>(K_PEOPLE);
      return Object.values(all ?? {}).sort(byCreation);
    },
    async get(phone) {
      return (await redis.hget<Participant>(K_PEOPLE, phone)) ?? null;
    },
    async put(p) {
      await redis.hset(K_PEOPLE, { [p.phone]: p });
    },
    async remove(phone) {
      await redis.hdel(K_PEOPLE, phone);
    },
    async getDraw() {
      return (await redis.get<Draw>(K_DRAW)) ?? null;
    },
    async createDraw(d) {
      const ok = await redis.set(K_DRAW, d, { nx: true });
      return ok === 'OK';
    },
    async clearDraw() {
      await redis.del(K_DRAW);
    },
    async reset() {
      await redis.del(K_PEOPLE, K_DRAW);
    },
  };
}

interface FileData {
  participants: Record<string, Participant>;
  draw: Draw | null;
}

function fileStore(): Store {
  const file = path.join(process.cwd(), '.data', 'match-dos-dados.json');
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<FileData> {
    try {
      return JSON.parse(await fs.readFile(file, 'utf8')) as FileData;
    } catch {
      return { participants: {}, draw: null };
    }
  }
  async function write(data: FileData) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
  }
  // Uma escrita por vez, para dois cadastros simultâneos não se atropelarem.
  function change<T>(fn: (d: FileData) => T | Promise<T>): Promise<T> {
    const run = queue.then(async () => {
      const d = await read();
      const out = await fn(d);
      await write(d);
      return out;
    });
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    kind: 'arquivo',
    async list() {
      return Object.values((await read()).participants).sort(byCreation);
    },
    async get(phone) {
      return (await read()).participants[phone] ?? null;
    },
    put: (p) =>
      change((d) => {
        d.participants[p.phone] = p;
      }),
    remove: (phone) =>
      change((d) => {
        delete d.participants[phone];
      }),
    async getDraw() {
      return (await read()).draw;
    },
    createDraw: (draw) =>
      change((d) => {
        if (d.draw) return false;
        d.draw = draw;
        return true;
      }),
    clearDraw: () =>
      change((d) => {
        d.draw = null;
      }),
    reset: () =>
      change((d) => {
        d.participants = {};
        d.draw = null;
      }),
  };
}

let cached: Store | null = null;

/** Acha as variáveis do Upstash, inclusive com prefixo próprio (ex.: MEU_KV_REST_API_URL). */
function upstashEnv(): { url?: string; token?: string } {
  const env = process.env;
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    return { url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN };
  }
  const urlKey = Object.keys(env).find((k) => k.endsWith('KV_REST_API_URL') && env[k]);
  if (!urlKey) return {};
  return { url: env[urlKey], token: env[urlKey.replace(/URL$/, 'TOKEN')] };
}

export function getStore(): Store {
  if (cached) return cached;
  const { url, token } = upstashEnv();
  if (url && token) {
    cached = redisStore(new Redis({ url, token }));
  } else if (process.env.VERCEL) {
    throw new StoreNotConfigured();
  } else {
    cached = fileStore();
  }
  return cached;
}
