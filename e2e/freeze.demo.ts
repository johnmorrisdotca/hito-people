// The demo must never ask a lot of the machine: one frame at a time, none while paused or out of sight, no graphics memory that grows, and a canvas within its budget.
import { COUNT_SCRIPT, canvasSize, drainGpu, gpuObjects, readCounts } from "@johnmorrisdotca/kazoku-ui/testing";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { shows } from "./shows.ts";

async function twoFrames(page: Page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

async function still(page: Page, before: Awaited<ReturnType<typeof readCounts>>, cancelled = 0) {
  await page.waitForTimeout(1500);
  const after = await readCounts(page);
  expect(after.draws).toBe(before.draws);
  expect(after.rafRequests - before.rafRequests).toBe(cancelled);
  expect(after.rafCallbacks).toBe(before.rafCallbacks);
}

async function frames(canvas: Locator, count: number) {
  await expect(canvas).toHaveAttribute("data-frames", String(count), { timeout: 60_000 });
  await drainGpu(canvas.page());
  await canvas.page().waitForTimeout(1500);
  expect(await canvas.getAttribute("data-frames")).toBe(String(count));
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(COUNT_SCRIPT);
});

test("one frame waits at a time while they move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/standing/");
  await shows(page, "person");
  const before = await readCounts(page);
  await expect.poll(async () => (await readCounts(page)).draws, { timeout: 60_000 }).toBeGreaterThan(before.draws);
  const after = await readCounts(page);
  expect(Math.abs(after.rafRequests - before.rafRequests - (after.rafCallbacks - before.rafCallbacks))).toBeLessThanOrEqual(1);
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
          canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
          canvas.dataset.drawn = `${canvas.style.width} ${canvas.style.height}`;
          return sync;
        };
      },
      { once: true },
    );
  });
  await page.goto("/standing/");
  return firstFrame(page, "person");
}

async function firstFrame(page: Page, scene: string) {
  await shows(page, scene);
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
  await drainGpu(page);
  const canvas = page.locator("#scene canvas");
  expect(await canvas.getAttribute("data-frames")).toBe("1");
  return canvas;
}

test("nothing is drawn or scheduled while paused", async ({ page }) => {
  await paused(page);
  const before = await readCounts(page);
  await page.evaluate(() => {
    const people = document.querySelector("hito-people")!;
    people.play();
    people.pause();
    const box = people.shadowRoot!.querySelector<HTMLElement>(".view")!;
    const width = box.clientWidth;
    box.style.width = `${width + (box.getBoundingClientRect().width > width ? -0.25 : 0.25)}px`;
    document.querySelector("#turn")!.dispatchEvent(new Event("kazoku-viewchange"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await still(page, before, 1);
});

test("a change of display alone redraws at the new resolution", async ({ page }) => {
  const canvas = await paused(page);
  const width = await canvas.evaluate((node) => node.clientWidth);
  const display = await page.context().newCDPSession(page);
  for (const [count, deviceScaleFactor] of [2, 1].entries()) {
    await display.send("Emulation.setDeviceMetricsOverride", { ...page.viewportSize()!, mobile: false, deviceScaleFactor });
    await frames(canvas, count + 2);
    await expect(canvas).toHaveAttribute("width", String(width * deviceScaleFactor));
  }
});

test("a turn at zero width appears when the same width returns", async ({ page }) => {
  const canvas = await paused(page);
  const box = page.locator("#scene .view");
  await box.evaluate((node) => {
    document.querySelector("hito-people")!.drive({ yaw: 30 });
    node.style.width = "0px";
  });
  await twoFrames(page);
  await still(page, await readCounts(page));
  expect(await canvas.getAttribute("data-frames")).toBe("1");
  await box.evaluate((node) => {
    node.style.width = "";
  });
  await frames(canvas, 2);
});

test("a picture uses a pending resize without a second draw", async ({ page }) => {
  const canvas = await paused(page);
  const [actual, expected] = await page.locator("#scene .view").evaluate(async (box) => {
    const width = Math.floor(box.clientWidth / 2);
    box.style.width = `${width}px`;
    const image = new Image();
    image.src = document.querySelector("hito-people")!.picture()!;
    await image.decode();
    return [image.naturalWidth, width];
  });
  expect(actual).toBe(expected);
  await frames(canvas, 1);
});

test("a pan during resize matches a pan while hidden", async ({ page }) => {
  const canvas = await paused(page);
  const box = page.locator("#scene .view");
  const pan = { panX: 50, panY: 20 };
  await box.evaluate((box, pan) => {
    document.querySelector("hito-people")!.drive(pan);
    box.style.height = `${Math.floor(box.clientHeight * 0.7)}px`;
  }, pan);
  await frames(canvas, 2);
  const resized = await canvas.screenshot();
  await page.evaluate(() => document.querySelector("hito-people")!.resetView());
  await frames(canvas, 3);
  expect(resized.equals(await canvas.screenshot())).toBe(false);
  await box.evaluate((box, pan) => {
    box.setAttribute("hidden", "");
    document.querySelector("hito-people")!.drive(pan);
    box.removeAttribute("hidden");
  }, pan);
  await frames(canvas, 4);
  expect(resized.equals(await canvas.screenshot())).toBe(true);
});

test("a restored canvas has the same light while paused", async ({ page }) => {
  const canvas = await paused(page);
  const lit = await canvas.screenshot();
  await canvas.evaluate((node: HTMLCanvasElement) => {
    const loss = node.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    node.addEventListener("webglcontextlost", () => requestAnimationFrame(() => loss.restoreContext()), { once: true });
    loss.loseContext();
  });
  await frames(canvas, 2);
  expect(lit.equals(await canvas.screenshot())).toBe(true);
});

test("a slow scene change draws only the replacement", async ({ page }) => {
  const canvas = await paused(page);
  await page.route("**/parts/*.js", async (route) => {
    await frames(canvas, 1);
    await route.continue();
  }, { times: 1 });
  await page.locator('#cards [data-value="robots"]').click();
  await shows(page, "robots");
  await frames(canvas, 2);
  const replacement = await canvas.screenshot();
  await page.reload();
  await firstFrame(page, "robots");
  expect(replacement.equals(await canvas.screenshot())).toBe(true);
});

test("a turn and a resize repaint the current scene during a slow load", async ({ page }) => {
  const canvas = await paused(page);
  const front = await canvas.screenshot();
  await page.evaluate(() => document.querySelector("hito-people")!.drive({ yaw: 30 }));
  await frames(canvas, 2);
  await page.route("**/parts/*.js", async (route) => {
    await frames(canvas, 3);
    expect(front.equals(await canvas.screenshot())).toBe(true);
    const width = await page.locator("#scene .view").evaluate((box) => {
      box.style.width = `${Math.floor(box.clientWidth / 2)}px`;
      return box.clientWidth;
    });
    await frames(canvas, 4);
    await expect(canvas).toHaveAttribute("width", String(width));
    await route.continue();
  }, { times: 1 });
  await page.locator('#cards [data-value="robots"]').click();
  await shows(page, "robots");
  await frames(canvas, 5);
});

test("a failed load leaves its replacement alone", async ({ page }) => {
  const canvas = await paused(page);
  await page.route("**/parts/*.js", async (route) => {
    await page.locator("#scene").evaluate((node) => {
      node.setAttribute("scene", "person");
      node.setAttribute("seed", "4");
    });
    await shows(page, "person 4");
    await route.abort();
  }, { times: 1 });
  const failed = page.waitForEvent("requestfailed", (request) => request.url().includes("/parts/"));
  await page.locator('#cards [data-value="robots"]').click();
  await failed;
  await frames(canvas, 2);
});

test("a new seed draws at the same view and a reset lasts", async ({ page }) => {
  const canvas = await paused(page);
  const front = await canvas.screenshot();
  await page.evaluate(() => {
    const people = document.querySelector("hito-people")!;
    people.drive({ yaw: 30, zoom: 1.5 });
    people.picture();
    people.resetView();
  });
  await frames(canvas, 2);
  expect(front.equals(await canvas.screenshot())).toBe(true);
  const seed = await page.locator("#scene").getAttribute("seed");
  await page.locator("#others").click();
  await frames(canvas, 3);
  expect(front.equals(await canvas.screenshot())).toBe(false);
  await page.locator("#scene").evaluate((node, seed) => node.setAttribute("seed", seed!), seed);
  await frames(canvas, 4);
  expect(front.equals(await canvas.screenshot())).toBe(true);
});

test("after a pause a turn draws on the first free frame", async ({ page }) => {
  const canvas = await paused(page);
  const frames = await canvas.evaluate(async (node) => {
    document.querySelector("hito-people")!.drive({ yaw: 30 });
    await new Promise(requestAnimationFrame);
    return node.dataset.frames;
  });
  expect(frames).toBe("2");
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
    await frames(canvas, 2);
    await front();
    await frames(canvas, 3);
    const before = await readCounts(page);
    await front();
    await still(page, before);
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
  await expect(page.locator("#scene")).not.toBeInViewport({ timeout: 60_000 });
  await twoFrames(page);
  await still(page, await readCounts(page));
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
