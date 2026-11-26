// Tipos compartilhados entre o navegador e o servidor.

export type Phase = 'cadastro' | 'sorteado';
export type Letter = 'A' | 'B' | 'C';

/** Aparência do bonequinho (índices das opções em look.ts). */
export interface Look {
  skin: number;
  hair: number;
  hairColor: number;
  shirt: number;
  hat: number;
}

/** Cadastro completo, só no servidor. */
export interface Participant {
  pid: string; // id público aleatório (é o que vai para o navegador)
  token: string; // segredo do aparelho da pessoa
  phone: string; // só dígitos, com DDD
  name: string;
  wish: string; // o presente que a pessoa quer ganhar
  look: Look;
  createdAt: number;
  updatedAt: number;
}

export interface DrawMember {
  pid: string;
  letter: Letter;
}

export interface DrawGroup {
  number: number; // ordem na festa: 1, 2, 3...
  phraseId: string; // P01..P20 ou T1/T2 (trio)
  parts: string[]; // uma parte da frase por pessoa, na ordem A, B (C)
  members: DrawMember[];
}

export interface Draw {
  drawnAt: number;
  groups: DrawGroup[];
}

export interface PublicPerson {
  pid: string;
  firstName: string;
  look: Look;
  dj?: boolean; // DJ da festa: chega com a caixa de som e requebra até o chão
  dorian?: boolean; // é o próprio Dorian: usa o boneco oficial dele, sem criar outro
}

export interface EventInfo {
  place: string;
  dateLabel: string; // dia e hora da festa, ex.: "sexta, 11/12, a partir das 16h"
  deadlineLabel: string; // último dia para se cadastrar
  drawLabel: string; // dia do sorteio
  giftValue: string;
}

export interface StatusResponse {
  phase: Phase;
  total: number;
  people: PublicPerson[];
  event: EventInfo;
}

export interface MyResult {
  code: string; // ex.: A7
  letter: Letter;
  number: number;
  phrase: string;
  groupSize: number; // 2 (dupla) ou 3 (trio)
  position: number; // 0 = A, 1 = B, 2 = C
  giftWish: string; // o pedido de quem a pessoa tirou (sem o nome)
  totalGroups: number;
}

export interface MeInfo {
  pid: string;
  name: string;
  phone: string; // formatado, para a própria pessoa conferir
  wish: string;
  look: Look;
}

export interface MeResponse {
  token: string;
  me: MeInfo;
  phase: Phase;
  result: MyResult | null;
}

export interface AdminPerson {
  pid: string;
  name: string;
  phone: string;
  wish: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminGroupMember {
  pid: string;
  letter: Letter;
  name: string;
  phone: string;
  phrase: string;
  wish: string;
  buysFor: string; // nome de quem esta pessoa presenteia
}

export interface AdminGroup {
  number: number;
  phraseId: string;
  members: AdminGroupMember[];
}

export interface AdminState {
  event: EventInfo;
  phase: Phase;
  storage: 'redis' | 'arquivo';
  maxPeople: number;
  people: AdminPerson[];
  drawnAt: number | null;
  groups: AdminGroup[];
  withoutGroup: string[]; // nomes de quem se cadastrou depois do sorteio
}
