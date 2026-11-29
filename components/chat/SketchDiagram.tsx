'use client';

/** Draws a keyword answer's sketch, inline and in a zoomable overlay. */
import { useEffect, useState } from 'react';

type Sketch = { kind: 'mindmap' | 'flow'; root: string; branches: string[] };

function Svg({ sketch, langHi, wide }: { sketch: Sketch; langHi: boolean; wide?: boolean }) {
  const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  const W = 460;
  const rootLimit = wide ? 40 : 20;
  const branchLimit = wide ? 46 : 30;
  const flowLimit = wide ? 52 : 38;

  if (sketch.kind === 'flow') {
    const rowH = 40;
    const H = sketch.branches.length * rowH + 8;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${sketch.root}: ${sketch.branches.join(', ')}`}>
        {sketch.branches.map((b, i) => (
          <g key={`${b}-${i}`}>
            <rect x={90} y={i * rowH + 4} width={W - 180} height={26} rx={6} className="ch-sk-box" />
            <text x={W / 2} y={i * rowH + 21} textAnchor="middle" className="ch-sk-text">{cut(b, flowLimit)}</text>
            {i < sketch.branches.length - 1 && (
              <path d={`M${W / 2} ${i * rowH + 30} L${W / 2} ${(i + 1) * rowH + 3}`} className="ch-sk-line" />
            )}
          </g>
        ))}
      </svg>
    );
  }

  const rowH = 32;
  const H = Math.max(96, sketch.branches.length * rowH + 12);
  const midY = H / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${sketch.root}: ${sketch.branches.join(', ')}`}>
      <rect x={6} y={midY - 18} width={150} height={36} rx={8} className="ch-sk-root" />
      <text x={81} y={midY + 4} textAnchor="middle" className="ch-sk-text ch-sk-text-root">{cut(sketch.root, rootLimit)}</text>
      {sketch.branches.map((b, i) => {
        const y = 8 + i * rowH + 14;
        return (
          <g key={`${b}-${i}`}>
            <path d={`M156 ${midY} C196 ${midY}, 206 ${y}, 244 ${y}`} className="ch-sk-line" />
            <rect x={244} y={y - 13} width={W - 252} height={26} rx={6} className="ch-sk-box" />
            <text x={252} y={y + 4} className="ch-sk-text">{cut(b, branchLimit)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function SketchDiagram({ sketch, langHi }: { sketch: Sketch; langHi: boolean }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1.5);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = before; };
  }, [open]);

  const zoomBy = (d: number) => setZoom((z) => Math.min(3, Math.max(1, Math.round((z + d) * 100) / 100)));

  return (
    <>
      <figure className="ch-sketch">
        <figcaption>
          <span>{langHi ? 'आरेख' : 'Diagram'} · {sketch.root}</span>
          <button type="button" className="ch-sk-expand" onClick={() => setOpen(true)}
            aria-label={langHi ? 'आरेख बड़ा करें' : 'Enlarge diagram'}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
            </svg>
          </button>
        </figcaption>
        <Svg sketch={sketch} langHi={langHi} />
      </figure>

      {open && (
        <div className="ch-sk-modal" role="dialog" aria-modal="true" aria-label={sketch.root}
          onClick={() => setOpen(false)}>
          <div className="ch-sk-card" onClick={(e) => e.stopPropagation()}>
            <div className="ch-sk-head">
              <span className="ch-sk-title">{sketch.root}</span>
              <div className="ch-sk-tools">
                <button type="button" onClick={() => zoomBy(-0.25)} aria-label={langHi ? 'छोटा करें' : 'Zoom out'}>−</button>
                <span className="ch-sk-pct">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => zoomBy(0.25)} aria-label={langHi ? 'बड़ा करें' : 'Zoom in'}>+</button>
                <button type="button" onClick={() => setOpen(false)} aria-label={langHi ? 'बंद करें' : 'Close'}>✕</button>
              </div>
            </div>
            <div className="ch-sk-body">
              <div style={{ width: `${zoom * 100}%` }}>
                <Svg sketch={sketch} langHi={langHi} wide />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
