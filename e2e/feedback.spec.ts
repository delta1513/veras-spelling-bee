import { expect, test } from "@playwright/test";
import {
  blankIndices,
  currentWord,
  installSoundLog,
  livesLeft,
  soundLog,
  start,
  wrongLetterFor,
} from "./helpers";

// These tests watch real timings (the red flash settling), so no fake clock.
test.beforeEach(async ({ page }) => {
  await installSoundLog(page);
});

test.describe("letter feedback", () => {
  test("a correct letter logs a chime and fills the tile at once", async ({
    page,
  }) => {
    await start(page, "easy", { clock: false });
    const w = await currentWord(page);
    const [index] = await blankIndices(page);
    await page.getByTestId(`key-${w[index]}`).click();
    // Filled immediately, even while the ghost letter is still in flight.
    await expect(page.getByTestId(`tile-${index}`)).toHaveAttribute(
      "data-filled",
      "true",
    );
    // Easy has one blank, so that letter also finishes the word.
    expect(await soundLog(page)).toEqual(["correct", "jingle"]);
    // The ghost is gone once it has landed, and the letter then shows.
    await expect(page.getByTestId(`tile-${index}`)).toHaveText(w[index]);
    expect(
      await page.evaluate(
        () => document.querySelectorAll("body > div[style*='fixed']").length,
      ),
    ).toBe(0);
  });

  test("a wrong letter logs a bonk, greys the key and costs a life", async ({
    page,
  }) => {
    await start(page, "easy", { clock: false });
    const wrong = wrongLetterFor(await currentWord(page));
    expect(await livesLeft(page)).toBe("5");
    await page.getByTestId(`key-${wrong}`).click();
    await expect(page.getByTestId(`key-${wrong}`)).toHaveAttribute(
      "data-disabled",
      "true",
    );
    expect(await livesLeft(page)).toBe("4");
    expect(await soundLog(page)).toEqual(["wrong"]);
    // The red flash settles away and the key stays disabled and flat.
    await expect(page.getByTestId(`key-${wrong}`)).toBeDisabled();
    await page.waitForTimeout(700);
    await expect(page.getByTestId(`key-${wrong}`)).toHaveAttribute(
      "data-disabled",
      "true",
    );
  });

  test("the lightbulb logs a sparkle and greys keys; fast triple tap works", async ({
    page,
  }) => {
    await start(page, "easy", { clock: false });
    const hint = page.getByTestId("btn-hint");
    await hint.click();
    expect(await soundLog(page)).toEqual(["sparkle"]);
    await expect(
      page.locator('[data-testid^="key-"][data-disabled="true"]'),
    ).toHaveCount(13);
    await hint.click();
    await hint.click();
    await expect(hint).toBeDisabled();
    expect((await soundLog(page)).filter((s) => s === "sparkle")).toHaveLength(
      3,
    );
    expect(await livesLeft(page)).toBe("5");
  });

  test("a whole word with a mistake plays the right sounds and reaches the success overlay", async ({
    page,
  }) => {
    await start(page, "medium", { clock: false });
    const w = await currentWord(page);
    await page.getByTestId(`key-${wrongLetterFor(w)}`).click();
    for (const index of await blankIndices(page)) {
      await page.getByTestId(`key-${w[index]}`).click();
    }
    await expect(page.getByTestId("overlay-success")).toBeVisible();
    const log = await soundLog(page);
    expect(log[0]).toBe("wrong");
    expect(log.at(-1)).toBe("jingle");
    expect(log.slice(1, -1).every((s) => s === "correct")).toBe(true);
    expect(await livesLeft(page)).toBe("3");
  });
});
