import { existsSync } from "node:fs";
import { db } from "../src/server/db";
import { isiDataContoh } from "../src/server/demo/isi";

async function utama() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const mulai = Date.now();
  await isiDataContoh(db());
  console.log(`Data contoh selesai diisi dalam ${((Date.now() - mulai) / 1000).toFixed(1)} detik.`);
}

utama()
  .catch((galat: unknown) => {
    console.error(galat instanceof Error ? galat.message : galat);
    process.exitCode = 1;
  })
  .finally(() => db().$disconnect());
