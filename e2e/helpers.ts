import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { ROUND_SIZE, roundLength } from "../lib/words";
import type { Difficulty } from "../lib/types";

export const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

/** Project names from playwright.config.ts. */
export const IPAD = "ipad-landscape";
export const PHONE = "phone";

/** Skip the current test everywhere except the named project. */
export function onlyOn(testInfo: TestInfo, project: string) {
  test.skip(
    testInfo.project.name !== project,
    `only meaningful on the ${project} project`,
  );
}

/* ---------------------------------------------------------------- starting */

/**
 * Word order is random in normal play, so the tests pin it with `?seed=`.
 * Everything else still reads the word off the page rather than assuming which
 * one came up.
 *
 * By default a fake clock is installed, so `solveWord` can skip the 1.5s
 * end-of-word pause. Pass `clock: false` for tests that watch that pause.
 */
export async function start(
  page: Page,
  difficulty: Difficulty,
  { seed = 1, clock = true }: { seed?: number; clock?: boolean } = {},
) {
  if (clock) await page.clock.install();
  await page.goto(`/?seed=${seed}`);
  await page.getByTestId(`difficulty-${difficulty}`).click();
  await expect(page.getByTestId("word-image")).toBeVisible();
}

/* ------------------------------------------------------------ reading state */

/** The word on screen, read from the pictogram's alt text. */
export async function currentWord(page: Page): Promise<string> {
  return (await page.getByTestId("word-image").getAttribute("alt")) ?? "";
}

/** Where the arrow is pointing, or -1 once the word is complete. */
export async function cursorAt(page: Page): Promise<number> {
  const arrow = page.getByTestId("cursor-arrow");
  if ((await arrow.count()) === 0) return -1;
  return Number(await arrow.getAttribute("data-cursor-index"));
}

/** The indices currently showing as empty blanks, left to right. */
export async function blankIndices(page: Page): Promise<number[]> {
  const ids = await page
    .locator('[data-blank="true"][data-filled="false"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-testid")!),
    );
  return ids.map((id) => Number(id.replace("tile-", ""))).sort((a, b) => a - b);
}

export function livesLeft(page: Page) {
  return page.getByTestId("lives").getAttribute("data-lives");
}

/** Letters that are not in the word, so tapping one is always wrong. */
export function absentLetters(word: string): string[] {
  return [...ALPHABET].filter((letter) => !word.includes(letter));
}

/** A letter that is guaranteed to be wrong for this word. */
export function wrongLetterFor(word: string): string {
  const [letter] = absentLetters(word);
  if (!letter) throw new Error(`no wrong letter available for "${word}"`);
  return letter;
}

/* ------------------------------------------------------------------ playing */

/**
 * Tap the correct letters for the word on screen, with no waiting afterwards.
 * Blanks are chosen randomly by the app, so this reads them off the page. They
 * are fixed once the word is on screen, so reading them once is enough.
 */
export async function fillBlanks(page: Page) {
  const word = await currentWord(page);
  for (const index of await blankIndices(page)) {
    await page.getByTestId(`key-${word[index]}`).click();
  }
}

/** Solve the word on screen, then skip the end-of-word pause (CELEBRATE_MS). */
export async function solveWord(page: Page) {
  await fillBlanks(page);
  await page.clock.fastForward(1600);
}

/** Play a whole round, collecting the words in the order they appeared. */
export async function playRound(
  page: Page,
  difficulty: Difficulty,
): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < roundLength(difficulty); i++) {
    seen.push(await currentWord(page));
    await solveWord(page);
    await page.getByTestId("btn-next").click();
  }
  return seen;
}

/**
 * Play an Easy round. The first `messy` words each burn `wrong` wrong letters
 * and `hints` hints (7 points lost with the defaults); the rest are perfect.
 */
export async function playRoundWithMistakes(
  page: Page,
  messy: number,
  { wrong = 4, hints = 3 }: { wrong?: number; hints?: number } = {},
) {
  for (let i = 0; i < ROUND_SIZE; i++) {
    if (i < messy) {
      const word = await currentWord(page);
      // Wrong letters first: a hint could otherwise grey out the key being tapped.
      for (const letter of absentLetters(word).slice(0, wrong)) {
        await page.getByTestId(`key-${letter}`).click();
      }
      for (let h = 0; h < hints; h++) {
        await page.getByTestId("btn-hint").click();
      }
    }
    await solveWord(page);
    await page.getByTestId("btn-next").click();
  }
}

/* ------------------------------------------------------------------- sounds */

/** Record every sound the game plays (`correct`, `wrong`, `sparkle`, `womp`, `star`). */
export async function installSoundLog(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog = [];
  });
}

export function soundLog(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog,
  );
}

/* ------------------------------------------------------------------- speech */

export type Spoken = {
  text: string;
  voice?: string;
  rate: number;
  pitch: number;
};

/**
 * A stand-in speech engine. Headless browsers have no real voices, so this
 * records what it was asked to say and finishes only when the test says so.
 */
export async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      spoken: Spoken[];
      cancelled: number;
      finishSpeaking: () => void;
    };
    w.spoken = [];
    w.cancelled = 0;
    let current: SpeechSynthesisUtterance | null = null;
    const voices = [
      { name: "Samantha", lang: "en-US" },
      { name: "Karen", lang: "en-AU" },
    ];
    // The real utterance only accepts real voices, so stand that in too.
    class FakeUtterance {
      text: string;
      voice: { name: string } | null = null;
      lang = "";
      rate = 1;
      pitch = 1;
      onend: ((event: Event) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: FakeUtterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        cancel: () => {
          if (current) w.cancelled++;
          current = null;
        },
        speak: (utterance: SpeechSynthesisUtterance) => {
          current = utterance;
          w.spoken.push({
            text: utterance.text,
            voice: utterance.voice?.name,
            rate: utterance.rate,
            pitch: utterance.pitch,
          });
        },
      },
    });
    w.finishSpeaking = () => {
      current?.onend?.(new Event("end") as SpeechSynthesisEvent);
      current = null;
    };
  });
}

export function spoken(page: Page): Promise<Spoken[]> {
  return page.evaluate(
    () => (window as unknown as { spoken: Spoken[] }).spoken,
  );
}

/** Just the words said, in order. */
export async function spokenText(page: Page): Promise<string[]> {
  return (await spoken(page)).map((entry) => entry.text);
}

export function cancelledCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { cancelled: number }).cancelled,
  );
}

/** End the utterance that is currently being spoken. */
export function finishSpeaking(page: Page) {
  return page.evaluate(() =>
    (window as unknown as { finishSpeaking: () => void }).finishSpeaking(),
  );
}

/* ------------------------------------------------------------------- layout */

/**
 * Nothing may be pushed off screen: the page must not scroll in either
 * direction, and no element inside it may be a scroll box that overflows.
 */
export async function expectNoScroll(page: Page) {
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    const inner: string[] = [];
    for (const node of document.body.querySelectorAll("*")) {
      const style = getComputedStyle(node);
      if (
        (node.scrollHeight > node.clientHeight + 1 &&
          style.overflowY !== "visible") ||
        (node.scrollWidth > node.clientWidth + 1 &&
          style.overflowX !== "visible")
      ) {
        inner.push(
          node.getAttribute("data-testid") ?? `${node.tagName}.${node.className}`,
        );
      }
    }
    return {
      vertical: root.scrollHeight > window.innerHeight,
      horizontal: root.scrollWidth > window.innerWidth,
      inner,
    };
  });
  expect(result).toEqual({ vertical: false, horizontal: false, inner: [] });
}

/** Every named control must be fully inside the viewport. */
export async function expectInViewport(
  page: Page,
  targets: readonly (string | Locator)[],
) {
  for (const target of targets) {
    const locator = typeof target === "string" ? page.getByTestId(target) : target;
    await expect(locator).toBeInViewport({ ratio: 1 });
  }
}

/** The ids of every key on the keyboard, a to z. */
export const KEY_IDS = [...ALPHABET].map((letter) => `key-${letter}`);

/* --------------------------------------------------------------------- hive */

export const HIVE_KEY = "vsb-hive-v1";

/**
 * Put raw text into the saved hive before the page loads. Pass the string
 * as-is, so a test can store invalid JSON. Runs on every load of the page.
 */
export async function seedHiveRaw(page: Page, raw: string) {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [HIVE_KEY, raw] as const,
  );
}

/** Put a saved hive in place before the page loads. */
export function seedHive(
  page: Page,
  data: { counts: Record<string, number>; seen?: string[]; perfect?: string[] },
) {
  return seedHiveRaw(page, JSON.stringify({ seen: [], perfect: [], ...data }));
}
