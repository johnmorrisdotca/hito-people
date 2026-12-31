// Builds the demo for GitHub Pages into ./site: the page inside the family's header, tabs and footer, the embed page, and the guides.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDocsSite } from "@johnmorrisdotca/kazoku-ui/docs-site";
import { buildFamilyParts, copyFamilyCss } from "@johnmorrisdotca/kazoku-ui/family-style";
import {
  FAMILY_SCRIPT,
  familyFooter,
  familyHead,
  familyHeader,
  familyMore,
  familyTabPages,
  familyUnreviewed,
  withFamilyTabs,
} from "@johnmorrisdotca/kazoku-ui/family-template";
import { pageCreditsHtml } from "@johnmorrisdotca/kazoku-ui/page-frame";
import { build } from "esbuild";
import { publishThumbnails, thumbnailHead } from "./family-thumbnail.mjs";
import { ITEMS, KIND_FACES, KIND_NAMES, KINDS } from "../demo/catalogue.ts";
import { CREDITS, REPO, TEXTS, WORDS } from "../demo/words.ts";

const ID = "hito-people";
const root = resolve(import.meta.dirname, "..");
const at = (...parts: string[]): string => join(root, ...parts);
const read = (path: string): string => readFileSync(at(path), "utf8");
const pkg = JSON.parse(read("package.json"));
const escaped = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

rmSync(at("site"), { recursive: true, force: true });
mkdirSync(at("site"), { recursive: true });
for (const file of ["demo.css", "embed.css", "favicon.svg", "cards"]) cpSync(at("demo", file), at("site", file), { recursive: true });
publishThumbnails(root, at("site"));

const cards = ITEMS.map(
  ({ id, name }) =>
    `<button type="button" data-value="${id}" aria-pressed="false"><img src="cards/${id}.webp" alt="" width="200" height="240" loading="lazy" /><span class="card-name">${escaped(name[0])}</span></button>`,
).join("");
const kind = (id: string, picture: string, name: string, count: number): string =>
  `<button type="button" class="fam-button" data-kind="${id}" aria-pressed="${id === "all"}">${picture}<span class="kind-name">${escaped(name)}</span><span class="choice-count">${count}</span></button>`;
const kinds = [
  kind("all", '<span class="every" aria-hidden="true">人</span>', WORDS.en.all, ITEMS.length),
  ...KINDS.map((one) =>
    kind(
      one,
      `<img src="cards/${KIND_FACES[one]}.webp" alt="" width="38" height="46" />`,
      KIND_NAMES[one][0],
      ITEMS.filter((item) => item.kind === one).length,
    ),
  ),
].join("");

const head = familyHead({ id: ID, title: `${TEXTS.name}: ${TEXTS.what}`, description: TEXTS.description });
const page = withFamilyTabs(
  read("demo/index.html").replace("<!--tab:use-->", () => `<!--tab:more-->\n${familyMore({ id: ID })}\n<!--tab:use-->`),
  {
    id: ID,
    own: [{ id: "sources", en: WORDS.en.sourcesTab, ja: WORDS.ja.sourcesTab }],
    docs: "docs/index.html",
    paths: true,
  },
)
  .replace("<!--family:head-->", () => `${head}\n    ${thumbnailHead(pkg)}`)
  .replace("<!--family:header-->", () => familyHeader({ id: ID, links: [{ href: "docs/", say: "guides", group: "resources" }], current: "index.html" }))
  .replace("<!--frame:credits-->", () => pageCreditsHtml(CREDITS, { href: `${REPO}/blob/main/NOTICE.md` }))
  .replace("<!--family:unreviewed-->", () => familyUnreviewed({ id: ID }))
  .replace("<!--family:footer-->", () => familyFooter({ id: ID, credits: CREDITS.en, creditsJa: CREDITS.ja }))
  .replace("<!--family:script-->", () => `<script>${FAMILY_SCRIPT}</script>`)
  .replace("{{CARDS}}", () => cards)
  .replace("{{KINDS}}", () => kinds)
  .replaceAll("{{REPO}}", REPO);
writeFileSync(at("site/index.html"), page);
const publish = (path: string, html: string): void => {
  mkdirSync(at("site", path), { recursive: true });
  writeFileSync(at("site", path, "index.html"), html);
};
for (const { path, html } of familyTabPages(page)) publish(path, html);
for (const { id, name } of ITEMS) {
  const own = page
    .replace('<base href="./" />', '<base href="../" />')
    .replace("<title>", () => `<title>${escaped(name[0])} · `)
    .replace(/<meta property="og:title" content="/, (start) => `${start}${escaped(name[0])} · `);
  publish(id, own);
}
writeFileSync(
  at("site/embed.html"),
  read("demo/embed.html").replace("<!--frame:credits-->", () => pageCreditsHtml(CREDITS, { embed: true, href: REPO })),
);

await build({
  entryPoints: [at("demo/demo.ts"), at("demo/embed.ts")],
  bundle: true,
  splitting: true,
  format: "esm",
  minify: true,
  outdir: at("site"),
  chunkNames: "parts/[name]-[hash]",
  logLevel: "silent",
});
await buildFamilyParts(at("site"), root);
copyFamilyCss(at("site"));
if (!process.argv.includes("--no-docs")) await buildDocsSite({ root, out: at("site"), log: () => undefined });
console.log("site built");
