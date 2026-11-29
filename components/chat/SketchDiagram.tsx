/** Draws a keyword answer's sketch: a mind-map from the root to its branches, or a flow down a sequence. */
export default function SketchDiagram({ sketch, langHi }: { sketch: { kind: 'mindmap' | 'flow'; root: string; branches: string[] }; langHi: boolean }) {
  const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  const W = 460;

  if (sketch.kind === 'flow') {
    const rowH = 40;
    const H = sketch.branches.length * rowH + 8;
    return (
      <figure className="ch-sketch">
        <figcaption>{langHi ? 'आरेख' : 'Diagram'} · {sketch.root}</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${sketch.root}: ${sketch.branches.join(', ')}`}>
          {sketch.branches.map((b, i) => (
            <g key={`${b}-${i}`}>
              <rect x={90} y={i * rowH + 4} width={W - 180} height={26} rx={6} className="ch-sk-box" />
              <text x={W / 2} y={i * rowH + 21} textAnchor="middle" className="ch-sk-text">{cut(b, 38)}</text>
              {i < sketch.branches.length - 1 && (
                <path d={`M${W / 2} ${i * rowH + 30} L${W / 2} ${(i + 1) * rowH + 3}`} className="ch-sk-line" />
              )}
            </g>
          ))}
        </svg>
      </figure>
    );
  }

  const rowH = 32;
  const H = Math.max(96, sketch.branches.length * rowH + 12);
  const midY = H / 2;
  return (
    <figure className="ch-sketch">
      <figcaption>{langHi ? 'आरेख' : 'Diagram'} · {sketch.root}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${sketch.root}: ${sketch.branches.join(', ')}`}>
        <rect x={6} y={midY - 18} width={150} height={36} rx={8} className="ch-sk-root" />
        <text x={81} y={midY + 4} textAnchor="middle" className="ch-sk-text ch-sk-text-root">{cut(sketch.root, 20)}</text>
        {sketch.branches.map((b, i) => {
          const y = 8 + i * rowH + 14;
          return (
            <g key={`${b}-${i}`}>
              <path d={`M156 ${midY} C196 ${midY}, 206 ${y}, 244 ${y}`} className="ch-sk-line" />
              <rect x={244} y={y - 13} width={W - 252} height={26} rx={6} className="ch-sk-box" />
              <text x={252} y={y + 4} className="ch-sk-text">{cut(b, 30)}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

