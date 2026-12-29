/** Dipakai Vitest dan Playwright. Database-nya terpisah karena isinya dihapus setiap kali tes berjalan. */
function alamatTes(variabel: string, bawaan: string): string {
  const alamat = process.env[variabel] || bawaan;
  if (!/_(test|e2e)$/.test(new URL(alamat).pathname)) {
    throw new Error(`${variabel} harus menunjuk database yang namanya berakhiran _test atau _e2e.`);
  }
  return alamat;
}

const lingkungan = (alamat: string) => ({
  DATABASE_URL: alamat,
  DATABASE_URL_LANGSUNG: alamat,
  DEMO_MODE: "true",
  SANDI_DEMO: "sandi-khusus-tes",
  KUNCI_ENKRIPSI: Buffer.alloc(32, 7).toString("base64"),
});

export const lingkunganTes = () => lingkungan(alamatTes("TEST_DATABASE_URL", "postgresql://erp:erp@localhost:5432/demo_erp_test"));
export const lingkunganE2e = () => lingkungan(alamatTes("E2E_DATABASE_URL", "postgresql://erp:erp@localhost:5432/demo_erp_e2e"));
