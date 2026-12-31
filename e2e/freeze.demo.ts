// The demo must never ask a lot of the machine: one frame at a time, none while paused or out of sight, no graphics memory that grows, and a canvas within its budget.
import { COUNT_SCRIPT, canvasSize, gpuObjects, readCounts } from "@johnmorrisdotca/kazoku-ui/testing";
import { expect, type Page, test } from "@playwright/test";
import { shows } from "./shows.ts";

async function drew(page: Page, ms: number) {
  const before = await readCounts(page);
  await page.waitForTimeout(ms);
  const after = await readCounts(page);
  return { draws: after.draws - before.draws, asked: after.rafRequests - before.rafRequests, ran: after.rafCallbacks - before.rafCallbacks };
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(COUNT_SCRIPT);
});

test("one frame waits at a time while they move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/standing/");
  await shows(page, "person");
  const { draws, asked, ran } = await drew(page, 1500);
  expect(draws).toBeGreaterThan(0);
  expect(Math.abs(asked - ran)).toBeLessThanOrEqual(1);
});

test("nothing is drawn while paused", async ({ page }) => {
  await page.goto("/standing/");
  await shows(page, "person");
  // on a slow machine the last picture of the start comes late; after it there must be no more
  await expect.poll(async () => (await drew(page, 1200)).draws, { timeout: 20_000 }).toBe(0);
  expect((await drew(page, 2500)).draws).toBe(0);
});

test("nothing is drawn out of sight", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/standing/");
  await shows(page, "person");
  await page.evaluate(() => {
    const space = document.createElement("div");
    space.style.height = "6000px";
    document.body.append(space);
    scrollTo(0, 6000);
  });
  await page.waitForTimeout(1500);
  expect((await drew(page, 1200)).draws).toBe(0);
});

test("changing scenes frees what they took", async ({ page }) => {
  await page.goto("/standing/");
  await shows(page, "person");
  const round = async () => {
    for (const [card, scene] of [["scuba-diver", "diver"], ["swimmers", "swimmers"], ["moving-walkway", "belt"], ["cheering-crowd", "crowd"], ["standing", "person"]] as const) {
      await page.locator(`#cards [data-value="${card}"]`).click();
      await shows(page, scene);
      // draws the scene now, however slow the machine, so that all it holds is counted
      await page.locator("#scene").evaluate((people) => (people as HTMLElement & { picture(): string }).picture());
    }
    const counts = await readCounts(page);
    return { objects: gpuObjects(counts), contexts: counts.contexts };
  };
  await round();
  const first = await round();
  expect(await round()).toEqual(first);
});

test("the canvas keeps to its budget on a 5K screen", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await page.goto("/standing/");
  await shows(page, "person");
  const { pixels, side } = await canvasSize(page);
  expect(pixels).toBeLessThanOrEqual(6_100_000);
  expect(side).toBeLessThanOrEqual(4096);
  await page.close();
});
