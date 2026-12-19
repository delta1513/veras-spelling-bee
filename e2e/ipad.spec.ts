import { expect, test } from "@playwright/test";
import { ROUND_SIZE } from "../lib/words";
import {
  IPAD,
  KEY_IDS,
  expectInViewport,
  expectNoScroll,
  onlyOn,
  solveWord,
} from "./helpers";

// Vera plays on an iPad in landscape. This walks one whole Easy round, the way
// she does, and checks on every screen that nothing needs scrolling and every
// control she needs is fully on screen.
test("an iPad plays a whole Easy round, every screen fits, and earns 3 stars", async ({
  page,
}, testInfo) => {
  onlyOn(testInfo, IPAD);
  await page.clock.install();
  await page.goto("/?seed=1");

  // Landing: the four difficulties, the way home for the rest of the game.
  await expectNoScroll(page);
  await expectInViewport(page, [
    "landing-logo",
    "difficulty-easy",
    "difficulty-medium",
    "difficulty-hard",
    "difficulty-expert",
  ]);

  await page.getByTestId("difficulty-easy").click();
  await expect(page.getByTestId("word-image")).toBeVisible();

  for (let word = 0; word < ROUND_SIZE; word++) {
    // Game: the picture, the word, the trail, every key and every button.
    await expectNoScroll(page);
    await expectInViewport(page, [
      "word-image",
      "word",
      "lives",
      "progress",
      "btn-home",
      "btn-hint",
      "btn-speak",
      ...KEY_IDS,
    ]);

    await solveWord(page);

    // Success: the way on.
    await expect(page.getByTestId("overlay-success")).toBeVisible();
    await expectNoScroll(page);
    await expectInViewport(page, ["success-image", "btn-next"]);
    await page.getByTestId("btn-next").click();
  }

  // Trophy: the score, the stars, and the buttons for what to do next.
  await expect(page.getByTestId("overlay-round-complete")).toBeVisible();
  const stars = page.getByTestId("score-stars");
  await expect(stars).toHaveAttribute("data-stars", "3");
  for (let i = 0; i < 3; i++) {
    const star = page.getByTestId(`score-star-${i}`);
    await expect(star).toHaveAttribute("data-earned", "true");
    await expect(star).toHaveAttribute("data-shown", "true");
  }
  await expectNoScroll(page);
  await expectInViewport(page, [
    "won-difficulty",
    "score-panel",
    "score-stars",
    "btn-replay",
    "btn-home-overlay",
  ]);
});
