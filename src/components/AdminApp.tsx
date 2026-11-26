'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { AdminState } from '@/lib/types';

const PWD_KEY = 'mdd:admin';

type Msg = { kind: 'ok' | 'err'; text: string } | null;

function plan(n: number): string {
  if (n < 2) return 'Precisa de pelo menos 2 pessoas';
  if (n % 2 === 0) return `${n / 2} duplas`;
  const pairs = (n - 3) / 2;
  return pairs ? `${pairs} duplas + 1 trio` : '1 trio';
}

function csvCell(v: string | number): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita fórmula no Excel
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(st: AdminState): string {
  const rows: (string | number)[][] = [];
  if (st.groups.length) {
    rows.push(['Número', 'Código', 'Nome', 'Telefone', 'Frase', 'Pedido (quer ganhar)', 'Compra o presente de']);
    for (const g of st.groups) {
      for (const m of g.members) rows.push([g.number, `${m.letter}${g.number}`, m.name, m.phone, m.phrase, m.wish, m.buysFor]);
    }
  } else {
    rows.push(['Nome', 'Telefone', 'Pedido (quer ganhar)', 'Cadastro em']);
    for (const p of st.people) rows.push([p.name, p.phone, p.wish, new Date(p.createdAt).toLocaleString('pt-BR')]);
  }
  return '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function AdminApp() {
  const [pwd, setPwd] = useState('');
  const [typed, setTyped] = useState('');
  const [st, setSt] = useState<AdminState | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  const call = useCallback(async (password: string, method: 'GET' | 'POST', body?: object) => {
    try {
      const res = await fetch('/api/admin', {
        method,
        cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-admin-password': password },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, data };
    } catch {
      return { ok: false, data: { error: 'Sem conexão.' } };
    }
  }, []);

  const login = useCallback(
    async (password: string) => {
      setBusy(true);
      const r = await call(password, 'GET');
      setBusy(false);
      if (r.ok) {
        setPwd(password);
        setSt(r.data as AdminState);
        setMsg(null);
        try {
          sessionStorage.setItem(PWD_KEY, password);
        } catch {}
      } else {
        setMsg({ kind: 'err', text: (r.data as { error?: string }).error ?? 'Não deu certo.' });
        try {
          sessionStorage.removeItem(PWD_KEY);
        } catch {}
      }
    },
    [call],
  );

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(PWD_KEY);
    } catch {}
    // Só em desenvolvimento, para conferir a tela: ?senha=...
    if (process.env.NODE_ENV !== 'production') saved = new URLSearchParams(location.search).get('senha') ?? saved;
    if (saved) void login(saved);
  }, [login]);

  useEffect(() => {
    if (!pwd) return;
    const id = setInterval(async () => {
      const r = await call(pwd, 'GET');
      if (r.ok) setSt(r.data as AdminState);
    }, 20000);
    return () => clearInterval(id);
  }, [pwd, call]);

  const act = async (body: object, okText?: string) => {
    setBusy(true);
    const r = await call(pwd, 'POST', body);
    setBusy(false);
    if (r.ok) {
      setSt(r.data as AdminState);
      setMsg(okText ? { kind: 'ok', text: okText } : null);
    } else {
      setMsg({ kind: 'err', text: (r.data as { error?: string }).error ?? 'Não deu certo.' });
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMsg({ kind: 'ok', text: 'Mensagem copiada! É só colar no grupo.' });
    } catch {
      window.prompt('Copie a mensagem:', text);
    }
  };

  if (!pwd) {
    return (
      <div className="admin">
        <h1>🎄 Admin · MATCH dos Dados</h1>
        {msg && (
          <div className="form-error" role="alert">
            {msg.text}
          </div>
        )}
        <div className="window" style={{ maxWidth: 420 }}>
          <div className="window__title">🔑 Entrar</div>
          <form
            className="window__body"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void login(typed);
            }}
          >
            <div className="field">
              <label htmlFor="a-pwd">Senha do admin</label>
              <input id="a-pwd" className="input" type="password" autoComplete="current-password" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </div>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Entrando...' : 'Entrar'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!st) return null;
  const drawn = st.phase === 'sorteado';
  const group = stage !== null ? st.groups[stage] : null;
  const ev = st.event;
  const origin = window.location.origin;
  const invite =
    `🎄 *MATCH dos Dados*: o amigo secreto da Analytics!\n\n` +
    `Entre no link, faça seu cadastro e conte o que você quer ganhar (até ${ev.giftValue}):\n${origin}\n\n` +
    `📅 Cadastro até ${ev.deadlineLabel}\n🎲 Sorteio: ${ev.drawLabel}\n🎁 Festa: ${ev.dateLabel}, no ${ev.place}`;
  const drawnMsg =
    `🎉 *O sorteio do MATCH dos Dados saiu!*\n\n` +
    `Entre no link para ver seu código, sua frase e o presente que você vai comprar (até ${ev.giftValue}):\n${origin}\n\n` +
    `🎁 Festa: ${ev.dateLabel}, no ${ev.place}. Vamos em ordem: o A1 lê a frase, quem tiver a continuação se pronuncia e vocês trocam os presentes. Não vale perguntar só o número! 😎`;

  return (
    <div className="admin">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h1>🎄 Admin · MATCH dos Dados</h1>
        <a className="linkbtn" href="/">
          Ver a página das pessoas
        </a>
      </div>

      {msg && (
        <div className={msg.kind === 'err' ? 'form-error' : 'callout'} role="status" style={{ color: 'var(--ink)' }}>
          {msg.text}
        </div>
      )}

      {st.storage === 'arquivo' && (
        <div className="callout" style={{ color: 'var(--ink)' }}>
          Os dados estão num arquivo local (modo de teste). Na Vercel, conecte o Upstash Redis.
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <span>CADASTROS</span>
          <b>
            {st.people.length}
            <small style={{ fontSize: 10 }}> / {st.maxPeople}</small>
          </b>
        </div>
        <div className="stat">
          <span>SITUAÇÃO</span>
          <b style={{ fontSize: 12, lineHeight: 1.6 }}>{drawn ? `Sorteado em ${new Date(st.drawnAt!).toLocaleString('pt-BR')}` : 'Cadastro aberto'}</b>
        </div>
        <div className="stat">
          <span>FORMAÇÃO</span>
          <b style={{ fontSize: 12, lineHeight: 1.6 }}>{drawn ? `${st.groups.length} grupos` : plan(st.people.length)}</b>
        </div>
      </div>

      <div className="toolbar">
        {!drawn ? (
          <button
            type="button"
            className="btn btn--small"
            disabled={busy || st.people.length < 2}
            onClick={() => {
              if (window.confirm(`Sortear agora com ${st.people.length} pessoas (${plan(st.people.length)})? O cadastro fecha.`)) {
                void act({ action: 'draw' }, 'Sorteio feito! Copie o aviso e mande no grupo.');
              }
            }}
          >
            🎲 Sortear agora
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                setRevealed(false);
                setStage(0);
              }}
            >
              🎤 Modo festa
            </button>
            <button
              type="button"
              className="btn btn--light btn--small"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Desfazer o sorteio? Os pares e frases atuais somem e o cadastro reabre.')) {
                  void act({ action: 'undo' }, 'Sorteio desfeito. Cadastro reaberto.');
                }
              }}
            >
              ↩ Desfazer sorteio
            </button>
          </>
        )}
        <button type="button" className="btn btn--light btn--small" onClick={() => copy(drawn ? drawnMsg : invite)}>
          📋 {drawn ? 'Copiar aviso do sorteio' : 'Copiar convite'}
        </button>
        <button type="button" className="btn btn--light btn--small" onClick={() => download('match-dos-dados.csv', toCsv(st))}>
          ⬇ Baixar CSV
        </button>
        <button type="button" className="btn btn--light btn--small" disabled={busy} onClick={() => void login(pwd)}>
          ⟳ Atualizar
        </button>
        <button
          type="button"
          className="btn btn--red btn--small"
          disabled={busy}
          onClick={() => {
            const ok = window.prompt('Isso apaga TODOS os cadastros e o sorteio. Digite APAGAR para confirmar.');
            if (ok === 'APAGAR') void act({ action: 'reset', confirm: 'APAGAR' }, 'Tudo apagado.');
          }}
        >
          🗑 Apagar tudo
        </button>
      </div>

      {drawn && st.withoutGroup.length > 0 && (
        <div className="form-error">
          Cadastraram depois do sorteio e estão sem par: {st.withoutGroup.join(', ')}. Desfaça e sorteie de novo para incluir.
        </div>
      )}

      {drawn && (
        <div className="window">
          <div className="window__title window__title--green">🧩 Pares e frases (ordem da festa)</div>
          <div className="window__body">
            <table className="table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nome</th>
                  <th>Frase</th>
                  <th>Compra o presente de</th>
                  <th>Pedido (quer ganhar)</th>
                </tr>
              </thead>
              <tbody>
                {st.groups.map((g) =>
                  g.members.map((m, k) => (
                    <tr key={m.pid} style={k === 0 ? { borderTop: '3px solid var(--ink)' } : undefined}>
                      <td>
                        <span className="pill">
                          {m.letter}
                          {g.number}
                        </span>
                      </td>
                      <td>
                        {m.name}
                        <div className="muted">{m.phone}</div>
                      </td>
                      <td className="wrap">{m.phrase}</td>
                      <td>{m.buysFor}</td>
                      <td className="wrap">{m.wish}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="window">
        <div className="window__title">👥 Cadastros</div>
        <div className="window__body">
          {st.people.length === 0 ? (
            <p>Ninguém se cadastrou ainda. Copie o convite e mande no grupo!</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>Pedido</th>
                  <th>Cadastro</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {st.people.map((p) => (
                  <tr key={p.pid}>
                    <td>{p.name}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.phone}</td>
                    <td className="wrap">{p.wish}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(p.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                    <td>
                      <button
                        type="button"
                        className="linkbtn"
                        disabled={busy || drawn}
                        title={drawn ? 'Desfaça o sorteio antes de remover' : undefined}
                        onClick={() => {
                          if (window.confirm(`Remover ${p.name} da festa?`)) void act({ action: 'remove', pid: p.pid }, `${p.name} removido(a).`);
                        }}
                      >
                        remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {group && (
        <div className="stage" role="dialog" aria-modal="true" aria-label="Modo festa">
          <div className="stage__num">
            Nº {group.number} de {st.groups.length}
            {group.members.length === 3 ? ' · TRIO' : ''}
          </div>
          <div className="stage__who">
            A{group.number} ({group.members[0].name}), leia sua frase:
          </div>
          <div className="stage__phrase">{group.members[0].phrase}</div>
          {revealed ? (
            <>
              {group.members.slice(1).map((m) => (
                <div key={m.pid}>
                  <div className="stage__who">
                    {m.letter}
                    {group.number} completou:
                  </div>
                  <div className="stage__phrase">{m.phrase}</div>
                </div>
              ))}
              <div className="stage__who">🎁 MATCH: {group.members.map((m) => m.name).join(' + ')}</div>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setRevealed(true)}>
              Revelar o MATCH
            </button>
          )}
          <div className="stage__nav">
            <button
              type="button"
              className="btn btn--light btn--small"
              disabled={stage === 0}
              onClick={() => {
                setRevealed(false);
                setStage((s) => Math.max(0, (s ?? 0) - 1));
              }}
            >
              ◀ Anterior
            </button>
            <button
              type="button"
              className="btn btn--small"
              disabled={stage === st.groups.length - 1}
              onClick={() => {
                setRevealed(false);
                setStage((s) => Math.min(st.groups.length - 1, (s ?? 0) + 1));
              }}
            >
              Próximo ▶
            </button>
            <button type="button" className="btn btn--red btn--small" onClick={() => setStage(null)}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
