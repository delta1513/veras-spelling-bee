import { expect, test, type Page } from "@playwright/test";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

async function begin(page: Page, difficulty = "easy") {
  await page.addInitScript(() => {
    (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog = [];
  });
  await page.goto("/?seed=1");
  await page.getByTestId(`difficulty-${difficulty}`).click();
  await expect(page.getByTestId("word-image")).toBeVisible();
}

const sounds = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __veraSoundLog: string[] }).__veraSoundLog,
  );

async function word(page: Page) {
  return (await page.getByTestId("word-image").getAttribute("alt")) ?? "";
}

async function blanks(page: Page): Promise<number[]> {
  const ids = await page
    .locator('[data-blank="true"][data-filled="false"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-testid")!));
  return ids.map((id) => Number(id.replace("tile-", ""))).sort((a, b) => a - b);
}

function lives(page: Page) {
  return page.getByTestId("lives").getAttribute("data-lives");
}

test.describe("letter feedback", () => {
  test("a correct letter logs a chime and fills the tile at once", async ({
    page,
  }) => {
    await begin(page);
    const w = await word(page);
    const [index] = await blanks(page);
    await page.getByTestId(`key-${w[index]}`).click();
    // Filled immediately, even while the ghost letter is still in flight.
    await expect(page.getByTestId(`tile-${index}`)).toHaveAttribute(
      "data-filled",
      "true",
    );
    expect(await sounds(page)).toEqual(["correct"]);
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
    await begin(page);
    const w = await word(page);
    const wrong = [...ALPHABET].find((c) => !w.includes(c))!;
    expect(await lives(page)).toBe("5");
    await page.getByTestId(`key-${wrong}`).click();
    await expect(page.getByTestId(`key-${wrong}`)).toHaveAttribute(
      "data-disabled",
      "true",
    );
    expect(await lives(page)).toBe("4");
    expect(await sounds(page)).toEqual(["wrong"]);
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
    await begin(page);
    const hint = page.getByTestId("btn-hint");
    await hint.click();
    expect(await sounds(page)).toEqual(["sparkle"]);
    await expect(
      page.locator('[data-testid^="key-"][data-disabled="true"]'),
    ).toHaveCount(13);
    await hint.click();
    await hint.click();
    await expect(hint).toBeDisabled();
    expect((await sounds(page)).filter((s) => s === "sparkle")).toHaveLength(3);
    expect(await lives(page)).toBe("5");
  });
});

test.describe("iPad landscape", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("plays a whole word with feedback and reaches the success overlay", async ({
    page,
  }) => {
    await begin(page, "medium");
    const w = await word(page);
    const wrong = [...ALPHABET].find((c) => !w.includes(c))!;
    await page.getByTestId(`key-${wrong}`).click();
    for (const index of await blanks(page)) {
      await page.getByTestId(`key-${w[index]}`).click();
    }
    await expect(page.getByTestId("overlay-success")).toBeVisible();
    const log = await sounds(page);
    expect(log[0]).toBe("wrong");
    expect(log.slice(1).every((s) => s === "correct")).toBe(true);
    expect(await lives(page)).toBe("3");
  });
});
