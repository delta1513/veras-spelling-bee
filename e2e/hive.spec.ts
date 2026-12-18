import { expect, test, type Page } from "@playwright/test";
import { ALL_GAME_WORDS } from "../lib/hive";
import {
  cancelledCount,
  currentWord,
  expectInViewport,
  expectNoScroll,
  seedHive,
  seedHiveRaw,
  spokenText,
  stubSpeech,
  fillBlanks,
  start,
  wrongLetterFor,
} from "./helpers";

const cell = (page: Page, word: string) => page.getByTestId(`hive-cell-${word}`);
const openHive = (page: Page) => page.getByTestId("btn-hive").click();
const goHome = (page: Page) => page.getByTestId("btn-hive-home").click();

/** Finish one word of an Easy round, return it, and go back to the start screen. */
async function collectOneWord(
  page: Page,
  { mistake = false } = {},
): Promise<string> {
  await start(page, "easy");
  const word = await currentWord(page);
  if (mistake) await page.getByTestId(`key-${wrongLetterFor(word)}`).click();
  // The word is saved as soon as it is finished; home is still reachable
  // before the end-of-word overlay arrives.
  await fillBlanks(page);
  await page.getByTestId("btn-home").click();
  await expect(page.getByTestId("btn-hive")).toBeVisible();
  return word;
}

test.describe("honey jar and hive", () => {
  test("a fresh visit has an old jar and an empty hive", async ({ page }) => {
    await page.goto("/");
    const jar = page.getByTestId("btn-hive");
    await expect(jar).toHaveAttribute("data-new", "false");
    await expect(page.getByTestId("hive-new-badge")).toHaveCount(0);

    await openHive(page);
    const cells = page.locator('[data-testid^="hive-cell-"]');
    await expect(cells).toHaveCount(ALL_GAME_WORDS.length);
    expect(new Set(ALL_GAME_WORDS).size).toBe(ALL_GAME_WORDS.length);
    for (const state of await cells.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute("data-state")),
    )) {
      expect(state).toBe("empty");
    }
    await expect(page.locator('[data-new="true"]')).toHaveCount(0);
  });

  test("a finished word shows as new, then is seen", async ({ page }) => {
    const word = await collectOneWord(page);
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "true");
    await expect(page.getByTestId("hive-new-badge")).toBeVisible();

    await openHive(page);
    await expect(cell(page, word)).toHaveAttribute("data-state", "perfected");
    await expect(cell(page, word)).toHaveAttribute("data-new", "true");
    // Let the pop-in finish so the word counts as seen.
    await page.clock.fastForward(2000);
    await goHome(page);
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "false");
    await expect(page.getByTestId("hive-new-badge")).toHaveCount(0);
  });

  test("a word with a wrong letter is collected but not gold", async ({ page }) => {
    const word = await collectOneWord(page, { mistake: true });
    await openHive(page);
    await expect(cell(page, word)).toHaveAttribute("data-state", "collected");
  });

  test("the collected word survives a reload", async ({ page }) => {
    const word = await collectOneWord(page);
    await openHive(page);
    await page.clock.fastForward(2000);
    await goHome(page);

    await page.reload();
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "false");
    await openHive(page);
    await expect(cell(page, word)).toHaveAttribute("data-state", "perfected");
    await expect(cell(page, word)).not.toHaveAttribute("data-new", "true");
  });

  test("a word spelled with no mistakes is perfected", async ({ page }) => {
    const [perfected, once, none] = ALL_GAME_WORDS;
    await seedHive(page, {
      counts: { [perfected]: 1, [once]: 5 },
      seen: [perfected, once],
      perfect: [perfected],
    });
    await page.goto("/");
    await openHive(page);
    await expect(cell(page, perfected)).toHaveAttribute("data-state", "perfected");
    await expect(cell(page, once)).toHaveAttribute("data-state", "collected");
    await expect(cell(page, none)).toHaveAttribute("data-state", "empty");
  });

  test("corrupt storage breaks neither screen", async ({ page }) => {
    await seedHiveRaw(page, "{not json");
    await page.goto("/");
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "false");
    await expect(page.getByTestId("difficulty-easy")).toBeVisible();
    await openHive(page);
    await expect(page.locator('[data-testid^="hive-cell-"]')).toHaveCount(
      ALL_GAME_WORDS.length,
    );
    await expect(page.locator('[data-state="empty"]')).toHaveCount(
      ALL_GAME_WORDS.length,
    );
    await goHome(page);
    await expect(page.getByTestId("difficulty-easy")).toBeVisible();
  });

  test("nothing scrolls and the controls are on screen", async ({ page }) => {
    // A full hive is the tallest case.
    await seedHive(page, {
      counts: Object.fromEntries(ALL_GAME_WORDS.map((w) => [w, 3])),
      seen: [],
    });
    await page.goto("/");
    await expectNoScroll(page);
    await expectInViewport(page, ["btn-hive", "difficulty-easy", "difficulty-expert"]);

    await openHive(page);
    await expect(cell(page, ALL_GAME_WORDS[0])).toBeVisible();
    await expectNoScroll(page);
    await expectInViewport(page, [
      "btn-hive-home",
      cell(page, ALL_GAME_WORDS[0]),
      cell(page, ALL_GAME_WORDS[ALL_GAME_WORDS.length - 1]),
    ]);
  });

  test("with reduced motion new cells show at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const word = await collectOneWord(page);
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "true");
    await openHive(page);
    const target = cell(page, word);
    await expect(target).toHaveAttribute("data-new", "true");
    // No clock advance: the picture is already fully there.
    const picture = target.locator("img");
    await expect(picture).toBeVisible();
    const popping = await target
      .locator("div.animate-cell-pop")
      .evaluate((node) => {
        const style = getComputedStyle(node);
        return { name: style.animationName, opacity: style.opacity };
      });
    expect(popping).toEqual({ name: "none", opacity: "1" });
    // Seen straight away, so the jar is calm on return.
    await goHome(page);
    await expect(page.getByTestId("btn-hive")).toHaveAttribute("data-new", "false");
  });
});

test.describe("hive tile modal", () => {
  const [perfected, collected, empty] = ALL_GAME_WORDS;
  const modal = (page: Page) => page.getByTestId("hive-modal");

  async function openSeeded(page: Page) {
    await stubSpeech(page);
    await seedHive(page, {
      counts: { [perfected]: 2, [collected]: 1 },
      seen: [perfected, collected],
      perfect: [perfected],
    });
    await page.goto("/");
    await openHive(page);
  }

  test("a claimed tile opens its word big, an empty one does nothing", async ({ page }) => {
    await openSeeded(page);
    await cell(page, empty).click();
    await expect(modal(page)).toHaveCount(0);

    await cell(page, collected).click();
    await expect(modal(page)).toHaveAttribute("data-word", collected);
    await expect(modal(page)).toHaveAttribute("data-state", "collected");
    await expect(page.getByTestId("hive-backdrop")).toBeVisible();
    await expect(page.getByTestId("hive-modal-word")).toHaveText(collected);
    await expect(page.getByTestId("hive-modal-picture").locator("img")).toHaveAttribute(
      "src",
      `/pictograms/${collected}.png`,
    );
    await page.getByTestId("hive-modal-close").click();
    await expect(modal(page)).toHaveCount(0);

    await cell(page, perfected).click();
    await expect(modal(page)).toHaveAttribute("data-state", "perfected");
    await expect(modal(page)).toHaveAttribute("data-word", perfected);
  });

  test("the word is spoken after opening and again on a tap", async ({ page }) => {
    await openSeeded(page);
    await cell(page, collected).click();
    await expect.poll(() => spokenText(page)).toEqual([collected]);
    await page.getByTestId("hive-modal-picture").click();
    await expect.poll(() => spokenText(page)).toEqual([collected, collected]);
    await expect(page.getByTestId("hive-modal-halo")).toBeVisible();
    await page.getByTestId("hive-modal-word").click();
    await expect.poll(() => spokenText(page)).toEqual([collected, collected, collected]);
  });

  test("the X and the backdrop close it, the hexagon itself does not", async ({ page }) => {
    await openSeeded(page);
    await cell(page, collected).click();
    await expect(modal(page)).toBeVisible();
    await expect(page.getByTestId("hive-modal-close")).toBeVisible();

    const size = (await modal(page).boundingBox())!;
    await modal(page).click({ position: { x: size.width * 0.06, y: size.height / 2 } });
    await expect(modal(page)).toBeVisible();

    await page.getByTestId("hive-backdrop").click({ position: { x: 3, y: 3 } });
    await expect(modal(page)).toHaveCount(0);
    // The tile is back in its place.
    await expect(cell(page, collected).locator("img")).toBeVisible();

    await cell(page, collected).click();
    await page.getByTestId("hive-modal-close").click();
    await expect(modal(page)).toHaveCount(0);
    await goHome(page);
    await expect(page.getByTestId("difficulty-easy")).toBeVisible();
  });

  test("closing stops the speech", async ({ page }) => {
    await openSeeded(page);
    await cell(page, collected).click();
    await expect.poll(() => spokenText(page)).toEqual([collected]);
    const before = await cancelledCount(page);
    await page.getByTestId("hive-modal-close").click();
    await expect(modal(page)).toHaveCount(0);
    expect(await cancelledCount(page)).toBeGreaterThan(before);
  });

  test("no cell has a star", async ({ page }) => {
    await openSeeded(page);
    await expect(cell(page, perfected)).toHaveAttribute("data-state", "perfected");
    await expect(page.locator('[data-testid^="hive-cell-"] svg')).toHaveCount(0);
    await cell(page, perfected).click();
    await expect(modal(page).locator("svg")).toHaveCount(0);
  });

  test("the modal and the X are on screen and nothing scrolls", async ({ page }) => {
    await openSeeded(page);
    await cell(page, perfected).click();
    await expect(page.getByTestId("hive-modal-close")).toBeVisible();
    await expectInViewport(page, [
      "hive-modal",
      "hive-modal-close",
      "hive-modal-picture",
      "hive-modal-word",
    ]);
    await expectNoScroll(page);
    const box = (await modal(page).boundingBox())!;
    const close = (await page.getByTestId("hive-modal-close").boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.height / Math.min(view.width, view.height)).toBeGreaterThan(0.84);
    expect(close.width).toBeGreaterThanOrEqual(64);
    // The X is on the left half, for the left hand.
    expect(close.x + close.width / 2).toBeLessThan(box.x + box.width / 2);
  });

  test("with reduced motion it opens at once and speaks", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSeeded(page);
    await cell(page, collected).click();
    await expect(modal(page)).toBeVisible();
    // No waiting for an animation: the word is said and the X is there.
    expect(await spokenText(page)).toEqual([collected]);
    await expect(page.getByTestId("hive-modal-close")).toBeVisible();
    expect(await modal(page).evaluate((n) => n.getAnimations().length)).toBe(0);
    await page.getByTestId("hive-modal-close").click();
    await expect(modal(page)).toHaveCount(0);
  });
});
