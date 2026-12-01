import { expect, test, type Page } from "@playwright/test";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog = [];
  });
});

async function start(page: Page, difficulty: "easy" | "hard" | "expert") {
  await page.goto("/?seed=1");
  await page.getByTestId(`difficulty-${difficulty}`).click();
  await expect(page.getByTestId("word-image")).toBeVisible();
}

async function wordOf(page: Page) {
  return (await page.getByTestId("word-image").getAttribute("alt")) ?? "";
}

async function blanks(page: Page): Promise<number[]> {
  const ids = await page
    .locator('[data-blank="true"][data-filled="false"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  return ids.map((id) => Number(id.replace("tile-", ""))).sort((a, b) => a - b);
}

async function sounds(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog,
  );
}

/** Tap every missing letter; returns the moment the last one landed. */
async function finishWord(page: Page) {
  const word = await wordOf(page);
  for (const index of await blanks(page)) {
    await page.getByTestId(`key-${word[index]}`).click();
  }
}

/** Spend every life on wrong letters; `keep` blanks stay unfilled. */
async function loseAllLives(page: Page) {
  const word = await wordOf(page);
  const absent = [...ALPHABET].filter((l) => !word.includes(l));
  const lives = Number(await page.getByTestId("lives").getAttribute("data-lives"));
  for (const letter of absent.slice(0, lives)) {
    await page.getByTestId(`key-${letter}`).click();
  }
}

test("the finished word is shown for 1.5s before the success overlay", async ({
  page,
}) => {
  await start(page, "easy");
  await finishWord(page);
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
  const word = await wordOf(page);
  const absent = [...ALPHABET].find((l) => !word.includes(l))!;
  await finishWord(page);

  // Pause: a wrong key costs nothing and greys nothing; the hint does nothing.
  await expect(page.getByTestId("overlay-success")).toBeHidden();
  await expect(page.getByTestId("btn-hint")).toBeDisabled();
  await page.getByTestId(`key-${absent}`).click({ force: true });
  await expect(page.getByTestId("lives")).toHaveAttribute("data-lives", "5");
  // The key neither greyed out nor flashed red.
  await expect(page.getByTestId("key-" + absent)).toHaveAttribute("data-disabled", "false");
  expect(await sounds(page)).not.toContain("wrong");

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
  const word = await wordOf(page);
  const missedBefore = (await blanks(page)).length;
  expect(missedBefore).toBeGreaterThan(2);
  await loseAllLives(page);

  // The red key and the breaking heart get a moment alone.
  await page.waitForTimeout(300);
  await expect(page.getByTestId("overlay-fail")).toBeHidden();
  await expect(page.getByTestId("overlay-fail")).toBeVisible({ timeout: 2000 });

  expect(await sounds(page)).toContain("womp");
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
  const word = await wordOf(page);
  const all = await blanks(page);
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

test.describe("iPad landscape 1024x768", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  async function noScroll(page: Page, testId: string) {
    const overlay = page.getByTestId(testId);
    const box = await overlay.boundingBox();
    expect(box).not.toBeNull();
    const fits = await page.evaluate(() => ({
      doc:
        document.documentElement.scrollHeight <=
        document.documentElement.clientHeight,
    }));
    expect(fits.doc).toBe(true);
    // Every control inside the overlay is fully on screen.
    const bad = await overlay.evaluate((el) => {
      const out: string[] = [];
      el.querySelectorAll("button, img, [data-testid^='fail-tile-']").forEach(
        (node) => {
          const r = node.getBoundingClientRect();
          if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
            out.push(node.getAttribute("data-testid") ?? node.tagName);
        },
      );
      return out;
    });
    expect(bad).toEqual([]);
  }

  test("the fail overlay fits without scrolling", async ({ page }) => {
    await start(page, "expert");
    await loseAllLives(page);
    await expect(page.getByTestId("overlay-fail")).toBeVisible({ timeout: 3000 });
    await expect(page.getByTestId("btn-restart")).toBeVisible();
    await page.waitForTimeout(1500); // let every reveal finish
    await noScroll(page, "overlay-fail");
  });

  test("the success overlay fits without scrolling", async ({ page }) => {
    await start(page, "easy");
    await finishWord(page);
    await expect(page.getByTestId("overlay-success")).toBeVisible({
      timeout: 3000,
    });
    await expect(page.getByTestId("btn-next")).toBeVisible();
    await page.waitForTimeout(1800);
    await noScroll(page, "overlay-success");
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("keeps the same 1.5s pause", async ({ page }) => {
    await start(page, "easy");
    await finishWord(page);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("overlay-success")).toBeHidden();
    await expect(page.getByTestId("overlay-success")).toBeVisible({
      timeout: 2000,
    });
    await expect(page.getByTestId("btn-next")).toBeVisible();
  });
});
