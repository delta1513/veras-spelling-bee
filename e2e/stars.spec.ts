import { expect, test, type Page } from "@playwright/test";
import {
  expectInViewport,
  expectNoScroll,
  installSoundLog,
  playRoundWithMistakes,
  soundLog,
  start,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await installSoundLog(page);
});

const startEasy = (page: Page) => start(page, "easy");
const playRound = playRoundWithMistakes;

async function starSounds(page: Page) {
  const log = await soundLog(page);
  return log.filter((name) => name === "star").length;
}

async function expectAllShown(page: Page) {
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId(`score-star-${i}`)).toHaveAttribute(
      "data-shown",
      "true",
    );
  }
}

test("a perfect round earns 3 stars, all shown, with 3 star sounds", async ({
  page,
}) => {
  await startEasy(page);
  await playRound(page, 0);
  await expect(page.getByTestId("score-stars")).toHaveAttribute(
    "data-stars",
    "3",
  );
  await expectAllShown(page);
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId(`score-star-${i}`)).toHaveAttribute(
      "data-earned",
      "true",
    );
  }
  await expect(page.getByTestId("score-percent")).toHaveText("100%");
  expect(await starSounds(page)).toBe(3);
});

test("a round at 80% or more earns 2 stars and 2 sounds", async ({ page }) => {
  await startEasy(page);
  await playRound(page, 1); // 113 / 120 = 94%
  await expect(page.getByTestId("score-stars")).toHaveAttribute(
    "data-stars",
    "2",
  );
  await expectAllShown(page);
  await expect(page.getByTestId("score-star-0")).toHaveAttribute(
    "data-earned",
    "true",
  );
  await expect(page.getByTestId("score-star-1")).toHaveAttribute(
    "data-earned",
    "true",
  );
  await expect(page.getByTestId("score-star-2")).toHaveAttribute(
    "data-earned",
    "false",
  );
  expect(await starSounds(page)).toBe(2);
});

test("a low-score round earns 1 star and exactly 1 sound", async ({ page }) => {
  await startEasy(page);
  await playRound(page, 4); // 92 / 120 = 77%
  await expect(page.getByTestId("score-stars")).toHaveAttribute(
    "data-stars",
    "1",
  );
  await expectAllShown(page);
  await expect(page.getByTestId("score-star-0")).toHaveAttribute(
    "data-earned",
    "true",
  );
  await expect(page.getByTestId("score-star-1")).toHaveAttribute(
    "data-earned",
    "false",
  );
  await expect(page.getByTestId("score-star-2")).toHaveAttribute(
    "data-earned",
    "false",
  );
  await expect(page.getByTestId("score-percent")).toHaveText("77%");
  expect(await starSounds(page)).toBe(1);
});

test("stars pop in one after another", async ({ page }) => {
  await startEasy(page);
  await playRound(page, 0);
  // Right after the panel appears the last star has not popped yet.
  await expect(page.getByTestId("score-star-2")).toHaveAttribute(
    "data-shown",
    "false",
  );
  await expectAllShown(page);
});

test("reduced motion shows every star at once with no sound", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startEasy(page);
  await playRound(page, 0);
  await expectAllShown(page);
  await expect(page.getByTestId("score-percent")).toHaveText("100%");
  expect(await starSounds(page)).toBe(0);
});

test("the trophy screen fits without scrolling", async ({ page }) => {
  await startEasy(page);
  await playRound(page, 0);
  await expectAllShown(page);
  await expect(page.getByTestId("btn-replay")).toBeVisible();
  await expectInViewport(page, [
    "btn-replay",
    "btn-home-overlay",
    "score-panel",
    "score-stars",
  ]);
  await expectNoScroll(page);
});
