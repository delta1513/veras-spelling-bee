import { expect, test } from "@playwright/test";
import {
  absentLetters,
  blankIndices,
  currentWord,
  expectNoScroll,
  fillBlanks,
  installSoundLog,
  soundLog,
  start as begin,
  wrongLetterFor,
} from "./helpers";
import type { Difficulty } from "../lib/types";

// These tests watch the real 1.5s pause, so none of them uses a fake clock.
test.beforeEach(async ({ page }) => {
  await installSoundLog(page);
});

const start = (page: Parameters<typeof begin>[0], difficulty: Difficulty) =>
  begin(page, difficulty, { clock: false });

/** Spend every life on wrong letters; the blanks stay unfilled. */
async function loseAllLives(page: Parameters<typeof begin>[0]) {
  const word = await currentWord(page);
  const lives = Number(await page.getByTestId("lives").getAttribute("data-lives"));
  for (const letter of absentLetters(word).slice(0, lives)) {
    await page.getByTestId(`key-${letter}`).click();
  }
}

test("the finished word is shown for 1.5s before the success overlay", async ({
  page,
}) => {
  await start(page, "easy");
  await fillBlanks(page);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("overlay-success")).toBeHidden();
  // The word is complete and stays on screen during the pause.
  await expect(page.getByTestId("cursor-arrow")).toHaveCount(0);
  await expect(page.getByTestId("overlay-success")).toBeVisible({
    timeout: 2000,
  });
});

test("keys, hint and speaker are locked during the pause", async ({ page }) => {
  await start(page, "easy");
  const word = await currentWord(page);
  const absent = wrongLetterFor(word);
  await fillBlanks(page);

  // Pause: a wrong key costs nothing and greys nothing; the hint does nothing.
  await expect(page.getByTestId("overlay-success")).toBeHidden();
  await expect(page.getByTestId("btn-hint")).toBeDisabled();
  await page.getByTestId(`key-${absent}`).click({ force: true });
  await expect(page.getByTestId("lives")).toHaveAttribute("data-lives", "5");
  // The key neither greyed out nor flashed red.
  await expect(page.getByTestId("key-" + absent)).toHaveAttribute("data-disabled", "false");
  expect(await soundLog(page)).not.toContain("wrong");

  await expect(page.getByTestId("overlay-success")).toBeVisible({
    timeout: 2500,
  });
  await expect(page.getByTestId("lives")).toHaveAttribute("data-lives", "5");
  await expect(page.getByTestId("btn-next")).toBeVisible();
});

test("the fail overlay waits, plays womp and shows the missed letters", async ({
  page,
}) => {
  await start(page, "expert");
  const word = await currentWord(page);
  const missedBefore = (await blankIndices(page)).length;
  expect(missedBefore).toBeGreaterThan(2);
  await loseAllLives(page);

  // The red key and the breaking heart get a moment alone.
  await page.waitForTimeout(300);
  await expect(page.getByTestId("overlay-fail")).toBeHidden();
  await expect(page.getByTestId("overlay-fail")).toBeVisible({ timeout: 2000 });

  expect(await soundLog(page)).toContain("womp");
  const tiles = page.locator('[data-testid^="fail-tile-"]');
  await expect(tiles).toHaveCount(word.length);
  await expect(
    page.locator('[data-testid="fail-word"] [data-missed="true"]'),
  ).toHaveCount(missedBefore);
  await expect(page.getByTestId("fail-tile-0")).toHaveAttribute(
    "data-missed",
    "false",
  );
  await expect(page.getByTestId("btn-restart")).toBeVisible();
  await expect(page.getByTestId("btn-home-overlay")).toBeVisible();
});

test("only the letters still unfilled are marked missed", async ({ page }) => {
  await start(page, "hard"); // 3 lives for the round, several blanks
  const word = await currentWord(page);
  const all = await blankIndices(page);
  // Fill the first blank, then lose.
  await page.getByTestId(`key-${word[all[0]]}`).click();
  await loseAllLives(page);
  await expect(page.getByTestId("overlay-fail")).toBeVisible({ timeout: 3000 });
  await expect(
    page.locator('[data-testid="fail-word"] [data-missed="true"]'),
  ).toHaveCount(all.length - 1);
  await expect(
    page.getByTestId(`fail-tile-${all[0]}`),
  ).toHaveAttribute("data-missed", "false");
});

/** The overlay's controls and pictures must all sit fully on screen. */
async function expectOverlayFits(page: Parameters<typeof begin>[0], testId: string) {
  await expectNoScroll(page);
  const controls = page
    .getByTestId(testId)
    .locator("button, img, [data-testid^='fail-tile-']");
  for (const control of await controls.all()) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
}

test("the fail overlay fits without scrolling", async ({ page }) => {
  await start(page, "expert");
  await loseAllLives(page);
  await expect(page.getByTestId("overlay-fail")).toBeVisible({ timeout: 3000 });
  await expect(page.getByTestId("btn-restart")).toBeVisible();
  await page.waitForTimeout(1500); // let every reveal finish
  await expectOverlayFits(page, "overlay-fail");
});

test("the success overlay fits without scrolling", async ({ page }) => {
  await start(page, "easy");
  await fillBlanks(page);
  await expect(page.getByTestId("overlay-success")).toBeVisible({
    timeout: 3000,
  });
  await expect(page.getByTestId("btn-next")).toBeVisible();
  await page.waitForTimeout(1800);
  await expectOverlayFits(page, "overlay-success");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("keeps the same 1.5s pause", async ({ page }) => {
    await start(page, "easy");
    await fillBlanks(page);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("overlay-success")).toBeHidden();
    await expect(page.getByTestId("overlay-success")).toBeVisible({
      timeout: 2000,
    });
    await expect(page.getByTestId("btn-next")).toBeVisible();
  });
});
