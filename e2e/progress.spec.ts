import { expect, test } from "@playwright/test";
import { roundLength } from "../lib/words";
import { expectInViewport, expectNoScroll, solveWord, start } from "./helpers";

test("the trail has one cell per word and the bee moves on after a word", async ({
  page,
}) => {
  await start(page, "easy");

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

test("the board fits without scrolling with the trail showing", async ({
  page,
}) => {
  await start(page, "easy");
  await expectInViewport(page, ["progress-bee", "key-m"]);
  await expectNoScroll(page);
});
