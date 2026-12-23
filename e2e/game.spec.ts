import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
  DIFFICULTIES,
  ROUND_SIZE,
  blankPositions,
  roundLength,
} from "../lib/words";
import type { Difficulty } from "../lib/types";
import {
  IPAD,
  PHONE,
  blankIndices,
  currentWord,
  cursorAt,
  expectInViewport,
  expectNoScroll,
  finishSpeaking,
  livesLeft,
  onlyOn,
  playRound,
  playRoundWithMistakes,
  solveWord,
  spoken,
  start,
  stubSpeech,
  wrongLetterFor,
} from "./helpers";

test("landing shows four difficulties and starts the game immediately", async ({
  page,
}) => {
  await page.goto("/?seed=1");
  for (const difficulty of ["easy", "medium", "hard", "expert"] as const) {
    await expect(page.getByTestId(`difficulty-${difficulty}`)).toBeVisible();
  }
  await expect(page.getByTestId("landing-logo")).toBeVisible();

  await page.getByTestId("difficulty-easy").click();
  await expect(page.getByTestId("word-image")).toBeVisible();
  await expect(page.getByTestId("keyboard")).toBeVisible();
  await expect(page.getByTestId("cursor-arrow")).toBeVisible();
});

test("blank counts follow the difficulty formula", async ({ page }) => {
  const expected: Record<Difficulty, (length: number) => number> = {
    easy: () => 1,
    medium: (length) => Math.ceil(0.25 * length),
    hard: (length) => Math.ceil(0.5 * length),
    expert: (length) => length - 1,
  };

  for (const difficulty of ["easy", "medium", "hard", "expert"] as const) {
    await start(page, difficulty);
    const word = await currentWord(page);
    const blanks = page.locator('[data-blank="true"][data-filled="false"]');
    await expect(blanks).toHaveCount(expected[difficulty](word.length));
  }
});

test("a correct letter fills its tile and moves the arrow along", async ({
  page,
}) => {
  await start(page, "hard");
  const word = await currentWord(page);
  const blanks = await blankIndices(page);
  const [first, second] = blanks;

  // The arrow starts on the leftmost blank.
  expect(await cursorAt(page)).toBe(first);

  await page.getByTestId(`key-${word[first]}`).click();

  await expect(page.getByTestId(`tile-${first}`)).toHaveAttribute(
    "data-filled",
    "true",
  );
  await expect(page.getByTestId(`tile-${first}`)).toHaveText(word[first]);
  // ...and moves on to the next one, left to right.
  expect(await cursorAt(page)).toBe(second);
  expect(second).toBeGreaterThan(first);
});

test("a wrong letter greys out the key and costs exactly one life", async ({
  page,
}) => {
  await start(page, "easy");
  const word = await currentWord(page);
  const wrong = wrongLetterFor(word);
  const key = page.getByTestId(`key-${wrong}`);

  expect(await livesLeft(page)).toBe("5");
  await key.click();

  await expect(key).toHaveAttribute("data-disabled", "true");
  await expect(key).toBeDisabled();
  expect(await livesLeft(page)).toBe("4");

  // Tapping it again must not cost another life.
  await key.click({ force: true });
  expect(await livesLeft(page)).toBe("4");

  // The word is untouched: no tile was filled by the wrong letter.
  const blanks = page.locator('[data-blank="true"][data-filled="false"]');
  await expect(blanks).toHaveCount(1);
});

test("completing a word shows the success overlay and advances progress", async ({
  page,
}) => {
  await start(page, "easy");
  await expect(page.getByTestId("progress")).toHaveAttribute(
    "data-progress",
    "0",
  );

  await solveWord(page);
  await expect(page.getByTestId("overlay-success")).toBeVisible();

  await page.getByTestId("btn-next").click();
  await expect(page.getByTestId("overlay-success")).toBeHidden();
  await expect(page.getByTestId("progress")).toHaveAttribute(
    "data-progress",
    "1",
  );
  await expect(page.getByTestId("progress-dot-0")).toHaveAttribute(
    "data-done",
    "true",
  );
});

test("playing every word correctly wins the round", async ({ page }) => {
  await start(page, "easy");
  const played = await playRound(page, "easy");

  await expect(page.getByTestId("overlay-round-complete")).toBeVisible();
  // A round is a sample of ROUND_SIZE words from the list, each played once.
  expect(played).toHaveLength(ROUND_SIZE);
  expect(new Set(played).size).toBe(ROUND_SIZE);
  for (const word of played) {
    expect(DIFFICULTIES.easy.words as readonly string[]).toContain(word);
  }
});

test("different seeds sample different words from the list", async ({
  page,
}) => {
  // Five whole rounds: reduced motion skips the overlay animations so the
  // next button is there at once (the end-of-word pause is skipped by the clock).
  await page.emulateMedia({ reducedMotion: "reduce" });
  const samples = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5]) {
    await start(page, "easy", { seed });
    const words = await playRound(page, "easy");
    samples.add([...words].sort().join(","));
  }
  // Easy has 28 words and plays 15, so the chosen set varies, not just the order.
  expect(samples.size).toBeGreaterThan(1);
});

test("a perfect round earns 3 stars and 100% and the table shows the counts", async ({
  page,
}) => {
  await start(page, "easy");
  await playRound(page, "easy");

  const panel = page.getByTestId("score-panel");
  await expect(panel).toBeVisible();
  // Each word is worth 5 lives + 3 hints = 8, and a perfect round earns all of it.
  await expect(panel).toHaveAttribute("data-max-score", String(ROUND_SIZE * 8));
  await expect(panel).toHaveAttribute("data-score", String(ROUND_SIZE * 8));
  await expect(panel).toHaveAttribute("data-percent", "100");
  await expect(page.getByTestId("score-row-hints")).toHaveAttribute(
    "data-value",
    "0",
  );
  await expect(page.getByTestId("score-row-wrong")).toHaveAttribute(
    "data-value",
    "0",
  );
  await expect(page.getByTestId("score-row-right")).toHaveAttribute(
    "data-value",
    String(ROUND_SIZE),
  );
  await expect(page.getByTestId("score-stars")).toHaveAttribute(
    "data-stars",
    "3",
  );
  await expect(page.getByTestId("score-percent")).toHaveText("100%");
});

test("spending every hint and all but one life on a word scores just 1 point for it", async ({
  page,
}) => {
  await start(page, "easy");
  await playRoundWithMistakes(page, 1);

  const panel = page.getByTestId("score-panel");
  // 14 perfect words (8 each) plus one scraped through (1).
  const max = ROUND_SIZE * 8;
  await expect(panel).toHaveAttribute("data-score", String(14 * 8 + 1));
  await expect(panel).toHaveAttribute(
    "data-percent",
    String(Math.round(((14 * 8 + 1) / max) * 100)),
  );
  await expect(page.getByTestId("score-row-hints")).toHaveAttribute(
    "data-value",
    "3",
  );
  await expect(page.getByTestId("score-row-wrong")).toHaveAttribute(
    "data-value",
    "4",
  );
  // 94% is short of perfect but at least 70%.
  await expect(page.getByTestId("score-stars")).toHaveAttribute(
    "data-stars",
    "2",
  );
});

test("a lost round shows no score", async ({ page }) => {
  await start(page, "expert");
  const word = await currentWord(page);
  await page.getByTestId(`key-${wrongLetterFor(word)}`).click();
  await expect(page.getByTestId("overlay-fail")).toBeVisible();
  await expect(page.getByTestId("score-panel")).toHaveCount(0);
});

test("the score sits below the trophy in portrait and to its right in landscape", async ({
  page,
}, testInfo) => {
  // Sets its own viewports, so one project is enough.
  onlyOn(testInfo, IPAD);
  await page.setViewportSize({ width: 412, height: 915 });
  await start(page, "easy");
  await playRound(page, "easy");
  const panel = page.getByTestId("score-panel");
  const trophy = page.getByTestId("won-difficulty");
  await expect(panel).toBeVisible();

  const portrait = {
    panel: await panel.boundingBox(),
    trophy: await trophy.boundingBox(),
  };
  expect(portrait.panel!.y).toBeGreaterThan(
    portrait.trophy!.y + portrait.trophy!.height,
  );

  await page.setViewportSize({ width: 900, height: 500 });
  const wide = {
    panel: await panel.boundingBox(),
    trophy: await trophy.boundingBox(),
  };
  expect(wide.panel!.x).toBeGreaterThan(wide.trophy!.x + wide.trophy!.width);
});

test("the same seed replays the same word order", async ({ page }) => {
  await start(page, "hard", { seed: 7 });
  const first = await playRound(page, "hard");

  await start(page, "hard", { seed: 7 });
  const second = await playRound(page, "hard");

  expect(second).toEqual(first);
});

test("word order is shuffled between rounds", async ({ page }) => {
  // Expert draws from all the words, so an unshuffled round would start with
  // the alphabetical list. The first few words are enough to tell, and reduced
  // motion skips the overlay animations so the next button is there at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const alphabetical = [...DIFFICULTIES.expert.words].slice(0, 3);
  const orders: string[][] = [];

  for (const seed of [11, 22, 33]) {
    await start(page, "expert", { seed });
    const words: string[] = [];
    for (let i = 0; i < alphabetical.length; i++) {
      words.push(await currentWord(page));
      await solveWord(page);
      await page.getByTestId("btn-next").click();
    }
    expect(words).not.toEqual(alphabetical);
    orders.push(words);
  }

  // Different seeds must not all land on the same order.
  expect(new Set(orders.map((order) => order.join(","))).size).toBeGreaterThan(
    1,
  );
});

test("running out of lives shows the fail screen, and restart gives them back", async ({
  page,
}) => {
  await start(page, "expert");
  expect(await livesLeft(page)).toBe("1");

  await page
    .getByTestId(`key-${wrongLetterFor(await currentWord(page))}`)
    .click();
  await expect(page.getByTestId("overlay-fail")).toBeVisible();

  await page.getByTestId("btn-restart").click();
  await expect(page.getByTestId("overlay-fail")).toBeHidden();
  expect(await livesLeft(page)).toBe("1");
  await expect(page.getByTestId("progress")).toHaveAttribute(
    "data-progress",
    "0",
  );
});

test("easy refills lives each word, hard keeps one pool for the round", async ({
  page,
}) => {
  await start(page, "easy");
  await page
    .getByTestId(`key-${wrongLetterFor(await currentWord(page))}`)
    .click();
  expect(await livesLeft(page)).toBe("4");

  await solveWord(page);
  await page.getByTestId("btn-next").click();
  expect(await livesLeft(page)).toBe("5");

  await start(page, "hard");
  await page
    .getByTestId(`key-${wrongLetterFor(await currentWord(page))}`)
    .click();
  expect(await livesLeft(page)).toBe("2");

  await solveWord(page);
  await page.getByTestId("btn-next").click();
  expect(await livesLeft(page)).toBe("2");
});

test("the home button returns to the landing screen mid-word", async ({
  page,
}) => {
  await start(page, "medium");
  await page.getByTestId("btn-home").click();
  await expect(page.getByTestId("difficulty-easy")).toBeVisible();
});

test("pictograms are served from this host, never from ARASAAC", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(`http://127.0.0.1:${process.env.PW_PORT ?? 3100}`))
      external.push(request.url());
  });

  await start(page, "expert");

  // Walk every word in the round, checking each pictogram it requests.
  for (let i = 0; i < roundLength("expert"); i++) {
    const image = page.getByTestId("word-image");
    const src = await image.getAttribute("src");
    expect(src).toBe(`/pictograms/${await currentWord(page)}.png`);

    const response = await page.request.get(src!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    // A broken image reports naturalWidth 0.
    await expect
      .poll(() =>
        image.evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0);

    await solveWord(page);
    await page.getByTestId("btn-next").click();
  }

  await expect(page.getByTestId("overlay-round-complete")).toBeVisible();
  expect(external).toEqual([]);
});

test("no browser alerts or confirms anywhere in the UI", () => {
  const roots = ["app", "components", "lib"];
  const offenders: string[] = [];

  for (const root of roots) {
    const dir = join(process.cwd(), root);
    for (const entry of readdirSync(dir, {
      recursive: true,
      encoding: "utf8",
    })) {
      if (!/\.tsx?$/.test(entry)) continue;
      const source = readFileSync(join(dir, entry), "utf8");
      if (/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(source)) {
        offenders.push(`${root}/${entry}`);
      }
    }
  }

  expect(offenders).toEqual([]);
});

test("every word in the set has a pictogram file", () => {
  const files = new Set(
    readdirSync(join(process.cwd(), "public", "pictograms")),
  );
  for (const difficulty of Object.values(DIFFICULTIES)) {
    for (const word of difficulty.words) {
      expect(files).toContain(`${word}.png`);
    }
  }
  expect(files).toContain("bee.png");
});

test("the keyboard scales up and the board still fits on screen", async ({
  page,
}, testInfo) => {
  // iPad landscape: the keys must be big enough to hit accurately one-handed.
  onlyOn(testInfo, IPAD);
  await start(page, "easy");

  const key = await page.getByTestId("key-q").boundingBox();
  expect(key!.height).toBeGreaterThanOrEqual(80);
  expect(key!.width).toBeGreaterThanOrEqual(80);

  // The whole board has to be reachable without scrolling, in either direction.
  await expectNoScroll(page);
  await expectInViewport(page, ["word-image", "word", "key-q", "key-m"]);
});

test("the longest word still fits on one line", async ({ page }) => {
  await start(page, "expert");
  // Walk to xylophone, the longest word in the set.
  while ((await currentWord(page)) !== "xylophone") {
    await solveWord(page);
    await page.getByTestId("btn-next").click();
  }

  const tiles = page.locator('[data-testid^="tile-"]');
  await expect(tiles).toHaveCount(9);

  const boxes = await tiles.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  );
  // All tiles share a top edge, so the row has not wrapped.
  expect(new Set(boxes).size).toBe(1);
});

test("a phone in landscape keeps the compact keyboard", async ({
  page,
}, testInfo) => {
  onlyOn(testInfo, PHONE);
  // Wide but very short: enlarging here would push the picture off screen.
  await page.setViewportSize({ width: 844, height: 390 });
  await start(page, "easy");

  const key = await page.getByTestId("key-q").boundingBox();
  expect(key!.height).toBeLessThan(80);

  const horizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(horizontal).toBe(false);
});

test("the same word gets different blanks each time it comes up", async ({
  page,
}) => {
  // The seed pins the word order, so word 1 is the same every reload — only
  // the blanks are free to change.
  const seen = new Set<string>();

  for (let attempt = 0; attempt < 12; attempt++) {
    await start(page, "hard");
    seen.add((await blankIndices(page)).join(","));
  }

  expect(seen.size).toBeGreaterThan(1);
});

test("blank selection follows the rules for every word", () => {
  const SAMPLES = 60;
  // Checks run as plain conditions and only failures are collected. Asserting
  // inside the loop would mean tens of thousands of expect() calls, which is
  // slow enough to dominate the whole suite.
  const badShape: string[] = [];
  const wrongFirstLetter: string[] = [];
  const notVarying: string[] = [];

  for (const difficulty of ["easy", "medium", "hard", "expert"] as const) {
    const {
      words,
      blanks: formula,
      keepFirstLetter,
    } = DIFFICULTIES[difficulty];

    for (const word of words) {
      const expectedCount = formula(word.length);
      const available = word.length - (keepFirstLetter ? 1 : 0);
      const results = new Set<string>();
      let sawFirstLetter = false;

      for (let i = 0; i < SAMPLES; i++) {
        const positions = blankPositions(word, difficulty);
        const ascending = positions.every(
          (p, j) => j === 0 || p > positions[j - 1],
        );
        const inRange = positions.every((p) => p >= 0 && p < word.length);

        if (positions.length !== expectedCount || !ascending || !inRange) {
          badShape.push(`${difficulty}/${word}: ${positions.join(",")}`);
        }
        if (positions.includes(0)) sawFirstLetter = true;
        results.add(positions.join(","));
      }

      // Expert anchors the word on its first letter; nothing else does.
      if (sawFirstLetter === keepFirstLetter) {
        wrongFirstLetter.push(`${difficulty}/${word}`);
      }
      // Unless every available position has to be blanked, the choice must vary.
      if (expectedCount < available !== results.size > 1) {
        notVarying.push(`${difficulty}/${word}: ${results.size} distinct`);
      }
    }
  }

  expect(badShape).toEqual([]);
  expect(wrongFirstLetter).toEqual([]);
  expect(notVarying).toEqual([]);
});

test("the lightbulb greys out half the live keys, three times, then stops", async ({
  page,
}) => {
  await start(page, "easy");
  const word = await currentWord(page);
  const hint = page.getByTestId("btn-hint");
  const live = () =>
    page.locator('[data-testid^="key-"][data-disabled="false"]');

  await expect(live()).toHaveCount(26);
  for (const expected of [13, 6, 3]) {
    await hint.click();
    await expect(live()).toHaveCount(expected);
    // The answer is never greyed out, and a hint costs no life.
    await expect(
      page.getByTestId(`key-${word[(await blankIndices(page))[0]]}`),
    ).toBeEnabled();
    expect(await livesLeft(page)).toBe("5");
  }

  await expect(hint).toBeDisabled();
  await solveWord(page);
  await expect(page.getByTestId("overlay-success")).toBeVisible();

  // A new word brings the keys and the hints back.
  await page.getByTestId("btn-next").click();
  await expect(live()).toHaveCount(26);
  await expect(hint).toBeEnabled();
});

test("the speaker says the needed letter in Karen's voice, slowly, and shows it is talking", async ({
  page,
}) => {
  await stubSpeech(page);
  await start(page, "easy");
  const word = await currentWord(page);
  const blank = (await blankIndices(page))[0];
  const speaker = page.getByTestId("btn-speak");

  await expect(speaker).toBeEnabled();
  await expect(speaker).toHaveAttribute("data-speaking", "false");
  await speaker.click();

  expect(await spoken(page)).toEqual([
    { text: word[blank].toLowerCase(), voice: "Karen", rate: 0.5, pitch: 1 },
  ]);
  await expect(speaker).toHaveAttribute("data-speaking", "true");
  await expect(page.getByTestId(`tile-${blank}`)).toHaveAttribute(
    "data-speaking",
    "true",
  );

  await finishSpeaking(page);
  await expect(speaker).toHaveAttribute("data-speaking", "false");
  await expect(page.getByTestId(`tile-${blank}`)).toHaveAttribute(
    "data-speaking",
    "false",
  );

  // Speaking is free: no life lost, and the word can still be finished.
  expect(await livesLeft(page)).toBe("5");
  await solveWord(page);
  await expect(page.getByTestId("overlay-success")).toBeVisible();
  await expect(speaker).toBeDisabled();
});
