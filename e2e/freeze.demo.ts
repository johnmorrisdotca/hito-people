// The demo must never ask a lot of the machine: one frame at a time, none while paused or out of sight, no graphics memory that grows, and a canvas within its budget.
import { COUNT_SCRIPT, canvasSize, gpuObjects, readCounts } from "@johnmorrisdotca/kazoku-ui/testing";
import { expect, type Page, test } from "@playwright/test";
import { shows } from "./shows.ts";

async function drew(page: Page, ms: number, before?: Awaited<ReturnType<typeof readCounts>>) {
  before ??= await readCounts(page);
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

async function paused(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener(
      "hito-ready",
      (event) => {
        const canvas = (event.target as HTMLElement).shadowRoot!.querySelector("canvas")!;
        const gl = canvas.getContext("webgl2")!;
        const fence = gl.fenceSync.bind(gl);
        gl.fenceSync = (...args) => {
          const sync = fence(...args);
          if (!sync) return sync;
          canvas.dataset.scene = document.querySelector("hito-people")!.dataset.shows;
          canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
          canvas.dataset.drawn = `${canvas.style.width} ${canvas.style.height}`;
          return sync;
        };
      },
      { once: true },
    );
  });
  await page.goto("/standing/");
  await shows(page, "person");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForFunction(
    () => {
      const box = document.querySelector("#scene")!.shadowRoot!.querySelector(".view")!;
      return box.querySelector("canvas")?.dataset.drawn === `${box.clientWidth}px ${box.clientHeight}px`;
    },
    undefined,
    { timeout: 60_000 },
  );
  const canvas = page.locator("#scene canvas");
  await canvas.evaluate((node) => {
    node.dataset.frames = "0";
  });
  return canvas;
}

test("nothing is drawn or scheduled while paused", async ({ page }) => {
  await paused(page);
  const before = await readCounts(page);
  await page.evaluate(() => {
    const box = document.querySelector("#scene")!.shadowRoot!.querySelector<HTMLElement>(".view")!;
    const width = box.clientWidth;
    box.style.width = `${width + (box.getBoundingClientRect().width > width ? -0.25 : 0.25)}px`;
    document.querySelector("#turn")!.dispatchEvent(new Event("kazoku-viewchange"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await drew(page, 2500, before)).toEqual({ draws: 0, asked: 0, ran: 0 });
});

test("a change of display alone redraws at the new resolution", async ({ page }) => {
  const canvas = await paused(page);
  const width = await canvas.evaluate((node) => node.clientWidth);
  const display = await page.context().newCDPSession(page);
  for (const [count, deviceScaleFactor] of [2, 1].entries()) {
    await display.send("Emulation.setDeviceMetricsOverride", { ...page.viewportSize()!, mobile: false, deviceScaleFactor });
    await expect(canvas).toHaveAttribute("data-frames", String(count + 1));
    await expect(canvas).toHaveAttribute("width", String(width * deviceScaleFactor));
  }
});

test("a pan keeps the same number of pixels after a resize", async ({ page }) => {
  const canvas = await paused(page);
  const pan = () => page.evaluate(() => document.querySelector("hito-people")!.drive({ panX: 50, panY: 20 }));
  await pan();
  await expect(canvas).toHaveAttribute("data-frames", "1");
  await page.locator("#scene .view").evaluate((box) => {
    box.style.height = `${Math.floor(box.clientHeight * 0.7)}px`;
  });
  await expect(canvas).toHaveAttribute("data-frames", "2");
  const resized = await canvas.screenshot();
  await page.evaluate(() => document.querySelector("hito-people")!.resetView());
  await expect(canvas).toHaveAttribute("data-frames", "3");
  expect(resized.equals(await canvas.screenshot())).toBe(false);
  await pan();
  await expect(canvas).toHaveAttribute("data-frames", "4");
  expect(resized.equals(await canvas.screenshot())).toBe(true);
});

test("a restored canvas draws again while paused", async ({ page }) => {
  const canvas = await paused(page);
  await canvas.evaluate((node: HTMLCanvasElement) => {
    const loss = node.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    node.addEventListener("webglcontextlost", () => setTimeout(() => loss.restoreContext(), 0), { once: true });
    loss.loseContext();
  });
  await expect(canvas).toHaveAttribute("data-frames", "1", { timeout: 30_000 });
});

test("a slow scene change draws only the replacement", async ({ page }) => {
  const canvas = await paused(page);
  await page.evaluate(() => document.querySelector("hito-people")!.drive({ yaw: 30 }));
  await expect(canvas).toHaveAttribute("data-frames", "1");
  await page.route("**/parts/*.js", async (route) => {
    await page.waitForTimeout(750);
    await route.continue();
  }, { times: 1 });
  await page.locator('#cards [data-value="robots"]').click();
  await expect(canvas).toHaveAttribute("data-scene", /^robots /, { timeout: 60_000 });
  await expect(canvas).toHaveAttribute("data-frames", "2");
});

test("after a pause a turn draws on the first free frame", async ({ page }) => {
  const canvas = await paused(page);
  await canvas.evaluate((node: HTMLCanvasElement) => node.getContext("webgl2")!.finish());
  await page.waitForTimeout(1100);
  const frames = await canvas.evaluate(async (node) => {
    document.querySelector("hito-people")!.drive({ yaw: 30 });
    await new Promise(requestAnimationFrame);
    return node.dataset.frames;
  });
  expect(frames).toBe("1");
});

for (const action of ["release", "reset"]) {
  test(`a repeated ${action} at the starting view stays still`, async ({ page }) => {
    const canvas = await paused(page);
    const front = () => page.evaluate((action) => {
      const people = document.querySelector("hito-people")!;
      if (action === "release") people.drive(null);
      else people.resetView();
    }, action);
    await page.evaluate(() => document.querySelector("hito-people")!.drive({ yaw: 30 }));
    await expect(canvas).toHaveAttribute("data-frames", "1");
    await front();
    await expect(canvas).toHaveAttribute("data-frames", "2");
    const before = await readCounts(page);
    await front();
    expect(await drew(page, 500, before)).toEqual({ draws: 0, asked: 0, ran: 0 });
  });
}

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
