import { phaseOf, publicPeople } from '@/lib/api';
import { eventInfo, handle, json } from '@/lib/server';
import { getStore } from '@/lib/store';
import type { StatusResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handle(async () => {
    const store = getStore();
    const [all, draw] = await Promise.all([store.list(), store.getDraw()]);
    const body: StatusResponse = {
      phase: phaseOf(draw),
      total: all.length,
      people: publicPeople(all),
      event: eventInfo(),
    };
    return json(body);
  });
}
