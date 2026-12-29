import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

if (existsSync(".env")) process.loadEnvFile(".env");

// Migrasi membutuhkan koneksi langsung, bukan koneksi pooler.
const url = process.env.DATABASE_URL_LANGSUNG || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx --conditions=react-server prisma/seed.ts" },
  ...(url ? { datasource: { url } } : {}),
});
