import { expect, test, type Page } from "@playwright/test";
import {
  blankIndices,
  cancelledCount,
  currentWord,
  finishSpeaking,
  spokenText,
  start as begin,
  stubSpeech,
} from "./helpers";

async function start(page: Page, difficulty: "easy" | "expert" = "easy") {
  await stubSpeech(page);
  await begin(page, difficulty);
}

/** Indices of the letters the game gave. */
async function givenIndices(page: Page) {
  const ids = await page
    .locator('[data-blank="false"][data-filled="true"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  return ids.map((id) => Number(id.replace("tile-", "")));
}

async function speakingTiles(page: Page) {
  return page
    .locator('[data-speaking="true"][data-testid^="tile-"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")));
}

async function givenCase(page: Page) {
  await start(page);
  const word = await currentWord(page);
  const [given] = await givenIndices(page);
  await page.getByTestId(`tile-${given}`).click();
  expect(await spokenText(page)).toEqual([word[given].toLowerCase()]);
  await expect(page.getByTestId(`tile-${given}`)).toHaveAttribute(
    "data-speaking",
    "true",
  );
  expect(await speakingTiles(page)).toEqual([`tile-${given}`]);
  await expect(page.getByTestId(`halo-${given}`)).toBeVisible();

  await finishSpeaking(page);
  await expect(page.getByTestId(`tile-${given}`)).toHaveAttribute(
    "data-speaking",
    "false",
  );
  await expect(page.getByTestId(`halo-${given}`)).toHaveCount(0);
}

test("tapping a given tile speaks its letter and glows only that tile", async ({
  page,
}) => {
  await givenCase(page);
});

test("tapping a blank speaks the needed letter and marks the arrowed tile", async ({
  page,
}) => {
  await start(page);
  const word = await currentWord(page);
  const [blank] = await blankIndices(page);
  await page.getByTestId(`tile-${blank}`).click();
  expect(await spokenText(page)).toEqual([word[blank].toLowerCase()]);
  expect(await speakingTiles(page)).toEqual([`tile-${blank}`]);
});

test("a typed letter can be tapped to hear it", async ({ page }) => {
  // Expert has many blanks, so the word is not finished after one letter.
  await start(page, "expert");
  const word = await currentWord(page);
  const [blank] = await blankIndices(page);
  await page.getByTestId(`key-${word[blank]}`).click();
  const tile = page.getByTestId(`tile-${blank}`);
  await expect(tile).toHaveAttribute("data-filled", "true");
  // Let the letter finish flying in from its key.
  await page.clock.fastForward(1000);
  await tile.click();
  expect(await spokenText(page)).toEqual([word[blank].toLowerCase()]);
  await expect(tile).toHaveAttribute("data-speaking", "true");
});

test("a second tap cancels the first and moves the glow", async ({ page }) => {
  await start(page);
  const word = await currentWord(page);
  const given = await givenIndices(page);
  const [blank] = await blankIndices(page);
  await page.getByTestId(`tile-${given[0]}`).click();
  await page.getByTestId(`tile-${given[1] ?? given[0]}`).click();
  const second = given[1] ?? given[0];
  expect(await spokenText(page)).toEqual([
    word[given[0]].toLowerCase(),
    word[second].toLowerCase(),
  ]);
  expect(await cancelledCount(page)).toBeGreaterThanOrEqual(1);
  expect(await speakingTiles(page)).toEqual([`tile-${second}`]);

  // Now a blank: the glow moves to the arrowed tile.
  await page.getByTestId(`tile-${blank}`).click();
  expect(await speakingTiles(page)).toEqual([`tile-${blank}`]);
  expect((await spokenText(page)).at(-1)).toBe(word[blank].toLowerCase());
});

test("tiles do nothing during the end-of-word pause", async ({ page }) => {
  await start(page);
  const word = await currentWord(page);
  const blanks = await blankIndices(page);
  for (const index of blanks) {
    await page.getByTestId(`key-${word[index]}`).click();
  }
  await expect(page.getByTestId("word")).toBeVisible();
  await page.getByTestId("tile-0").click();
  expect(await spokenText(page)).toEqual([]);
  expect(await speakingTiles(page)).toEqual([]);
});
