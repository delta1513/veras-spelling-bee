import { expect, test, type Page } from "@playwright/test";
import { ROUND_SIZE } from "../lib/words";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog = [];
  });
});

async function startEasy(page: Page) {
  // Each finished word pauses 1.5s; a fake clock lets solveWord skip that wait.
  await page.clock.install();
  await page.goto("/?seed=1");
  await page.getByTestId("difficulty-easy").click();
  await expect(page.getByTestId("word-image")).toBeVisible();
}

async function solveWord(page: Page) {
  const word = (await page.getByTestId("word-image").getAttribute("alt")) ?? "";
  const ids = await page
    .locator('[data-blank="true"][data-filled="false"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  const indices = ids
    .map((id) => Number(id.replace("tile-", "")))
    .sort((a, b) => a - b);
  for (const index of indices) {
    await page.getByTestId(`key-${word[index]}`).click();
  }
  // Skip the end-of-word pause (CELEBRATE_MS) instead of waiting it out.
  await page.clock.fastForward(1600);
}

/** Play a round; the first `messy` words each burn 4 wrong letters and 3 hints (7 points lost). */
async function playRound(page: Page, messy: number) {
  for (let i = 0; i < ROUND_SIZE; i++) {
    if (i < messy) {
      const word =
        (await page.getByTestId("word-image").getAttribute("alt")) ?? "";
      const absent = [...ALPHABET].filter((l) => !word.includes(l));
      for (const l of absent.slice(0, 4)) {
        await page.getByTestId(`key-${l}`).click();
      }
      for (let h = 0; h < 3; h++) await page.getByTestId("btn-hint").click();
    }
    await solveWord(page);
    await page.getByTestId("btn-next").click();
  }
}

async function starSounds(page: Page) {
  const log = await page.evaluate(
    () => (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog,
  );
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

test.describe("iPad landscape 1024x768", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("the trophy screen fits without scrolling", async ({ page }) => {
    await startEasy(page);
    await playRound(page, 0);
    await expectAllShown(page);
    await expect(page.getByTestId("btn-replay")).toBeVisible();
    for (const id of [
      "btn-replay",
      "btn-home-overlay",
      "score-panel",
      "score-stars",
    ]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(768);
    }
    const scrolls = await page.evaluate(() => {
      const el = document.querySelector(
        '[data-testid="overlay-round-complete"]',
      )!;
      const inner = [el, ...el.querySelectorAll("*")].some(
        (n) =>
          n.scrollHeight > n.clientHeight + 1 &&
          getComputedStyle(n).overflowY !== "visible",
      );
      return inner || document.documentElement.scrollHeight > innerHeight;
    });
    expect(scrolls).toBe(false);
  });
});
