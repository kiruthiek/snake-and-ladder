import { LADDERS, SNAKES, Player, center, numberAt } from "./engine";

function Ladder({ a, b }: { a: number; b: number }) {
  const p = center(a), q = center(b);
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
  const nx = (-dy / len) * 1.4, ny = (dx / len) * 1.4;
  const rungs = Math.max(3, Math.floor(len / 6));
  return (
    <g stroke="#8b5a2b" strokeWidth="0.8" strokeLinecap="round" opacity="0.8">
      <line x1={p.x + nx} y1={p.y + ny} x2={q.x + nx} y2={q.y + ny} />
      <line x1={p.x - nx} y1={p.y - ny} x2={q.x - nx} y2={q.y - ny} />
      {Array.from({ length: rungs }, (_, i) => {
        const t = (i + 1) / (rungs + 1);
        const cx = p.x + dx * t, cy = p.y + dy * t;
        return <line key={i} x1={cx + nx} y1={cy + ny} x2={cx - nx} y2={cy - ny} />;
      })}
    </g>
  );
}

function Snake({ head, tail }: { head: number; tail: number }) {
  const h = center(head), t = center(tail);
  const dx = t.x - h.x, dy = t.y - h.y, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  const amp = Math.min(8, len / 4);
  const d = `M${h.x} ${h.y} C${h.x + dx * 0.33 + nx * amp} ${h.y + dy * 0.33 + ny * amp} ${
    h.x + dx * 0.66 - nx * amp
  } ${h.y + dy * 0.66 - ny * amp} ${t.x} ${t.y}`;
  return (
    <g opacity="0.75">
      <path d={d} fill="none" stroke="#7c3aed" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx={h.x} cy={h.y} r="1.8" fill="#dc2626" />
    </g>
  );
}

export function Board({ players }: { players: Player[] }) {
  const cells = [];
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const n = numberAt(row, col);
      const here = players.filter((p) => p.pos === n);
      cells.push(
        <div key={n} className={`cell ${(row + col) % 2 ? "a" : "b"} ${n === 1 ? "start" : ""} ${n === 100 ? "end" : ""}`}>
          <span className="num">{n}</span>
          {LADDERS[n] && <span className="tag">🪜{LADDERS[n]}</span>}
          {SNAKES[n] && <span className="tag">🐍{SNAKES[n]}</span>}
          <div className="tokens">
            {here.map((p) => (
              <i key={p.id} className="token" style={{ background: p.color }} title={p.name}>
                {p.name[0]?.toUpperCase()}
              </i>
            ))}
          </div>
        </div>
      );
    }
  }
  return (
    <div className="board-wrap">
      <div className="board" role="img" aria-label="Snake and ladder board, 100 squares">{cells}</div>
      <svg className="overlay" viewBox="0 0 100 100" aria-hidden="true">
        {Object.entries(LADDERS).map(([a, b]) => <Ladder key={a} a={+a} b={b} />)}
        {Object.entries(SNAKES).map(([h, t]) => <Snake key={h} head={+h} tail={t} />)}
      </svg>
    </div>
  );
}