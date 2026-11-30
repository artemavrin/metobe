import { defineConfig } from "vitest/config";

export default defineConfig({
  tsconfig: "tsconfig.json",
  test: { include: ["src/*.test.ts"], testTimeout: 20_000 },
});
