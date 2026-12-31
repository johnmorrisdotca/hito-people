import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const shows = (page: Page, scene: string) => expect(page.locator("#stage")).toHaveAttribute("data-shows", new RegExp(`^${scene}`), { timeout: 60_000 });
let wrong: string[] = [];
test.beforeEach(({ page }) => {
  wrong = [];
  page.on("pageerror", (problem) => wrong.push(problem.message));
  page.on("console", (message) => {
    if (message.type() === "error") wrong.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) wrong.push(`${response.status()} ${response.url()}`);
  });
});
test.afterEach(() => {
  expect(wrong).toEqual([]);
});

test("shows every scene and keeps it in the address", async ({ page }) => {
  await page.goto("/");
  await shows(page, "visitors 1");
  for (const scene of ["belt", "crowd", "swimmers", "diver", "person"]) {
    await page.locator(`[data-scene="${scene}"]`).click();
    await shows(page, scene);
    expect(page.url()).toContain(`scene=${scene}`);
  }
  await page.locator("#pose").selectOption("cheer");
  await page.locator("#outfit").selectOption("wetsuit");
  await page.locator("#others-word").click();
  await shows(page, "person 2");
  expect(page.url()).toContain("seed=2&pose=cheer&outfit=wetsuit");
  await page.locator("#play").click();
  await expect(page.locator("#play")).toHaveText("Pause");
});

test("a crowd can be scared", async ({ page }) => {
  await page.goto("/?scene=crowd");
  await shows(page, "crowd");
  await expect(page.locator("#person-options")).toBeHidden();
  await page.locator("#scare-word").click();
  await expect(page.locator("#play")).toHaveText("Pause");
});

test("reads in Japanese", async ({ page }) => {
  await page.goto("/?scene=person&lang=ja");
  await shows(page, "person");
  await expect(page.locator("#title-word")).toHaveText("していること");
  await expect(page.locator('[data-scene="diver"]')).toHaveText("スキューバダイバー");
  await expect(page.locator("#pose option").first()).toHaveText("立つ");
});

test("the embed page shows one scene and its credits", async ({ page }) => {
  await page.goto("/embed.html?scene=diver&seed=2&lang=ja");
  await shows(page, "diver");
  await expect(page.locator("kazoku-page-credits a")).toBeVisible();
});

for (const theme of ["light", "dark"]) {
  test(`has no accessibility faults, and no sideways scroll, in ${theme}`, async ({ page }) => {
    await page.goto(`/?theme=${theme}&scene=person`);
    await shows(page, "person");
    const found = await new AxeBuilder({ page }).analyze();
    expect(found.violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
