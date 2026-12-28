import { defineConfig } from "vitest/config";
import { offline } from "./tools/offline.ts";

export default defineConfig({
  // Adresses relatives : le même dossier dist/ sert GitHub Pages (/Ginette/) et l'application iPhone (ginette://app/).
  base: "./",
  build: { target: "safari16.4", assetsInlineLimit: 0 },
  worker: { format: "es" },
  plugins: [offline()],
  test: { include: ["tests/**/*.test.ts"], testTimeout: 120_000, hookTimeout: 60_000 },
});
