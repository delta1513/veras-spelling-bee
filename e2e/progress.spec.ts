import { expect, test, type Page } from "@playwright/test";
import { roundLength } from "../lib/words";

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

test("the trail has one cell per word and the bee moves on after a word", async ({
  page,
}) => {
  await startEasy(page);

  const cells = page.locator('[data-testid^="progress-dot-"]');
  await expect(cells).toHaveCount(roundLength("easy"));
  await expect(page.getByTestId("progress-dot-0")).toHaveAttribute(
    "data-done",
    "false",
  );

  const bee = page.getByTestId("progress-bee");
  await expect(bee).toBeVisible();
  const before = (await bee.boundingBox())!;

  await solveWord(page);
  await page.getByTestId("btn-next").click();

  await expect(page.getByTestId("progress-dot-0")).toHaveAttribute(
    "data-done",
    "true",
  );
  await expect(page.getByTestId("progress-dot-1")).toHaveAttribute(
    "data-done",
    "false",
  );
  // The bee glides over for ~600ms, so wait for it to arrive.
  await expect
    .poll(async () => (await bee.boundingBox())!.x)
    .toBeGreaterThan(before.x + 5);
});

test.describe("tablet landscape", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("the board fits without scrolling with the trail showing", async ({
    page,
  }) => {
    await startEasy(page);
    await expect(page.getByTestId("progress-bee")).toBeInViewport();
    await expect(page.getByTestId("key-m")).toBeInViewport();

    const sizes = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      width: document.documentElement.scrollWidth,
    }));
    expect(sizes.height).toBeLessThanOrEqual(768);
    expect(sizes.width).toBeLessThanOrEqual(1024);
  });
});
