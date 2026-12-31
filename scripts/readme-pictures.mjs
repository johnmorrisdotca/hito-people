// The README's pictures and the family's thumbnails, taken from the built demo: pnpm pictures.
import { takePictures } from "./readme-pictures-lib.mjs";

const drawn = async (page) => {
  await page.waitForSelector("#scene[data-shows]", { timeout: 90_000 });
  await page.waitForTimeout(500);
};
// groups come closer: a picture in a README is small
const closer =
  (zoom, more = {}) =>
  async (page) => {
    await drawn(page);
    await page.evaluate((view) => document.querySelector("#scene").drive(view), { zoom, ...more });
    await page.waitForTimeout(500);
  };
const scene = (subject, id, prepare = drawn, views = ["desk"]) => ({ subject, views, url: `/${id}/?lang=en`, prepare, target: "#scene" });
const figure = async (page) => {
  await page.waitForSelector("hito-people[data-shows]", { timeout: 90_000 });
  await page.waitForTimeout(500);
};

await takePictures({
  only: process.argv.length > 2 ? process.argv.slice(2) : undefined,
  shots: [
    {
      subject: "hero",
      views: ["desk", "phone"],
      url: "/visitors/?lang=en",
      height: 1000,
      prepare: async (page, { view }) => {
        await drawn(page);
        if (view === "phone") await page.evaluate(() => scrollTo(0, document.querySelector("#kind").getBoundingClientRect().top + scrollY - 12));
        await page.waitForTimeout(400);
      },
    },
    scene("crowd", "cheering-crowd", closer(1.5)),
    scene("crew", "garden-uniform", closer(1.5)),
    scene("child", "child", closer(1.8, { panY: 0 })),
    scene("diver", "scuba-diver", closer(1.3)),
    scene("keepers", "keepers", closer(1.3)),
    scene("robots", "robots", closer(1.2)),
    { subject: "embed", views: ["desk"], url: "/use/?lang=en", ready: "#panel", target: "#panel" },
  ],
  thumbnail: {
    url: "/embed.html?scene=visitors&seed=14&background=none&paused&no-button",
    target: "hito-people",
    label: "Hito People 人",
    prepare: figure,
    icon: { url: "/embed.html?scene=person&pose=stand&seed=5&background=none&paused&no-button", target: "hito-people" },
  },
});
