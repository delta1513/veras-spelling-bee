import { useSyncExternalStore } from "react";
import type { Difficulty } from "./types";

const STORAGE_KEY = "vsb-games-v1";
/** Unreadable history is moved here rather than overwritten. */
const DAMAGED_KEY = "vsb-games-v1-damaged";

/**
 * "unfinished" is a game she left part way, including by closing the browser.
 * Each game is saved as unfinished from the first tap, then updated.
 */
export type GameOutcome = "won" | "lost" | "unfinished";

/** One game, as saved. Times are milliseconds since 1970. */
export interface GameRecord {
  id: string;
  difficulty: Difficulty;
  startedAt: number;
  /** The last time the game was saved; for a finished game, when it ended. */
  endedAt: number;
  outcome: GameOutcome;
  score: number;
  /** The best score this round allowed, so rounds of any size compare fairly. */
  maxScore: number;
  hints: number;
  wrong: number;
  wordsDone: number;
  wordsTotal: number;
}

const EMPTY: readonly GameRecord[] = [];

const NUMBER_FIELDS = [
  "startedAt",
  "endedAt",
  "score",
  "maxScore",
  "hints",
  "wrong",
  "wordsDone",
  "wordsTotal",
] as const;

function isRecord(value: unknown): value is GameRecord {
  if (typeof value !== "object" || value === null) return false;
  const game = value as Record<string, unknown>;
  return (
    typeof game.id === "string" &&
    ["easy", "medium", "hard", "expert"].includes(game.difficulty as string) &&
    ["won", "lost", "unfinished"].includes(game.outcome as string) &&
    NUMBER_FIELDS.every((field) => Number.isFinite(game[field]))
  );
}

function parse(raw: string | null): readonly GameRecord[] {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) return data.filter(isRecord);
  } catch {
    // Not JSON: fall through and set it aside.
  }
  try {
    window.localStorage.setItem(DAMAGED_KEY, raw);
  } catch {
    // Nowhere to put it.
  }
  return EMPTY;
}

// useSyncExternalStore needs a stable snapshot until the data really changes.
let cachedRaw: string | null = null;
let cached: readonly GameRecord[] = EMPTY;

/** Every saved game, oldest first. Never throws; empty without storage. */
export function loadGames(): readonly GameRecord[] {
  if (typeof window === "undefined") return EMPTY;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage is blocked.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

/** Save a game, replacing any earlier save of the same game. */
export function saveGame(game: GameRecord): void {
  if (typeof window === "undefined") return;
  const games = [...loadGames()];
  // The game being played is nearly always the last one.
  const index = games.findLastIndex(({ id }) => id === game.id);
  if (index === -1) games.push(game);
  else games[index] = game;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
  } catch {
    // Private mode or full storage: the game still works, it just forgets.
  }
  listeners.forEach((listener) => listener());
}

/** How close a game came to a perfect score, from 0 to 1. */
function ratioOf({ score, maxScore }: Pick<GameRecord, "score" | "maxScore">) {
  return maxScore > 0 ? score / maxScore : 0;
}

/** The best game she has won at a difficulty, or null if she has won none. */
export function bestGame(
  games: readonly GameRecord[],
  difficulty: Difficulty,
): GameRecord | null {
  let best: GameRecord | null = null;
  for (const game of games) {
    if (game.difficulty !== difficulty || game.outcome !== "won") continue;
    if (!best || ratioOf(game) > ratioOf(best)) best = game;
  }
  return best;
}

/**
 * Whether a won game beats every other win at its difficulty. A first win has
 * nothing to beat, and equalling the best is not beating it.
 */
export function isNewBest(
  games: readonly GameRecord[],
  won: Pick<GameRecord, "id" | "difficulty" | "score" | "maxScore">,
): boolean {
  const best = bestGame(
    games.filter(({ id }) => id !== won.id),
    won.difficulty,
  );
  return best !== null && ratioOf(won) > ratioOf(best);
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The saved games for components: empty on the server, real after mount. */
export function useGames(): readonly GameRecord[] {
  return useSyncExternalStore(subscribe, loadGames, () => EMPTY);
}
