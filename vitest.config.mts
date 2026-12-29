import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { lingkunganTes } from "./tests/lingkungan";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/kosong.ts", import.meta.url)),
    },
  },
  test: {
    globalSetup: ["tests/siapkan-db.ts"],
    include: ["tests/unit/**/*.test.ts", "tests/db/**/*.test.ts"],
    env: lingkunganTes(),
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
