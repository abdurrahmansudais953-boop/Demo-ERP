import { expect, type Page, test as dasar } from "@playwright/test";

const test = dasar.extend<{ tanpaGalat: void }>({
  tanpaGalat: [
    async ({ page }, pakai) => {
      const galat: string[] = [];
      page.on("console", (m) => m.type() === "error" && galat.push(m.text()));
      page.on("pageerror", (e) => galat.push(e.message));
      await pakai();
      expect(galat).toEqual([]);
    },
    { auto: true },
  ],
});

async function masukSebagai(page: Page, peran: string) {
  await page.goto("/masuk");
  await page.getByRole("button", { name: new RegExp(`^${peran}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ringkasan" })).toBeVisible();
}

async function pastikanTidakMelebar(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}

async function bukaMenu(page: Page) {
  const tombol = page.getByRole("button", { name: "Menu", exact: true });
  if (await tombol.isVisible()) await tombol.click();
}

const TAMPIL: Record<string, string[]> = {
  Pemilik: ["Barang hampir habis", "Tagihan lewat jatuh tempo", "Pesanan menunggu persetujuan", "Opname menunggu persetujuan", "Penjualan bulan ini"],
  Gudang: ["Barang hampir habis"],
  Penjualan: ["Barang hampir habis", "Penjualan bulan ini"],
  Keuangan: ["Barang hampir habis", "Tagihan lewat jatuh tempo", "Penjualan bulan ini"],
};

for (const [peran, angka] of Object.entries(TAMPIL)) {
  test(`${peran} melihat ringkasan sesuai perannya`, async ({ page }) => {
    await masukSebagai(page, peran);
    await expect(page.locator("main a[href^='#']")).toHaveText(angka.map((a) => new RegExp(a)));
    await pastikanTidakMelebar(page);

    for (const label of angka.filter((a) => a !== "Penjualan bulan ini")) {
      const tautan = page.getByRole("link", { name: new RegExp(label) });
      const nilai = Number((await tautan.innerText()).replace(/\D/g, ""));
      await tautan.click();
      const tujuan = new URL(page.url()).hash;
      await expect(page.locator(`${tujuan} tbody tr`)).toHaveCount(nilai);
    }

    await bukaMenu(page);
    await expect(page.getByRole("link", { name: "Pengaturan" })).toHaveCount(peran === "Pemilik" ? 1 : 0);
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/masuk$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/masuk$/);
  });
}

test("penjualan bulan ini sama dengan jumlah baris tabelnya", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  const angka = (teks: string) => Number(teks.replace(/\D/g, ""));
  const total = angka(await page.locator("a[href='#penjualan-bulan-ini'] span").last().innerText());
  const sel = await page.locator("#penjualan-bulan-ini tbody td:last-child").allInnerTexts();
  expect(sel.length).toBeGreaterThan(0);
  expect(sel.map(angka).reduce((a, b) => a + b, 0)).toBe(total);
});

test("cookie sesi terlindungi dan pita demo tampil", async ({ page, context }) => {
  await masukSebagai(page, "Gudang");
  await expect(page.getByText("Demo, semua data contoh")).toBeVisible();
  const sesi = (await context.cookies()).find((c) => c.name === "sesi");
  expect(sesi).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
});

test("peran lain tidak bisa membuka atau menyimpan Pengaturan", async ({ page, browser }) => {
  await masukSebagai(page, "Pemilik");
  await page.goto("/pengaturan");
  const tempo = page.getByLabel("Jatuh tempo bawaan (hari)");
  const baru = (await tempo.inputValue()) === "45" ? "30" : "45";
  await tempo.fill(baru);
  const [permintaan] = await Promise.all([
    page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith("/pengaturan")),
    page.getByRole("button", { name: "Simpan pengaturan" }).click(),
  ]);
  await expect(page.getByRole("status")).toHaveText("Pengaturan disimpan.");
  await pastikanTidakMelebar(page);

  // Permintaan simpan milik Pemilik dikirim ulang dengan sesi Gudang
  const lain = await browser.newContext();
  const halamanLain = await lain.newPage();
  await masukSebagai(halamanLain, "Gudang");
  const kepala = await permintaan.allHeaders();
  const isi = (permintaan.postData() ?? "").replaceAll(/(jatuhTempoHari"\r\n\r\n)\d+/g, "$199");
  expect(isi).toContain("99");
  const jawaban = await lain.request.post("/pengaturan", {
    headers: { "next-action": kepala["next-action"] ?? "", "content-type": kepala["content-type"] ?? "", accept: "text/x-component", origin: "http://localhost:3100" },
    data: isi,
    maxRedirects: 0,
  });
  expect(await jawaban.text()).toContain("Peran Anda tidak boleh melakukan tindakan ini.");
  await halamanLain.goto("/pengaturan");
  await expect(halamanLain.getByRole("heading", { level: 1 })).toHaveText("Halaman ini tidak terbuka untuk peran Anda");
  await lain.close();

  await page.reload();
  await expect(tempo).toHaveValue(baru);
});

test("isian salah ditunjukkan di kolomnya dan tidak hilang", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  await page.goto("/pengaturan");
  const tarif = page.getByLabel("Tarif pajak (%)");
  await tarif.fill("abc");
  await page.getByRole("button", { name: "Simpan pengaturan" }).click();
  await expect(tarif).toHaveAccessibleDescription(/Isi angka, contoh 11/);
  await expect(tarif).toHaveValue("abc");
});

test("login dengan kata sandi, lalu terkunci setelah 5 kali gagal", async ({ page }, info) => {
  const kirim = async (nama: string, sandi: string) => {
    await page.getByLabel("Nama pengguna").fill(nama);
    await page.getByLabel("Kata sandi").fill(sandi);
    await page.getByLabel("Kata sandi").press("Enter");
  };
  const pesan = page.locator("form [role=alert]");
  await page.goto("/masuk");
  const nama = `tidak-ada-${info.project.name}-${Date.now()}`;
  for (let i = 0; i < 4; i++) {
    const jawaban = page.waitForResponse((r) => r.request().method() === "POST");
    await kirim(nama, "salah");
    await jawaban;
    await expect(pesan).toHaveText("Nama pengguna atau kata sandi salah.");
  }
  await kirim(nama, "salah");
  await expect(pesan).toHaveText("Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.");

  await kirim("keuangan", "sandi-khusus-tes");
  await expect(page.getByRole("heading", { level: 1, name: "Ringkasan" })).toBeVisible();
});
