import { expect, test, type Page } from "@playwright/test";
import type { GameRecord } from "../lib/history";
import {
  currentWord,
  expectInViewport,
  expectNoScroll,
  playRoundWithMistakes,
  solveWord,
  start,
  wrongLetterFor,
} from "./helpers";

const KEY = "vsb-games-v1";

const savedGames = (page: Page): Promise<GameRecord[]> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), KEY);

/** An earlier Easy win worth `score` out of 120, unless overridden. */
const past = (score: number, extra: Partial<GameRecord> = {}): GameRecord => ({
  id: `past-${score}`,
  difficulty: "easy",
  startedAt: 1000,
  endedAt: 2000,
  outcome: "won",
  score,
  maxScore: 120,
  hints: 0,
  wrong: 0,
  wordsDone: 15,
  wordsTotal: 15,
  ...extra,
});

const seedRaw = (page: Page, raw: string) =>
  page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    KEY,
    raw,
  ] as const);
const seed = (page: Page, games: GameRecord[]) =>
  seedRaw(page, JSON.stringify(games));

/** Finish an Easy round with `messy` bad words and wait for the last star. */
async function finishRound(page: Page, messy: number) {
  await playRoundWithMistakes(page, messy);
  await expect(page.getByTestId("score-star-2")).toHaveAttribute(
    "data-shown",
    "true",
  );
}

test("a won game is saved once with its full result, after older games", async ({
  page,
}) => {
  await seed(page, [past(50)]);
  await start(page, "easy");
  await finishRound(page, 1);
  const games = await savedGames(page);
  expect(games).toHaveLength(2);
  expect(games[0]).toEqual(past(50));
  expect(games[1]).toMatchObject({
    difficulty: "easy",
    outcome: "won",
    score: 113,
    maxScore: 120,
    hints: 3,
    wrong: 4,
    wordsDone: 15,
    wordsTotal: 15,
  });
  expect(games[1].endedAt).toBeGreaterThan(games[1].startedAt);
});

test("a lost game is saved, and restarting makes a separate record", async ({
  page,
}) => {
  await start(page, "expert");
  const lose = async () =>
    page.getByTestId(`key-${wrongLetterFor(await currentWord(page))}`).click();
  await lose();
  await page.clock.fastForward(1000);
  expect(await savedGames(page)).toMatchObject([
    { difficulty: "expert", outcome: "lost", wrong: 1, wordsDone: 0 },
  ]);
  await page.getByTestId("btn-restart").click();
  expect(await savedGames(page)).toHaveLength(1);
  await lose();
  const games = await savedGames(page);
  expect(games.map((game) => game.outcome)).toEqual(["lost", "lost"]);
  expect(games[0].id).not.toBe(games[1].id);
});

test("a game left part way is kept, and an untouched one is not", async ({
  page,
}) => {
  await start(page, "easy");
  await page.getByTestId("btn-home").click();
  expect(await savedGames(page)).toEqual([]);

  await page.getByTestId("difficulty-easy").click();
  await solveWord(page);
  // Closing or reloading the page, with no home button.
  await page.reload();
  expect(await savedGames(page)).toMatchObject([
    { outcome: "unfinished", wordsDone: 1, score: 8 },
  ]);
});

test("beating the high score brings confetti that does not block a touch", async ({
  page,
}) => {
  await seed(page, [past(100)]);
  await start(page, "easy");
  await playRoundWithMistakes(page, 1);
  await expect(page.getByTestId("confetti")).toHaveCount(0);
  await expect(page.getByTestId("confetti")).toBeAttached();
  await expect(page.getByTestId("score-star-2")).toHaveAttribute(
    "data-shown",
    "true",
  );
  await expectNoScroll(page);
  await page.getByTestId("btn-replay").click();
  await expect(page.getByTestId("word-image")).toBeVisible();
  await expect(page.getByTestId("confetti")).toHaveCount(0);
});

for (const [name, games] of [
  ["a first win", []],
  ["equalling the high score", [past(113)]],
  ["a score under the high score", [past(120), past(50)]],
  [
    "a first win after only losses and other difficulties",
    [past(10, { outcome: "lost" }), past(10, { difficulty: "hard" })],
  ],
] as [string, GameRecord[]][]) {
  test(`${name} brings no confetti`, async ({ page }) => {
    await seed(page, games);
    await start(page, "easy");
    await finishRound(page, 1);
    await expect(page.getByTestId("score-panel")).toHaveAttribute(
      "data-new-best",
      "false",
    );
    await expect(page.getByTestId("confetti")).toHaveCount(0);
  });
}

test("reduced motion shows no confetti", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed(page, [past(50)]);
  await start(page, "easy");
  await finishRound(page, 0);
  await expect(page.getByTestId("score-panel")).toHaveAttribute(
    "data-new-best",
    "true",
  );
  await expect(page.getByTestId("confetti")).toHaveCount(0);
});

test("damaged history is set aside and the game still saves", async ({
  page,
}) => {
  await seedRaw(page, "{not json");
  await start(page, "easy");
  await solveWord(page);
  expect(await savedGames(page)).toHaveLength(1);
  expect(
    await page.evaluate(() => localStorage.getItem("vsb-games-v1-damaged")),
  ).toBe("{not json");
});

test("the start screen shows the stars and percentage of each high score", async ({
  page,
}) => {
  await seed(page, [
    past(120),
    past(90),
    past(52, { difficulty: "medium", maxScore: 70 }),
    past(20, { difficulty: "hard", maxScore: 54 }),
    past(40, { difficulty: "expert", maxScore: 60, outcome: "lost" }),
  ]);
  await page.goto("/");
  for (const [difficulty, stars, percent] of [
    ["easy", "3", "100%"],
    ["medium", "2", "74%"],
    ["hard", "1", "37%"],
  ]) {
    const best = page
      .getByTestId(`difficulty-${difficulty}`)
      .getByTestId(`best-${difficulty}`);
    await expect(best).toHaveAttribute("data-stars", stars);
    await expect(best).toHaveText(percent);
  }
  // Only a loss, so still empty.
  await expect(page.getByTestId("best-expert")).toHaveAttribute("data-stars", "0");
  await expect(page.getByTestId("best-expert")).toHaveText("0%");
  await expectInViewport(page, ["best-easy", "best-medium", "best-hard"]);
  await expectNoScroll(page);
});

test("a first win fills the empty stars without moving the bees", async ({
  page,
}) => {
  const beePositions = () =>
    page
      .locator('[data-testid^="difficulty-"] img')
      .evaluateAll((bees) =>
        bees.map((bee) => Math.round(bee.getBoundingClientRect().x)),
      );
  await page.goto("/");
  for (const difficulty of ["easy", "medium", "hard", "expert"]) {
    const best = page.getByTestId(`best-${difficulty}`);
    await expect(best).toHaveAttribute("data-stars", "0");
    await expect(best).toHaveText("0%");
  }
  const before = await beePositions();
  expect(before).toHaveLength(10);

  await start(page, "easy");
  await finishRound(page, 1);
  await page.getByTestId("btn-home-overlay").click();
  await expect(page.getByTestId("best-easy")).toHaveText("94%");
  expect(await beePositions()).toEqual(before);
});
