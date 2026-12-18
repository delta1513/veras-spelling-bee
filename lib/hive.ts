import { useSyncExternalStore } from "react";
import { DIFFICULTIES } from "./words";

/** Every word any difficulty can play, once each, in alphabetical order. */
export const ALL_GAME_WORDS: readonly string[] = [
  ...new Set(Object.values(DIFFICULTIES).flatMap((config) => config.words)),
].sort();

const STORAGE_KEY = "vsb-hive-v1";

export interface HiveData {
  /** How many times each word has been finished. */
  counts: Record<string, number>;
  /** Words already shown in the Hive, so the rest are "new". */
  seen: string[];
  /** Words spelled at least once with no wrong letter: a gold cell. */
  perfect: string[];
}

const EMPTY: HiveData = { counts: {}, seen: [], perfect: [] };

function parse(raw: string | null): HiveData {
  if (!raw) return EMPTY;
  try {
    const data = JSON.parse(raw) as Partial<HiveData> | null;
    const counts: Record<string, number> = {};
    if (data && typeof data.counts === "object" && data.counts) {
      for (const [word, n] of Object.entries(data.counts)) {
        if (typeof n === "number" && Number.isFinite(n) && n > 0) {
          counts[word] = Math.floor(n);
        }
      }
    }
    const seen =
      data && Array.isArray(data.seen)
        ? data.seen.filter((word): word is string => typeof word === "string")
        : [];
    const perfect =
      data && Array.isArray(data.perfect)
        ? data.perfect.filter((word): word is string => typeof word === "string")
        : [];
    return { counts, seen, perfect };
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function write(data: HiveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Private mode or full storage: the game still works, it just forgets.
  }
}

// useSyncExternalStore needs a stable snapshot until the data really changes.
let cachedRaw: string | null | undefined;
let cached: HiveData = EMPTY;
const listeners = new Set<() => void>();

/** The saved hive. Never throws; an empty hive when storage is unavailable. */
export function loadHive(): HiveData {
  if (typeof window === "undefined") return EMPTY;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

function notify() {
  listeners.forEach((listener) => listener());
}

/** Save one finished word. `perfect` means no wrong letter was typed. */
export function recordWord(word: string, perfect: boolean): void {
  if (typeof window === "undefined") return;
  const data = loadHive();
  write({
    counts: { ...data.counts, [word]: (data.counts[word] ?? 0) + 1 },
    seen: data.seen,
    perfect:
      perfect && !data.perfect.includes(word)
        ? [...data.perfect, word]
        : data.perfect,
  });
  notify();
}

/** Remember that every collected word has now been shown in the Hive. */
export function markSeen(): void {
  if (typeof window === "undefined") return;
  const data = loadHive();
  const collected = Object.keys(data.counts);
  if (collected.every((word) => data.seen.includes(word))) return;
  write({
    ...data,
    seen: [...new Set([...data.seen, ...collected])],
  });
  notify();
}

/** Collected words she has not yet seen in the Hive. */
export function newWords(data: HiveData): string[] {
  return ALL_GAME_WORDS.filter(
    (word) => (data.counts[word] ?? 0) > 0 && !data.seen.includes(word),
  );
}

/** How many of the game's words she has collected. */
export function collectedCount(data: HiveData): number {
  return ALL_GAME_WORDS.filter((word) => (data.counts[word] ?? 0) > 0).length;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The saved hive for components: empty on the server, real after mount. */
export function useHive(): HiveData {
  return useSyncExternalStore(subscribe, loadHive, () => EMPTY);
}
