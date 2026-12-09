import { useEffect, useRef, useState } from "react";
import { Board } from "./Board";
import { COLORS, COLOR_NAMES, Player, resolve } from "./engine";

type Cfg = { name: string; ai: boolean };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

// Uses the Python API on Vercel; falls back to Math.random locally.
async function getDice(): Promise<number> {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 1500);
    const res = await fetch("/api/dice", { signal: ctl.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) throw new Error("bad response");
    const { value } = await res.json();
    if (Number.isInteger(value) && value >= 1 && value <= 6) return value;
  } catch {
    /* fall through */
  }
  return Math.floor(Math.random() * 6) + 1;
}

function Setup({ onStart, onBack }: { onStart: (c: Cfg[]) => void; onBack: () => void }) {
  const [cfg, setCfg] = useState<Cfg[]>(() => {
    try {
      const s = JSON.parse(localStorage.getItem("sl-cfg") || "");
      if (Array.isArray(s) && s.length >= 2 && s.length <= 4) return s;
    } catch { /* ignore */ }
    return [{ name: "Player 1", ai: false }, { name: "Computer", ai: true }];
  });

  const setCount = (n: number) =>
    setCfg((c) => Array.from({ length: n }, (_, i) => c[i] ?? { name: `Player ${i + 1}`, ai: true }));
  const update = (i: number, patch: Partial<Cfg>) =>
    setCfg((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <section className="card">
      <h2>Game setup</h2>
      <div className="row" role="group" aria-label="Number of players">
        {[2, 3, 4].map((n) => (
          <button key={n} className={cfg.length === n ? "primary" : ""} onClick={() => setCount(n)}>
            {n} players
          </button>
        ))}
      </div>
      {cfg.map((c, i) => (
        <div className="row" key={i}>
          <i className="token" style={{ background: COLORS[i] }} aria-hidden />
          <input
            aria-label={`${COLOR_NAMES[i]} player name`}
            value={c.name}
            maxLength={14}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <button onClick={() => update(i, { ai: !c.ai })} aria-label={`${COLOR_NAMES[i]} player type`}>
            {c.ai ? "🤖 Computer" : "🧑 Human"}
          </button>
        </div>
      ))}
      <div className="row">
        <button onClick={onBack}>Back</button>
        <button
          className="primary"
          onClick={() => {
            localStorage.setItem("sl-cfg", JSON.stringify(cfg));
            onStart(cfg);
          }}
        >
          Start game
        </button>
      </div>
    </section>
  );
}

function Game({ cfg, onExit, onAgain }: { cfg: Cfg[]; onExit: () => void; onAgain: () => void }) {
  const [players, setPlayers] = useState<Player[]>(() =>
    cfg.map((c, i) => ({ id: i, name: c.name.trim() || `Player ${i + 1}`, color: COLORS[i], ai: c.ai, pos: 1 }))
  );
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [winner, setWinner] = useState<Player | null>(null);
  const [rolls, setRolls] = useState(0);
  const [tick, setTick] = useState(0);
  const [log, setLog] = useState<string[]>(["Game started — good luck!"]);
  const lock = useRef(false);
  const sixes = useRef(0);
  const startedAt = useRef(Date.now());
  const endedAt = useRef(0);

  const say = (m: string) => setLog((l) => [m, ...l].slice(0, 30));
  const setPos = (id: number, pos: number) =>
    setPlayers((ps) => ps.map((p) => (p.id === id ? { ...p, pos } : p)));
  const current = players[turn];

  async function takeTurn() {
    if (lock.current || winner) return; // prevents double rolls / rolling after the end
    lock.current = true;
    setBusy(true);
    const p = players[turn];

    setRolling(true);
    const [v] = await Promise.all([getDice(), sleep(700)]);
    setRolling(false);
    setDice(v);
    setRolls((n) => n + 1);

    const streak = v === 6 ? sixes.current + 1 : 0;
    let again = false;

    if (streak > 3) {
      // 3 extra turns already used: this 6 is void and the turn ends
      sixes.current = 0;
      say(`${p.name} rolled a 6 for the 4th time in a row — turn lost`);
    } else {
      sixes.current = streak;
      say(`${p.name} rolled a ${v}`);
      const r = resolve(p.pos, v);
      if (r.overshoot) {
        say(`${p.name} needs an exact roll to reach 100 and stays on ${p.pos}`);
      } else {
        for (let s = p.pos + 1; s <= r.landed; s++) {
          setPos(p.id, s);
          await sleep(160);
        }
        if (r.jump) {
          await sleep(350);
          setPos(p.id, r.end);
          say(
            r.jump === "ladder"
              ? `${p.name} climbed a ladder from ${r.landed} to ${r.end}`
              : `${p.name} was bitten by a snake from ${r.landed} to ${r.end}`
          );
          await sleep(300);
        }
        if (r.end === 100) {
          endedAt.current = Date.now();
          setWinner({ ...p, pos: 100 });
          lock.current = false;
          setBusy(false);
          return;
        }
      }
      if (v === 6) {
        again = true;
        say(`${p.name} rolled a 6 and gets another turn`);
      }
    }

    if (!again) {
      sixes.current = 0;
      setTurn((t) => (t + 1) % players.length);
    }
    lock.current = false;
    setBusy(false);
    setTick((t) => t + 1);
  }

  // Computer players roll by themselves after a short pause.
  useEffect(() => {
    if (winner || lock.current || !current.ai) return;
    const id = setTimeout(takeTurn, 900);
    return () => clearTimeout(id);
  }, [turn, tick, winner]); // eslint-disable-line react-hooks/exhaustive-deps

  const seconds = Math.round(((endedAt.current || Date.now()) - startedAt.current) / 1000);
  const status = winner
    ? `${winner.name} wins!`
    : current.ai
    ? `${current.name} is playing…`
    : `${current.name}, it's your turn!`;

  return (
    <main className="game">
      <header className="top">
        <h1>Snake &amp; Ladder</h1>
        <button onClick={onExit}>Exit</button>
      </header>
      <div className="layout">
        <Board players={players} />
        <aside>
          <ul className="players">
            {players.map((p) => (
              <li key={p.id} className={!winner && p.id === current.id ? "active" : ""}>
                <i className="token" style={{ background: p.color }} aria-hidden />
                <span>
                  <b>{p.name}</b>
                  <small> {COLOR_NAMES[p.id]} · {p.ai ? "Computer" : "Human"}</small>
                </span>
                <span>Square {p.pos}</span>
              </li>
            ))}
          </ul>
          <div className="dice-box">
            <div className={`dice ${rolling ? "rolling" : ""}`} aria-hidden>{dice ? FACES[dice - 1] : "🎲"}</div>
            <button className="primary big" disabled={busy || current.ai || !!winner} onClick={takeTurn}>
              Roll dice
            </button>
            <p role="status" aria-live="polite">
              {status}
              {dice ? ` Last roll: ${dice}.` : ""}
            </p>
          </div>
          <ol className="log" aria-label="Game log">
            {log.map((l, i) => <li key={i}>{l}</li>)}
          </ol>
        </aside>
      </div>

      {winner && (
        <div className="overlay-screen" role="dialog" aria-modal="true" aria-label="Winner">
          <div className="card winner">
            <div className="trophy">🏆</div>
            <h2>{winner.name} wins!</h2>
            <i className="token big-token" style={{ background: winner.color }}>{winner.name[0]?.toUpperCase()}</i>
            <ul>
              {[...players].sort((a, b) => b.pos - a.pos).map((p, i) => (
                <li key={p.id}>{i + 1}. {p.name} — square {p.pos}</li>
              ))}
            </ul>
            <p>Duration: {seconds}s · Total rolls: {rolls}</p>
            <div className="row">
              <button className="primary" onClick={onAgain}>Play again</button>
              <button onClick={onExit}>Main menu</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [screen, setScreen] = useState<"menu" | "how" | "setup" | "game">("menu");
  const [cfg, setCfg] = useState<Cfg[]>([]);
  const [gameKey, setGameKey] = useState(0);

  if (screen === "game")
    return (
      <Game
        key={gameKey}
        cfg={cfg}
        onExit={() => setScreen("menu")}
        onAgain={() => setGameKey((k) => k + 1)}
      />
    );

  return (
    <main className="home">
      <h1 className="title">🐍 Snake &amp; Ladder 🪜</h1>
      {screen === "menu" && (
        <section className="card">
          <button className="primary big" onClick={() => setScreen("setup")}>Play now</button>
          <button className="big" onClick={() => setScreen("how")}>How to play</button>
        </section>
      )}
      {screen === "how" && (
        <section className="card">
          <h2>How to play</h2>
          <ul className="rules">
            <li>Everyone starts on square 1 and takes turns rolling the dice.</li>
            <li>Move forward by the number rolled.</li>
            <li>Land on the bottom of a ladder 🪜 to climb up.</li>
            <li>Land on a snake's head 🐍 to slide down to its tail.</li>
            <li>Roll a 6 for another turn (up to 3 extra turns in a row; a 4th six in a row is void).</li>
            <li>You must land exactly on square 100 to win.</li>
          </ul>
          <button className="primary" onClick={() => setScreen("menu")}>Back</button>
        </section>
      )}
      {screen === "setup" && (
        <Setup
          onBack={() => setScreen("menu")}
          onStart={(c) => {
            setCfg(c);
            setGameKey((k) => k + 1);
            setScreen("game");
          }}
        />
      )}
    </main>
  );
}