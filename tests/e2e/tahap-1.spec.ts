import { expect } from "@playwright/test";
import { bukaMenu, masukSebagai, pastikanTidakMelebar, test } from "./bantu";

const TAMPIL: Record<string, string[]> = {
  Pemilik: ["Barang hampir habis", "Tagihan lewat jatuh tempo", "Pesanan menunggu persetujuan", "Opname menunggu persetujuan", "Penjualan bulan ini"],
  Gudang: ["Barang hampir habis", "Pembelian menunggu barang"],
  Penjualan: ["Barang hampir habis", "Penjualan bulan ini", "Pesanan ditahan", "Pesanan perlu dikirim"],
  Keuangan: ["Barang hampir habis", "Tagihan lewat jatuh tempo", "Penjualan bulan ini", "Surat jalan belum ditagih"],
};

for (const [peran, angka] of Object.entries(TAMPIL)) {
  test(`${peran} melihat ringkasan sesuai perannya`, async ({ page }) => {
    await masukSebagai(page, peran);
    await expect(page.locator("main header + div a")).toHaveText(angka.map((a) => new RegExp(a)));
    await pastikanTidakMelebar(page);

    for (const label of angka.filter((a) => a !== "Penjualan bulan ini")) {
      const tautan = page.getByRole("link", { name: new RegExp(label) });
      const nilai = Number((await tautan.innerText()).replace(/\D/g, ""));
      await tautan.click();
      if (label === "Opname menunggu persetujuan") {
        await expect(page.locator("#opname-menunggu tbody tr")).toHaveCount(nilai);
      } else {
        await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Ringkasan");
        await expect(page.locator("tbody tr")).toHaveCount(nilai);
        await page.goto("/");
      }
    }

    await bukaMenu(page);
    await expect(page.getByRole("link", { name: "Pengaturan" })).toHaveCount(peran === "Pemilik" ? 1 : 0);
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/masuk$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/masuk$/);
  });
}

test("penjualan bulan ini sama dengan jumlah semua baris daftarnya", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  const angka = (teks: string) => Number(teks.replace(/\D/g, ""));
  const tautan = page.getByRole("link", { name: /Penjualan bulan ini/ });
  const total = angka(await tautan.locator("span").last().innerText());
  await tautan.click();
  let jumlah = 0;
  for (let halaman = 1; ; halaman++) {
    await page.goto(`/surat-jalan?tampil=bulan-ini&halaman=${halaman}`);
    await expect(page.getByRole("navigation", { name: "Pembagian halaman" })).toBeVisible();
    jumlah += (await page.locator("tbody td:last-child").allInnerTexts()).map(angka).reduce((a, b) => a + b, 0);
    if ((await page.getByRole("link", { name: "Berikutnya" }).count()) === 0) break;
  }
  expect(total).toBeGreaterThan(0);
  expect(jumlah).toBe(total);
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
  await expect(page.getByText("Pengaturan disimpan.")).toBeVisible();
  await pastikanTidakMelebar(page);

  // Permintaan simpan milik Pemilik dikirim ulang dengan sesi Gudang
  const lain = await browser.newContext();
  const halamanLain = await lain.newPage();
  await masukSebagai(halamanLain, "Gudang");
  const kepala = await permintaan.allHeaders();
  const isi = (permintaan.postData() ?? "").replaceAll(/(jatuhTempoHari"\r\n\r\n)\d+/g, "$199");
  expect(isi).toContain("99");
  const jawaban = await lain.request.post("/pengaturan", {
    headers: { "next-action": kepala["next-action"] ?? "", "content-type": kepala["content-type"] ?? "", accept: "text/x-component", origin: new URL(page.url()).origin },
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
