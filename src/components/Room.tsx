'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { RoomEngine } from '@/game/engine';
import type { PublicPerson } from '@/lib/types';

export interface RoomHandle {
  say(text: string, opts?: { wave?: boolean; instant?: boolean }): void;
  celebrate(): void;
}

interface Props {
  people: PublicPerson[];
  myPid: string | null;
  party?: boolean; // modo festa: todo mundo dança e fala
  onDorianTap?: () => void;
  onBlip?: () => void;
  ref?: Ref<RoomHandle>;
}

const CHATTER_SLOTS = 6;

export default function Room({ people, myPid, party = false, onDorianTap, onBlip, ref }: Props) {
  const chatterRefs = useRef<HTMLDivElement[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const tailRef = useRef<HTMLElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RoomEngine | null>(null);
  const handlers = useRef({ onDorianTap, onBlip });
  const [spoken, setSpoken] = useState('');

  useEffect(() => {
    handlers.current = { onDorianTap, onBlip };
  });

  useEffect(() => {
    const engine = new RoomEngine(canvasRef.current!, {
      bubble: bubbleRef.current!,
      bubbleText: textRef.current!,
      tail: tailRef.current!,
      dorianTag: tagRef.current!,
      tip: tipRef.current!,
      chatter: chatterRefs.current,
    });
    engine.onDorianTap = () => handlers.current.onDorianTap?.();
    engine.onBlip = () => handlers.current.onBlip?.();
    engine.start();
    engineRef.current = engine;
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  const peopleKey = JSON.stringify(people.map((p) => [p.pid, p.firstName, p.look]));
  useEffect(() => {
    engineRef.current?.setPeople(people);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peopleKey]);

  useEffect(() => {
    engineRef.current?.setMe(myPid);
  }, [myPid]);

  useEffect(() => {
    engineRef.current?.setCrazy(party);
  }, [party]);

  useImperativeHandle(
    ref,
    () => ({
      say(text, opts) {
        engineRef.current?.say(text, opts);
        setSpoken(text);
      },
      celebrate() {
        engineRef.current?.celebrate();
      },
    }),
    [],
  );

  return (
    <div className="room">
      <canvas
        ref={canvasRef}
        className="room__canvas"
        width={256}
        height={224}
        role="img"
        aria-label="Sala de Natal em pixel art com o Dorian, a árvore e as pessoas que já se cadastraram"
      />
      <div ref={bubbleRef} className="bubble" aria-hidden="true">
        <span className="bubble__name">Dorian:</span>
        <span ref={textRef} />
        <i ref={tailRef} className="bubble__tail" />
      </div>
      <div ref={tagRef} className="nametag nametag--boss" aria-hidden="true" style={{ opacity: 0 }}>
        ★ Dorian
      </div>
      <div ref={tipRef} className="nametag" aria-hidden="true" style={{ opacity: 0 }} />
      {Array.from({ length: CHATTER_SLOTS }, (_, k) => (
        <div
          key={k}
          ref={(el) => {
            if (el) chatterRefs.current[k] = el;
          }}
          className="chatter"
          aria-hidden="true"
          style={{ opacity: 0 }}
        />
      ))}
      <p className="sr-only" aria-live="polite">
        {spoken ? `Dorian diz: ${spoken}` : ''}
      </p>
    </div>
  );
}
