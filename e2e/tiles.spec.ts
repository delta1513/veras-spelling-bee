import { expect, test, type Page } from "@playwright/test";

/** A stand-in speech engine that records what is said and finishes on demand. */
async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      spoken: string[];
      cancelled: number;
      finishSpeaking: () => void;
    };
    w.spoken = [];
    w.cancelled = 0;
    let current: SpeechSynthesisUtterance | null = null;
    class FakeUtterance {
      text: string;
      voice = null;
      lang = "";
      rate = 1;
      pitch = 1;
      onend: ((event: Event) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: FakeUtterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [],
        cancel: () => {
          if (current) w.cancelled++;
          current = null;
        },
        speak: (utterance: SpeechSynthesisUtterance) => {
          current = utterance;
          w.spoken.push(utterance.text);
        },
      },
    });
    w.finishSpeaking = () => {
      current?.onend?.(new Event("end") as SpeechSynthesisEvent);
      current = null;
    };
  });
}

async function start(page: Page, difficulty = "easy") {
  await stubSpeech(page);
  await page.clock.install();
  await page.goto("/?seed=1");
  await page.getByTestId(`difficulty-${difficulty}`).click();
  await expect(page.getByTestId("word-image")).toBeVisible();
}

const spoken = (page: Page) =>
  page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);

async function indices(page: Page, filled: boolean) {
  const ids = await page
    .locator(`[data-blank="false"][data-filled="true"]`)
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  const all = ids.map((id) => Number(id.replace("tile-", "")));
  if (filled) return all;
  const blanks = await page
    .locator('[data-blank="true"][data-filled="false"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  return blanks.map((id) => Number(id.replace("tile-", "")));
}

async function speakingTiles(page: Page) {
  return page
    .locator('[data-speaking="true"][data-testid^="tile-"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")));
}

async function givenCase(page: Page) {
  await start(page);
  const word = (await page.getByTestId("word-image").getAttribute("alt"))!;
  const [given] = await indices(page, true);
  await page.getByTestId(`tile-${given}`).click();
  expect(await spoken(page)).toEqual([word[given].toLowerCase()]);
  await expect(page.getByTestId(`tile-${given}`)).toHaveAttribute(
    "data-speaking",
    "true",
  );
  expect(await speakingTiles(page)).toEqual([`tile-${given}`]);
  await expect(page.getByTestId(`halo-${given}`)).toBeVisible();

  await page.evaluate(() =>
    (window as unknown as { finishSpeaking: () => void }).finishSpeaking(),
  );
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
  const word = (await page.getByTestId("word-image").getAttribute("alt"))!;
  const [blank] = await indices(page, false);
  await page.getByTestId(`tile-${blank}`).click();
  expect(await spoken(page)).toEqual([word[blank].toLowerCase()]);
  expect(await speakingTiles(page)).toEqual([`tile-${blank}`]);
});

test("a typed letter can be tapped to hear it", async ({ page }) => {
  // Expert has many blanks, so the word is not finished after one letter.
  await start(page, "expert");
  const word = (await page.getByTestId("word-image").getAttribute("alt"))!;
  const [blank] = await indices(page, false);
  await page.getByTestId(`key-${word[blank]}`).click();
  const tile = page.getByTestId(`tile-${blank}`);
  await expect(tile).toHaveAttribute("data-filled", "true");
  // Let the letter finish flying in from its key.
  await page.clock.fastForward(1000);
  await tile.click();
  expect(await spoken(page)).toEqual([word[blank].toLowerCase()]);
  await expect(tile).toHaveAttribute("data-speaking", "true");
});

test("a second tap cancels the first and moves the glow", async ({ page }) => {
  await start(page);
  const word = (await page.getByTestId("word-image").getAttribute("alt"))!;
  const given = await indices(page, true);
  const [blank] = await indices(page, false);
  await page.getByTestId(`tile-${given[0]}`).click();
  await page.getByTestId(`tile-${given[1] ?? given[0]}`).click();
  const second = given[1] ?? given[0];
  expect(await spoken(page)).toEqual([
    word[given[0]].toLowerCase(),
    word[second].toLowerCase(),
  ]);
  expect(
    await page.evaluate(() => (window as unknown as { cancelled: number }).cancelled),
  ).toBeGreaterThanOrEqual(1);
  expect(await speakingTiles(page)).toEqual([`tile-${second}`]);

  // Now a blank: the glow moves to the arrowed tile.
  await page.getByTestId(`tile-${blank}`).click();
  expect(await speakingTiles(page)).toEqual([`tile-${blank}`]);
  expect((await spoken(page)).at(-1)).toBe(word[blank].toLowerCase());
});

test("tiles do nothing during the end-of-word pause", async ({ page }) => {
  await start(page);
  const word = (await page.getByTestId("word-image").getAttribute("alt"))!;
  const blanks = await indices(page, false);
  for (const index of blanks) {
    await page.getByTestId(`key-${word[index]}`).click();
  }
  await expect(page.getByTestId("word")).toBeVisible();
  await page.getByTestId("tile-0").click();
  expect(await spoken(page)).toEqual([]);
  expect(await speakingTiles(page)).toEqual([]);
});

test.describe("iPad landscape 1024x768", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test("tapping a given tile speaks it and glows", async ({ page }) => {
    await givenCase(page);
  });
});
