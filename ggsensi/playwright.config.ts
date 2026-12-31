import { defineConfig } from "@playwright/test";
/** Needs `npm run build` first. Runs without any key, so the AI must be reported as off. */
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: 4, timeout: 40_000,
  use: { baseURL: "http://localhost:3100", locale: "pt-BR", viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block", permissions: ["clipboard-read", "clipboard-write"] },
  webServer: { command: "npm run start -- -p 3100", url: "http://localhost:3100", reuseExistingServer: false, env: { XAI_API_KEY: "", GROQ_API_KEY: "", DAILY_GENERATION_LIMIT: "5" } },
});
