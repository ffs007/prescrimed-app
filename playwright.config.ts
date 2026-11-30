import { defineConfig, devices } from "@playwright/test";

// Config local autocontida. A config anterior importava "lovable-agent-playwright-config",
// pacote que só existia no sandbox do Lovable: não está no lockfile e a versão publicada
// no npm (0.0.0) é um stub vazio — o runner quebrava no import fora do Lovable.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  // Porta dedicada: 8080 costuma estar ocupada por OUTRO projeto na máquina
  // (Aura ID) — reuseExistingServer:true reusaria o server errado. --strictPort
  // garante que o teste nunca roda contra um app que não seja este.
  use: { baseURL: "http://localhost:8093", trace: "retain-on-failure", serviceWorkers: "block" }, // PWA sw.js serviria o HTML cacheado (com o guarda de shell) por cima do teste
  webServer: {
    command: "npm run dev -- --port 8093 --strictPort",
    url: "http://localhost:8093",
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});