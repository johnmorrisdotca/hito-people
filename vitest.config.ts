import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/*.test.ts"],
    testTimeout: 60_000,
    coverage: { provider: "v8", include: ["src/**/*.ts"], exclude: ["src/**/*.data.ts"], reporter: ["text", "html"], thresholds: { lines: 97, branches: 92, functions: 96, statements: 97 } },
  },
});
