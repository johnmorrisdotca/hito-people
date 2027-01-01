// Takes the picture on every card of the demo, from the built demo: pnpm cards, or pnpm cards <id> <id> for some of them.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { SOFTWARE_GL_ARGS } from "@johnmorrisdotca/kazoku-ui/testing";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { optionsToParams } from "../src/attrs.ts";
import { ITEMS } from "../demo/catalogue.ts";

const root = resolve(import.meta.dirname, "..");
const only = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const CLOSER = { visitors: 2, "moving-walkway": 1.7, "cheering-crowd": 1.7, keepers: 1.4, waders: 2.9, robots: 1.35, attendants: 1.1, swimmers: 1.25, "scuba-diver": 1.3 };
mkdirSync(join(root, "demo", "cards"), { recursive: true });
const browser = await chromium.launch({ args: [...SOFTWARE_GL_ARGS], executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 520 }, reducedMotion: "reduce" });
  await page.route("http://hito-people.test/**", (route) => {
    const file = join(root, "site", new URL(route.request().url()).pathname);
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? "application/octet-stream" });
  });
  for (const { id, options } of ITEMS) {
    if (only.length && !only.includes(id)) continue;
    await page.goto(`http://hito-people.test/embed.html?${optionsToParams({ ...options, noButton: true })}`);
    await page.waitForSelector("hito-people[data-shows]", { timeout: 60_000 });
    // groups come closer, because a card is small
    if (CLOSER[id]) await page.evaluate((zoom) => document.querySelector("hito-people").drive({ zoom }), CLOSER[id]);
    await page.waitForTimeout(300);
    const picture = await page.locator("hito-people").screenshot();
    const small = await sharp(picture).resize(240, 288, { fit: "cover" }).webp({ quality: 74 }).toBuffer();
    writeFileSync(join(root, "demo", "cards", `${id}.webp`), small);
    console.log(id, small.length);
  }
} finally {
  await browser.close();
}
