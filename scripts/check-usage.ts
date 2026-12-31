// Every way of using the package that the guides show, run against the package as npm packs it from this checkout. Each page of examples/ is built or opened in
// one headless browser, which must draw the people, and the guides must hold the files' text, word for word. Pages are served from memory, so no port is opened.
// `pnpm test:usage`, or `node scripts/check-usage.ts vue cdn` for some of them, after `pnpm site`.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { acquireBrowserLock, SOFTWARE_GL_ARGS } from "@johnmorrisdotca/kazoku-ui/testing";
import { chromium, type Page } from "@playwright/test";
import { build as esbuild } from "esbuild";
import { build, type PluginOption } from "vite";

const root = resolve(import.meta.dirname, "..");
const usage = join(root, ".usage");
const examples = join(usage, "examples");
const installed = join(usage, "node_modules", "@johnmorrisdotca", "hito-people");
const only = process.argv.slice(2);
const must = (ok: unknown, say: string): void => {
  if (!ok) throw new Error(say);
};
const step = async (name: string, run: () => Promise<void> | void): Promise<void> => {
  if (only.length && !only.includes(name)) return;
  await run();
  console.log(`ok   ${name}`);
};

rmSync(usage, { recursive: true, force: true });
mkdirSync(installed, { recursive: true });
execFileSync("npm", ["pack", "--ignore-scripts", "--pack-destination", usage], { cwd: root, stdio: "pipe" });
execFileSync("tar", ["-xzf", join(usage, readdirSync(usage).find((name) => name.endsWith(".tgz"))!), "--strip-components=1", "-C", installed]);
writeFileSync(join(usage, "package.json"), '{"private":true,"type":"module"}');
cpSync(join(root, "examples"), examples, { recursive: true });

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const lock = await acquireBrowserLock();
const browser = await chromium.launch({ args: [...SOFTWARE_GL_ARGS] });

/** One example page, with the CDN and the demo site answered from this checkout. */
async function open(folder: string, ready: (page: Page) => Promise<unknown>): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 700, height: 600 }, reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const { host, pathname } = new URL(route.request().url());
    const [, name, path] = /^\/npm\/(three|@johnmorrisdotca\/hito-people)@[^/]+\/(.+)$/.exec(pathname) ?? [];
    let file = "";
    if (host === "example.test") file = join(folder, pathname);
    else if (host === "cdn.jsdelivr.net" && name) file = join(name === "three" ? join(root, "node_modules", "three") : installed, path);
    else if (host === "johnmorrisdotca.github.io") file = join(root, "site", pathname.replace("/hito-people/", ""));
    if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: "not found" });
    return route.fulfill({
      body: readFileSync(file),
      headers: { "access-control-allow-origin": "*", "content-type": TYPES[extname(file)] ?? "application/octet-stream" },
    });
  });
  try {
    await page.goto("https://example.test/");
    await ready(page);
  } catch (error) {
    throw new Error(`the page in ${folder} drew nothing${errors.length ? `: ${errors.join("; ")}` : ""}`, { cause: error });
  }
  must(!errors.length, `the page in ${folder} failed: ${errors.join("; ")}`);
  await page.close();
}
const sees = (scene: string) => (page: Page) => page.locator(`hito-people[data-shows^="${scene}"]`).waitFor({ timeout: 60_000 });
const built = async (name: string, plugins: PluginOption[] = []): Promise<string> => {
  const outDir = join(usage, "out", name);
  await build({
    configFile: false,
    root: join(examples, name),
    base: "./",
    plugins,
    logLevel: "error",
    build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  });
  return outDir;
};

try {
  await step("node", () => {
    const text = execFileSync(process.execPath, [join(examples, "node", "names.mjs")], { encoding: "utf8" });
    must(text.includes("walk · Walking · 歩く"), "the node example does not list the poses");
  });
  await step("typescript", () => {
    execFileSync(
      join(root, "node_modules", ".bin", "tsc"),
      [
        "--noEmit",
        "--strict",
        "--target",
        "es2022",
        "--module",
        "esnext",
        "--moduleResolution",
        "bundler",
        "--skipLibCheck",
        "--lib",
        "es2022,dom",
        join(examples, "typescript", "index.ts"),
      ],
      { cwd: usage, stdio: "inherit" },
    );
  });
  await step("cdn", () => open(join(examples, "cdn"), sees("visitors")));
  await step("iframe", () =>
    open(join(examples, "iframe"), (page) => page.frameLocator("iframe").locator('hito-people[data-shows="diver 2"]').waitFor({ timeout: 60_000 })),
  );
  await step("three", async () =>
    open(await built("three"), async (page) => {
      let size = 0;
      for (let tries = 0; tries < 40 && size < 9000; tries++) {
        await page.waitForTimeout(250);
        size = (await page.locator("#scene").screenshot()).length;
      }
      must(size >= 9000, "the canvas stayed empty");
    }),
  );
  await step("vite", async () => open(await built("vite"), sees("crowd")));
  await step("webpack", async () => {
    const { default: webpack } = await import("webpack");
    const dir = join(examples, "webpack");
    const out = join(usage, "out", "webpack");
    const config = (await import(pathToFileURL(join(dir, "webpack.config.mjs")).href)).default;
    const stats = await new Promise<import("webpack").Stats>((done, fail) => {
      webpack({ ...config, context: dir, performance: false, output: { ...config.output, path: out } }, (error, result) =>
        result ? done(result) : fail(error),
      );
    });
    must(!stats.hasErrors(), stats.toString({ errors: true }));
    writeFileSync(join(out, "index.html"), '<!doctype html><title>webpack</title><body><script src="main.js"></script></body>');
    await open(out, sees("swimmers"));
  });
  await step("react", async () => open(await built("react"), sees("person")));
  await step("vue", async () =>
    open(await built("vue", (await import(pathToFileURL(join(examples, "vue", "vite.config.js")).href)).default.plugins), sees("swimmers")),
  );
  await step("svelte", async () => open(await built("svelte", [(await import("@sveltejs/vite-plugin-svelte")).svelte({ configFile: false })]), sees("belt")));
  await step("angular", async () => {
    const dir = join(examples, "angular");
    const out = join(usage, "out", "angular");
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { target: "ES2022", module: "esnext", experimentalDecorators: true, useDefineForClassFields: false } }),
    );
    await esbuild({
      entryPoints: [join(dir, "main.ts")],
      outdir: out,
      bundle: true,
      splitting: true,
      format: "esm",
      tsconfig: join(dir, "tsconfig.json"),
      absWorkingDir: root,
      logLevel: "silent",
      minify: true,
    });
    cpSync(join(dir, "index.html"), join(out, "index.html"));
    await open(out, sees("keepers"));
  });
} finally {
  await browser.close();
  lock.release();
}

// The guides show these files as they are.
const GUIDES: Record<string, string> = {
  cdn: "from-a-cdn",
  iframe: "in-an-iframe",
  node: "pages-and-bundlers",
  typescript: "pages-and-bundlers",
  three: "getting-started",
  vite: "pages-and-bundlers",
  webpack: "pages-and-bundlers",
  react: "with-react",
  vue: "with-vue",
  svelte: "with-svelte",
  angular: "with-angular",
};
const inside = (folder: string): string[] =>
  readdirSync(join(root, "examples", folder), { withFileTypes: true }).flatMap((one) =>
    one.isDirectory() ? inside(join(folder, one.name)) : [join(folder, one.name)],
  );
const missing: string[] = [];
for (const file of inside("")) {
  const code = readFileSync(join(root, "examples", file), "utf8").trim();
  for (const place of ["docs/guides", "docs/guides/ja"]) {
    const guide = `${place}/${GUIDES[file.split("/")[0]]}.md`;
    if (!readFileSync(join(root, guide), "utf8").includes(code)) missing.push(`${guide} does not show examples/${file} word for word`);
  }
}
must(!missing.length, missing.join("\n"));
rmSync(usage, { recursive: true, force: true });
