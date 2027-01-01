import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { shows } from "./shows.ts";

let wrong: string[] = [];
test.beforeEach(async ({ page }) => {
  wrong = [];
  page.on("pageerror", (problem) => wrong.push(problem.message));
  page.on("console", (message) => {
    if (message.type() === "error") wrong.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) wrong.push(`${response.status()} ${response.url()}`);
  });
  // the pictures of the other packages come from their own site, which a test does not need
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
});
test.afterEach(() => {
  expect(wrong).toEqual([]);
});

test("a card shows its people, and each has an address", async ({ page }) => {
  await page.goto("/");
  await shows(page, "visitors 14");
  for (const [card, scene] of [["scuba-diver", "diver"], ["keepers", "keepers"], ["sitting", "person"]] as const) {
    await page.locator(`#cards [data-value="${card}"]`).click();
    await shows(page, scene);
    expect(new URL(page.url()).pathname).toBe(`/${card}/`);
    await expect(page.locator(`#cards [data-value="${card}"]`)).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("/robots/");
  await shows(page, "robots");
  await expect(page.locator("#facts-name")).not.toHaveText("Visitors in a hall");
});

test("the scene before is gone when another card is chosen", async ({ page }) => {
  await page.goto("/standing/");
  await shows(page, "person");
  const picture = () => page.locator("#scene").evaluate((people) => (people as HTMLElement & { picture(): string }).picture());
  const alone = await picture();
  for (const scene of ["keepers", "waders", "robots", "attendants"]) {
    await page.locator("#scene").evaluate((people, name) => people.setAttribute("scene", name), scene);
    await shows(page, scene);
    expect(await picture()).not.toBe(alone);
    await page.locator("#scene").evaluate((people) => people.setAttribute("scene", "person"));
    await shows(page, "person");
    expect((await picture()) === alone, `nothing of ${scene} is left`).toBe(true);
  }
});

test("the search and the kinds narrow the cards", async ({ page }) => {
  await page.goto("/");
  await page.locator("#find").fill("hoodie");
  await expect(page.locator("#cards button:visible")).toHaveCount(1);
  await page.locator("#find").fill("nobody like this");
  await expect(page.locator("#none")).toBeVisible();
  await page.locator("#clear-filters").click();
  await page.locator('#kind [data-kind="crews"]').click();
  await expect(page.locator("#cards button:visible")).toHaveCount(5);
});

test("one person can be changed, and the address and the code follow", async ({ page }) => {
  await page.goto("/standing/");
  await shows(page, "person");
  await page.locator("#pose").selectOption("cheer");
  await page.locator("#clothes").selectOption("hoodie");
  await page.locator("#others").click();
  await expect(page).toHaveURL(/pose=cheer/);
  await expect(page).toHaveURL(/clothes=hoodie/);
  await expect(page.locator("#import")).toContainText('clothes: "hoodie"');
  await page.reload();
  await expect(page.locator("#pose")).toHaveValue("cheer");
});

test("they move after Play, and a crowd can be scared", async ({ page }) => {
  await page.goto("/cheering-crowd/");
  await shows(page, "crowd");
  await expect(page.locator("#play")).toHaveText("Play");
  await page.locator("#play").click();
  await expect(page.locator("#play")).toHaveText("Pause");
  const picture = () => page.locator("#scene").evaluate((people) => (people as HTMLElement & { picture(): string }).picture());
  const before = await picture();
  await page.locator("#scare").click();
  await page.waitForTimeout(1000);
  expect(await picture()).not.toBe(before);
});

test("the view turns, and the arrow keys turn it too", async ({ page }) => {
  await page.goto("/standing/");
  await shows(page, "person");
  const picture = () => page.locator("#scene").evaluate((people) => (people as HTMLElement & { picture(): string }).picture());
  const before = await picture();
  await page.locator("#scene .view").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(picture).not.toBe(before);
});

test("reads in Japanese", async ({ page }) => {
  await page.goto("/scuba-diver/?lang=ja");
  await shows(page, "diver");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.locator('#cards [data-value="keepers"] .card-name')).toHaveText(/[ぁ-んァ-ヶ一-龠]/);
  await expect(page.locator("#play")).toHaveText("動かす");
});

test("the tab Use it writes the code", async ({ page }) => {
  await page.goto("/use/");
  const panel = page.locator("kazoku-embed-panel");
  await expect(panel).toContainText("<hito-people");
  await panel.getByText("React", { exact: true }).click();
  await expect(panel).toContainText("@johnmorrisdotca/hito-people/react");
});

test("the embed page shows one scene and its credits", async ({ page }) => {
  await page.goto("/embed.html?scene=diver&seed=2&lang=ja");
  await shows(page, "diver 2");
  await expect(page.locator("kazoku-page-credits").getByRole("link").first()).toBeVisible();
});

for (const theme of ["light", "dark"])
  for (const address of ["/standing/", "/sources/", "/use/", "/embed.html?scene=person"])
    test(`${address} has no accessibility faults and no sideways scroll in ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme as "light" | "dark", reducedMotion: "reduce" });
      await page.goto(address);
      if (/standing|embed/.test(address)) await shows(page, "person");
      const found = await new AxeBuilder({ page }).analyze();
      expect(found.violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
