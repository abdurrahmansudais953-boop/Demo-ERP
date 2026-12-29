import { defineConfig, devices } from "@playwright/test";
import { lingkunganE2e } from "./tests/lingkungan";

// Port dan E2E_DATABASE_URL bisa diganti supaya dua layar dites bersamaan
const PORT = Number(process.env.PORT_E2E || 3100);
// Opsional: pakai Chromium yang sudah terpasang di komputer
const executablePath = process.env.JALUR_CHROMIUM || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, locale: "id-ID", timezoneId: "Asia/Jakarta", launchOptions: { executablePath } },
  projects: [
    { name: "hp", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: {
    // Memakai hasil "npm run build", jadi jalankan build lebih dulu
    command: `npx prisma migrate deploy && npx prisma db seed && npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    env: lingkunganE2e(),
  },
});
