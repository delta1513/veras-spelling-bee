import { expect, test, type Page } from "@playwright/test";
import { ALL_GAME_WORDS } from "../lib/hive";
import {
  currentWord,
  expectInViewport,
  expectNoScroll,
  seedHive,
  seedHiveRaw,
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
