'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import AvatarPicker from '@/components/AvatarPicker';
import Room, { type RoomHandle } from '@/components/Room';
import { blip, chime, setParty, setSoundOn } from '@/game/sound';
import { api, maskPhone, store } from '@/lib/client';
import { dorianLine, type DorianMoment } from '@/lib/dorian';
import { randomLook } from '@/lib/look';
import type { EventInfo, Look, MeResponse, StatusResponse } from '@/lib/types';

type Screen = 'loading' | 'home' | 'form' | 'waiting' | 'result' | 'lookup' | 'closed' | 'late' | 'error';
type Fields = Partial<Record<'name' | 'phone' | 'wish' | 'consent', string>>;

const TOKEN_KEY = 'mdd:token';
const POLL_MS = 15000;
const DEFAULT_EVENT: EventInfo = {
  place: 'Outback · Shopping Eldorado',
  dateLabel: 'sexta, 11/12, a partir das 16h',
  deadlineLabel: 'domingo, 29/11',
  drawLabel: 'segunda, 30/11',
  giftValue: 'R$ 100',
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** O Dorian já tem boneco oficial na sala; o formulário não oferece outro para ele. */
const isDorianName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .includes('dorian');

export default function MatchApp() {
  const room = useRef<RoomHandle>(null);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [screen, setScreen] = useState<Screen>('loading');
  const [soundOn, setSoundState] = useState(false);
  const [festa, setFesta] = useState(false); // modo festa ligado por quem está vendo
  const [fatal, setFatal] = useState('');
  const lastLine = useRef('');
  const lastSpeech = useRef(0);
  const taps = useRef<number[]>([]);
  const prevScreen = useRef<Screen>('loading');
  const prevDj = useRef<string | null | undefined>(undefined);

  const event = status?.event ?? DEFAULT_EVENT;
  const total = status?.total ?? 0;
  const djName = status?.people.find((p) => p.dj)?.firstName ?? null;
  const eventRef = useRef(event);
  eventRef.current = event;

  const say = useCallback((moment: DorianMoment, vars: Record<string, string> = {}, wave = false) => {
    const ev = eventRef.current;
    const all = { prazo: ev.deadlineLabel, sorteio: ev.drawLabel, festa: ev.dateLabel, ...vars };
    const text = dorianLine(moment, all, lastLine.current);
    lastLine.current = text;
    lastSpeech.current = Date.now();
    room.current?.say(text, { wave });
  }, []);

  const loadStatus = useCallback(async () => {
    const r = await api<StatusResponse>('/api/status');
    if (r.ok) {
      setStatus(r.data);
      return r.data;
    }
    if (r.status === 503) setFatal(r.error);
    return null;
  }, []);

  const routeMe = useCallback((m: MeResponse) => {
    setMe(m);
    if (m.result) setScreen('result');
    else if (m.phase === 'sorteado') setScreen('late');
    else setScreen('waiting');
  }, []);

  const refreshMe = useCallback(async () => {
    const token = store(TOKEN_KEY);
    if (!token) return;
    const r = await api<MeResponse>('/api/me', { method: 'POST', body: JSON.stringify({ token }) });
    if (r.ok) routeMe(r.data);
  }, [routeMe]);

  // carga inicial: status da festa + "já conheço este aparelho?"
  useEffect(() => {
    let alive = true;
    (async () => {
      const st = await loadStatus();
      let token = store(TOKEN_KEY);
      // Só em desenvolvimento, para conferir as telas: ?tela=form|lookup e ?token=...
      if (process.env.NODE_ENV !== 'production') {
        const q = new URLSearchParams(location.search);
        const tela = q.get('tela');
        if (tela === 'form' || tela === 'lookup') return setScreen(tela);
        token = q.get('token') ?? token;
      }
      if (token) {
        const r = await api<MeResponse>('/api/me', { method: 'POST', body: JSON.stringify({ token }) });
        if (!alive) return;
        if (r.ok) return routeMe(r.data);
        if (r.status === 404) store(TOKEN_KEY, null);
      }
      if (!alive) return;
      if (!st) setScreen('error');
      else setScreen(st.phase === 'sorteado' ? 'closed' : 'home');
    })();
    return () => {
      alive = false;
    };
  }, [loadStatus, routeMe]);

  // o Dorian comenta cada tela
  useEffect(() => {
    const prev = prevScreen.current;
    prevScreen.current = screen;
    const nome = me ? firstName(me.me.name) : '';
    switch (screen) {
      case 'home':
        say('welcome', {}, true);
        break;
      case 'form':
        say(me ? 'edit' : 'start', { nome });
        break;
      case 'waiting':
        if (prev === 'form') {
          const iAmDorian = !!status?.people.some((p) => p.pid === me?.me.pid && p.dorian);
          say(iAmDorian ? 'boss' : 'registered', { nome }, true);
          room.current?.celebrate();
          chime();
        } else say('waiting', { nome });
        break;
      case 'result':
        say(prev === 'waiting' ? 'drawDone' : 'result', { nome, codigo: me?.result?.code ?? '' }, true);
        room.current?.celebrate();
        chime();
        break;
      case 'closed':
        say('closed');
        break;
      case 'late':
        say('late', { nome });
        break;
      case 'lookup':
        say('lookup');
        break;
      case 'error':
        say('error');
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // atualiza a lista de gente na sala e percebe quando o sorteio sai
  useEffect(() => {
    if (screen === 'loading' || screen === 'error') return;
    const check = async () => {
      if (document.hidden) return; // aba escondida não gasta consulta ao banco
      const st = await loadStatus();
      if (!st) return;
      if (screen === 'waiting' && st.phase === 'sorteado') await refreshMe();
      if (screen === 'home' && st.phase === 'sorteado') setScreen('closed');
    };
    const id = setInterval(check, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [screen, loadStatus, refreshMe]);

  // o DJ chegou (ou já estava na festa quando a página abriu): o Dorian comenta
  useEffect(() => {
    const before = prevDj.current;
    prevDj.current = djName;
    if (!djName || before === djName) return;
    const firstLoad = before === undefined;
    const t = setTimeout(
      () => {
        say('dj', { dj: djName }, true);
        if (!firstLoad) room.current?.celebrate();
      },
      firstLoad ? 6500 : 400,
    );
    return () => clearTimeout(t);
  }, [djName, say]);

  // batida da música quando tem festa (só toca com o som ligado)
  useEffect(() => {
    setParty(festa || !!djName);
  }, [festa, djName]);

  // conversa fiada quando ninguém mexe (no modo festa, o Dorian fala mais)
  useEffect(() => {
    if (!festa && !['home', 'waiting', 'result'].includes(screen)) return;
    const id = setInterval(() => {
      if (Date.now() - lastSpeech.current < (festa ? 9000 : 24000)) return;
      if (festa) say('crazy');
      else if (djName && Math.random() < 0.4) say('party', { dj: djName });
      else say(screen === 'result' ? 'resultTip' : screen === 'waiting' ? 'waiting' : 'tap');
    }, 3000);
    return () => clearInterval(id);
  }, [screen, say, festa, djName]);

  const onDorianTap = useCallback(() => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 4000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      say('tapSpam');
      return;
    }
    if (festa) say('crazy');
    else if (djName && Math.random() < 0.5) say('party', { dj: djName });
    else say(screen === 'result' && Math.random() < 0.5 ? 'resultTip' : 'tap');
  }, [say, screen, festa, djName]);

  const toggleFesta = () => {
    const on = !festa;
    setFesta(on);
    if (on) {
      say('crazy', {}, true);
      chime();
    } else {
      say('crazyOff');
    }
  };

  const toggleSound = () => {
    const on = !soundOn;
    setSoundState(on);
    setSoundOn(on);
    if (on) blip();
  };

  const onRegistered = async (m: MeResponse) => {
    store(TOKEN_KEY, m.token);
    setMe(m);
    await loadStatus();
    setScreen('waiting');
  };

  const onFound = (m: MeResponse) => {
    store(TOKEN_KEY, m.token);
    void loadStatus();
    routeMe(m);
  };

  let content: React.ReactNode = null;
  switch (screen) {
    case 'loading':
      content = <p className="center hero__sub dots">Abrindo a festa</p>;
      break;
    case 'home':
      content = (
        <HomeView
          total={total}
          event={event}
          festa={festa}
          onFesta={toggleFesta}
          onStart={() => setScreen('form')}
          onLookup={() => setScreen('lookup')}
        />
      );
      break;
    case 'form':
      content = (
        <RegisterForm
          key={me ? 'edit' : 'new'}
          initial={me?.me ?? null}
          event={event}
          onDone={onRegistered}
          onCancel={() => setScreen(me ? 'waiting' : 'home')}
          onClosed={() => setScreen('closed')}
          onWishFocus={() => say('wish')}
          onLookChange={() => Date.now() - lastSpeech.current > 9000 && say('look')}
        />
      );
      break;
    case 'waiting':
      content = me && <WaitingView me={me} total={total} event={event} onEdit={() => setScreen('form')} onCheck={refreshMe} />;
      break;
    case 'result':
      content = me?.result && <ResultView me={me} event={event} />;
      break;
    case 'lookup':
      content = (
        <LookupForm
          onFound={onFound}
          onBack={() => setScreen(status?.phase === 'sorteado' ? 'closed' : 'home')}
          onNotFound={() => say('notFound')}
        />
      );
      break;
    case 'closed':
      content = <ClosedView onLookup={() => setScreen('lookup')} />;
      break;
    case 'late':
      content = me && <LateView name={firstName(me.me.name)} />;
      break;
    case 'error':
      content = <ErrorView message={fatal} />;
      break;
  }

  return (
    <div className="app">
      <header className="topbar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pluxee_logo.png" alt="Pluxee" className="topbar__logo" width={38} height={38} />
        <div className="topbar__title">
          JOIN dos Dados
          <small>Natal da Analytics</small>
        </div>
        <button
          type="button"
          className="iconbtn"
          onClick={toggleFesta}
          aria-pressed={festa}
          aria-label={festa ? 'Parar o modo festa' : 'Ligar o modo festa'}
          title="Modo festa"
        >
          🎉
        </button>
        <button type="button" className="iconbtn" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Desligar o som' : 'Ligar o som'}>
          {soundOn ? '🔊' : '🔈'}
        </button>
      </header>
      <Room
        ref={room}
        people={status?.people ?? []}
        myPid={me?.me.pid ?? null}
        party={festa}
        onDorianTap={onDorianTap}
        onBlip={blip}
      />
      <main className="panel">
        {content}
        <p className="footer">Feito com ♥ pela Analytics · Pluxee</p>
      </main>
    </div>
  );
}

// ---------- telas ----------

function HomeView({
  total,
  event,
  festa,
  onFesta,
  onStart,
  onLookup,
}: {
  total: number;
  event: EventInfo;
  festa: boolean;
  onFesta: () => void;
  onStart: () => void;
  onLookup: () => void;
}) {
  return (
    <>
      <section className="hero">
        <h1 className="hero__title">
          JOIN <span>dos</span> Dados
        </h1>
        <p className="hero__sub">Amigo secreto da Analytics · Natal 2026</p>
      </section>
      <div className="center">
        <span className="chip">
          <i className="chip__dot" />
          {total === 0 ? 'Seja a primeira pessoa na festa!' : total === 1 ? '1 pessoa já entrou na festa' : `${total} pessoas já entraram na festa`}
        </span>
      </div>
      <button type="button" className="btn" onClick={onStart}>
        ▶ Iniciar
      </button>
      <button type="button" className={festa ? 'btn btn--red' : 'btn btn--light'} onClick={onFesta} aria-pressed={festa}>
        {festa ? '⏹ Parar a festa' : '🎉 Modo festa'}
      </button>
      <div className="window">
        <div className="window__title window__title--red">📅 Agenda</div>
        <div className="window__body">
          <dl className="agenda">
            <dt>Cadastro</dt>
            <dd>até {event.deadlineLabel}</dd>
            <dt>Sorteio</dt>
            <dd>{cap(event.drawLabel)}</dd>
            <dt>Festa</dt>
            <dd>
              {cap(event.dateLabel)}
              <br />
              <span className="muted">{event.place}</span>
            </dd>
            <dt>Presente</dt>
            <dd>até {event.giftValue}</dd>
          </dl>
        </div>
      </div>
      <div className="window">
        <div className="window__title">🎄 Desafio: encontre seu JOIN!</div>
        <div className="window__body">
          <p>Cada pessoa vai receber um número e uma frase inspirada no maravilhoso mundo de Analytics &amp; Data. 😂</p>
          <p>Existe outra pessoa com o mesmo número, mas com a continuação da sua frase. 🔎 Sua missão é encontrar essa pessoa.</p>
          <p>Encontrou seu JOIN? Então vocês formam uma dupla e trocam os presentes! 🎁</p>
          <p className="callout">Só tem uma regra: não vale sair perguntando apenas o número. Use sua frase para encontrar o complemento. 😎</p>
        </div>
      </div>
      <div className="window">
        <div className="window__title window__title--green">📋 Como funciona</div>
        <div className="window__body">
          <ol className="steps">
            <li>
              <b>1</b>
              <span>
                Faça seu cadastro até {event.deadlineLabel} e conte o que você quer ganhar (até {event.giftValue}).
              </span>
            </li>
            <li>
              <b>2</b>
              <span>
                O sorteio é {event.drawLabel}: você recebe seu código (tipo A7), sua frase e o pedido de quem você tirou.
              </span>
            </li>
            <li>
              <b>3</b>
              <span>
                Compre o presente e leve para a festa: {event.dateLabel}, no {event.place}.
              </span>
            </li>
            <li>
              <b>4</b>
              <span>Na festa vamos em ordem: o A1 lê a frase, quem tiver a continuação se pronuncia e vocês trocam os presentes. Depois vem o 2, e assim por diante.</span>
            </li>
          </ol>
        </div>
      </div>
      <pre className="sql">
        SELECT * FROM <em>Festa</em>
        {'\n'}WHERE join_encontrado = 1; 🎄
      </pre>
      <div className="center">
        <button type="button" className="linkbtn" onClick={onLookup}>
          Já fiz meu cadastro
        </button>
      </div>
    </>
  );
}

interface FormProps {
  initial: { name: string; phone: string; wish: string; look: Look } | null;
  event: EventInfo;
  onDone: (m: MeResponse) => void;
  onCancel: () => void;
  onClosed: () => void;
  onWishFocus: () => void;
  onLookChange: () => void;
}

function RegisterForm({ initial, event, onDone, onCancel, onClosed, onWishFocus, onLookChange }: FormProps) {
  const editing = !!initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [wish, setWish] = useState(initial?.wish ?? '');
  const [look, setLook] = useState<Look>(() => initial?.look ?? randomLook());
  const [consent, setConsent] = useState(editing);
  const [errors, setErrors] = useState<Fields>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError('');
    const r = await api<MeResponse>('/api/register', {
      method: 'POST',
      body: JSON.stringify({ name, phone, wish, look, consent, token: store(TOKEN_KEY) ?? '' }),
    });
    setBusy(false);
    if (r.ok) return onDone(r.data);
    if (r.body.code === 'closed') return onClosed();
    const fields = (r.body.fields ?? {}) as Fields;
    setErrors(fields);
    setFormError(r.error);
    const firstBad = (['name', 'phone', 'wish', 'consent'] as const).find((k) => fields[k]);
    if (firstBad) document.getElementById(`f-${firstBad}`)?.focus();
  }

  return (
    <div className="window">
      <div className="window__title">{editing ? '✏️ Editar cadastro' : '📝 Seu cadastro'}</div>
      <form className="window__body" onSubmit={submit} noValidate>
        {formError && (
          <div className="form-error" role="alert" style={{ marginBottom: 14 }}>
            {formError}
          </div>
        )}
        <div className="field">
          <label htmlFor="f-name">Seu nome</label>
          <input
            id="f-name"
            className="input"
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'e-name' : undefined}
          />
          {errors.name && (
            <div id="e-name" className="field__error">
              {errors.name}
            </div>
          )}
        </div>
        <div className="field">
          <label htmlFor="f-phone">Seu telefone (WhatsApp)</label>
          <input
            id="f-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(11) 98765-4321"
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? 'e-phone' : 'h-phone'}
          />
          {errors.phone ? (
            <div id="e-phone" className="field__error">
              {errors.phone}
            </div>
          ) : (
            <div id="h-phone" className="field__hint">
              <span>É com ele que você vê o resultado depois.</span>
            </div>
          )}
        </div>
        <div className="field">
          <label htmlFor="f-wish">O que você quer ganhar? (até {event.giftValue})</label>
          <textarea
            id="f-wish"
            className="textarea"
            maxLength={300}
            placeholder="Ex.: um livro de suspense, uma caneca térmica ou um vinho tinto. Pode dar 2 ou 3 opções, com tamanho e cor."
            value={wish}
            onChange={(e) => setWish(e.target.value)}
            onFocus={onWishFocus}
            aria-invalid={!!errors.wish}
            aria-describedby={errors.wish ? 'e-wish' : 'h-wish'}
          />
          {errors.wish ? (
            <div id="e-wish" className="field__error">
              {errors.wish}
            </div>
          ) : (
            <div id="h-wish" className="field__hint">
              <span>Só quem tirar você vai ver.</span>
              <span>{wish.length}/300</span>
            </div>
          )}
        </div>
        <div className="field">
          <span className="field__label">Seu bonequinho na festa</span>
          {isDorianName(name) ? (
            <p className="callout">Bonjour, chefe! 😎 Você já tem o seu bonequinho oficial na sala: é o Dorian loiro de suéter natalino.</p>
          ) : (
            <AvatarPicker
              look={look}
              onChange={(l) => {
                setLook(l);
                onLookChange();
              }}
            />
          )}
        </div>
        {!editing && (
          <label className="check" htmlFor="f-consent">
            <input id="f-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span aria-hidden="true" />
            <span>Autorizo guardar meu nome, telefone e pedido só para este amigo secreto. A organização apaga tudo depois da festa.</span>
          </label>
        )}
        {errors.consent && <div className="field__error">{errors.consent}</div>}
        <div className="stack" style={{ marginTop: 18 }}>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Enviando...' : editing ? 'Salvar' : '🎄 Entrar na festa'}
          </button>
          <button type="button" className="linkbtn" onClick={onCancel}>
            Voltar
          </button>
        </div>
      </form>
    </div>
  );
}

function WaitingView({
  me,
  total,
  event,
  onEdit,
  onCheck,
}: {
  me: MeResponse;
  total: number;
  event: EventInfo;
  onEdit: () => void;
  onCheck: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <div className="window">
        <div className="window__title window__title--green">🎉 Você está na festa!</div>
        <div className="window__body">
          <p>
            Oi, <b>{firstName(me.me.name)}</b>! Seu cadastro está feito. Seu bonequinho é o do seu nome em verde. Toque no chão da sala para andar com ele.
          </p>
          <span className="field__label">Seu pedido de presente</span>
          <div className="wish">{me.me.wish}</div>
          <button type="button" className="linkbtn" onClick={onEdit} style={{ marginTop: 6 }}>
            ✏️ Editar meu cadastro
          </button>
        </div>
      </div>
      <div className="center">
        <span className="chip">
          <i className="chip__dot" />
          {total} {total === 1 ? 'pessoa' : 'pessoas'} na festa
        </span>
      </div>
      <div className="window">
        <div className="window__title">
          ⏳ <span className="dots">Aguardando o sorteio</span>
        </div>
        <div className="window__body">
          <p>
            O cadastro vai até <b>{event.deadlineLabel}</b> e o sorteio é <b>{event.drawLabel}</b>. Aí é só voltar neste mesmo link: você vai ver seu código, sua frase e o
            pedido de quem você tirou.
          </p>
          <p className="muted">Pode editar seu pedido até o sorteio.</p>
          <button
            type="button"
            className="btn btn--light"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onCheck();
              setBusy(false);
            }}
          >
            {busy ? 'Conferindo...' : 'Ver se já saiu'}
          </button>
        </div>
      </div>
    </>
  );
}

function ResultView({ me, event }: { me: MeResponse; event: EventInfo }) {
  const r = me.result!;
  const role =
    r.position === 0
      ? `Quando chamarem o número ${r.number}, você abre: leia sua frase em voz alta.`
      : r.position === 1
        ? `Quando a pessoa A${r.number} ler a frase dela, é a sua vez: complete com a sua!`
        : `Depois da pessoa B${r.number}, você fecha a frase do trio!`;
  return (
    <>
      <div className="ticket">
        <div className="ticket__label">Seu código</div>
        <div className="ticket__code">{r.code}</div>
        <div className="ticket__foot">
          {r.groupSize === 3 ? `Trio número ${r.number}` : `Dupla número ${r.number}`} de {r.totalGroups}
        </div>
      </div>
      <div className="window">
        <div className="window__title window__title--green">💬 Sua frase</div>
        <div className="window__body">
          <div className="phrase">{r.phrase}</div>
          <p className="muted" style={{ marginTop: 10 }}>
            {role}
          </p>
        </div>
      </div>
      <div className="window">
        <div className="window__title window__title--red">🎁 Seu desafio de compras</div>
        <div className="window__body">
          <p>Quem você tirou pediu:</p>
          <div className="wish">{r.giftWish}</div>
          <p className="muted" style={{ marginTop: 10 }}>
            Valor combinado: até {event.giftValue}. O nome fica em segredo: vocês se descobrem na festa! 🤫
          </p>
        </div>
      </div>
      <div className="window">
        <div className="window__title">📍 Na festa</div>
        <div className="window__body">
          <dl className="kv">
            <dt>QUANDO</dt>
            <dd>{cap(event.dateLabel)}</dd>
            <dt>ONDE</dt>
            <dd>{event.place}</dd>
            <dt>ORDEM</dt>
            <dd>1, 2, 3... A pessoa A lê, quem completa se pronuncia e vocês trocam os presentes.</dd>
          </dl>
          <p className="callout" style={{ marginTop: 12 }}>
            Não vale sair perguntando apenas o número. Use sua frase! 😎
          </p>
        </div>
      </div>
    </>
  );
}

function LookupForm({ onFound, onBack, onNotFound }: { onFound: (m: MeResponse) => void; onBack: () => void; onNotFound: () => void }) {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await api<MeResponse>('/api/me', { method: 'POST', body: JSON.stringify({ phone, name }) });
    setBusy(false);
    if (r.ok) return onFound(r.data);
    setError(r.error);
    if (r.status === 404) onNotFound();
  }

  return (
    <div className="window">
      <div className="window__title">🔑 Já me cadastrei</div>
      <form className="window__body" onSubmit={submit} noValidate>
        <p>Use o telefone e o primeiro nome do seu cadastro.</p>
        {error && (
          <div className="form-error" role="alert" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="l-phone">Telefone</label>
          <input
            id="l-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(11) 98765-4321"
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="l-name">Primeiro nome</label>
          <input id="l-name" className="input" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="stack">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Procurando...' : 'Entrar'}
          </button>
          <button type="button" className="linkbtn" onClick={onBack}>
            Voltar
          </button>
        </div>
      </form>
    </div>
  );
}

function ClosedView({ onLookup }: { onLookup: () => void }) {
  return (
    <div className="window">
      <div className="window__title window__title--red">🔒 Cadastro encerrado</div>
      <div className="window__body">
        <p>O sorteio já foi feito! Se você se cadastrou, entre com seu telefone para ver seu código, sua frase e o presente que vai comprar.</p>
        <button type="button" className="btn" onClick={onLookup}>
          Ver meu resultado
        </button>
        <p className="muted" style={{ marginTop: 12 }}>
          Não se cadastrou a tempo? Fale com a organização.
        </p>
      </div>
    </div>
  );
}

function LateView({ name }: { name: string }) {
  return (
    <div className="window">
      <div className="window__title window__title--red">⏰ Quase lá, {name}!</div>
      <div className="window__body">
        <p>Seu cadastro chegou depois do sorteio, então você ainda não tem frase nem par.</p>
        <p>Fale com a organização: dá para refazer o sorteio com você dentro.</p>
      </div>
    </div>
  );
}

function ErrorView({ message }: { message: string }) {
  return (
    <div className="window">
      <div className="window__title window__title--red">⚠️ Ops</div>
      <div className="window__body">
        <p>{message || 'Não consegui falar com o servidor agora.'}</p>
        <button type="button" className="btn" onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
