export const LADDERS: Record<number, number> = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 };
export const SNAKES: Record<number, number> = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 };

export const COLORS = ["#e11d48", "#2563eb", "#16a34a", "#eab308"];
export const COLOR_NAMES = ["Red", "Blue", "Green", "Yellow"];

export interface Player {
  id: number;
  name: string;
  color: string;
  ai: boolean;
  pos: number;
}

/** Number shown at a grid position. row 0 = top. Bottom row is 1..10 left→right, then zigzag. */
export function numberAt(row: number, col: number): number {
  const fromBottom = 9 - row;
  return fromBottom % 2 === 0 ? fromBottom * 10 + col + 1 : fromBottom * 10 + 10 - col;
}

/** Centre of a square in a 100x100 viewBox. */
export function center(n: number): { x: number; y: number } {
  const r = Math.floor((n - 1) / 10);
  let c = (n - 1) % 10;
  if (r % 2 === 1) c = 9 - c;
  return { x: c * 10 + 5, y: (9 - r) * 10 + 5 };
}

export interface MoveResult {
  landed: number; // square reached by the dice
  end: number; // final square after snake/ladder
  overshoot: boolean;
  jump: "ladder" | "snake" | null;
}

export function resolve(pos: number, dice: number): MoveResult {
  const target = pos + dice;
  if (target > 100) return { landed: pos, end: pos, overshoot: true, jump: null };
  if (LADDERS[target]) return { landed: target, end: LADDERS[target], overshoot: false, jump: "ladder" };
  if (SNAKES[target]) return { landed: target, end: SNAKES[target], overshoot: false, jump: "snake" };
  return { landed: target, end: target, overshoot: false, jump: null };
}