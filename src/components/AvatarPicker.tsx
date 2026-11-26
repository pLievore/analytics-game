'use client';

import { useEffect, useRef } from 'react';
import { buildAvatar } from '@/game/avatar';
import { HAIR_COLORS, SHIRTS, SKINS } from '@/game/palette';
import { LOOK_OPTIONS, randomLook, type LookKey } from '@/lib/look';
import type { Look } from '@/lib/types';

const ROWS: { key: LookKey; label: string; swatch?: (i: number) => string }[] = [
  { key: 'skin', label: 'Pele', swatch: (i) => SKINS[i].base },
  { key: 'hair', label: 'Cabelo' },
  { key: 'hairColor', label: 'Cor do cabelo', swatch: (i) => HAIR_COLORS[i].base },
  { key: 'shirt', label: 'Roupa', swatch: (i) => SHIRTS[i].base },
  { key: 'hat', label: 'Acessório' },
];

export default function AvatarPicker({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current!;
    const ctx = cv.getContext('2d')!;
    const sprite = buildAvatar(look);
    let tick = 0;
    const draw = () => {
      tick++;
      // acena logo depois de mudar e pisca de vez em quando
      const img = tick < 8 ? sprite.front[tick % 2 ? 'wave1' : 'wave2'] : tick % 22 === 0 ? sprite.front.blink : sprite.front.stand;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0);
    };
    draw();
    const id = setInterval(draw, 160);
    return () => clearInterval(id);
  }, [look]);

  const step = (k: LookKey, d: number) => {
    const n = LOOK_OPTIONS[k].length;
    onChange({ ...look, [k]: (look[k] + d + n) % n });
  };

  return (
    <div className="picker">
      <div className="picker__stage">
        <canvas ref={canvasRef} width={24} height={44} role="img" aria-label="Prévia do seu bonequinho" />
      </div>
      <div className="picker__rows">
        {ROWS.map((r) => (
          <div key={r.key} className="stepper" role="group" aria-label={r.label}>
            <button type="button" onClick={() => step(r.key, -1)} aria-label={`${r.label}: anterior`}>
              ◀
            </button>
            <span aria-live="polite">
              {r.swatch && <i className="swatch" style={{ background: r.swatch(look[r.key]) }} />}
              {LOOK_OPTIONS[r.key][look[r.key]]}
            </span>
            <button type="button" onClick={() => step(r.key, 1)} aria-label={`${r.label}: próximo`}>
              ▶
            </button>
          </div>
        ))}
        <button type="button" className="linkbtn" onClick={() => onChange(randomLook())}>
          🎲 Sortear um visual
        </button>
      </div>
    </div>
  );
}
