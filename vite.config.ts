import { defineConfig } from "vite";

// `pnpm dev` opens a bare stage for looking at one thing at a time (tools/view.html). The site is built by scripts/site.ts.
export default defineConfig({
  root: "tools",
  publicDir: false,
  server: { host: "127.0.0.1", port: Number(process.env.PORT ?? 9675), strictPort: true },
});
