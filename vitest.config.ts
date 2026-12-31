import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/*.test.ts"],
    testTimeout: 60_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // the element and its window need a browser: e2e/ covers them
      exclude: ["src/**/*.data.ts", "src/element.ts", "src/stage.ts"],
      reporter: ["text", "html"],
      thresholds: { lines: 97, branches: 92, functions: 96, statements: 97 },
    },
  },
});
