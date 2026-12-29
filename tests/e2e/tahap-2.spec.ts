import { expect, type Page } from "@playwright/test";
import { masukSebagai, pastikanTidakMelebar, test } from "./bantu";

const stokSekarang = async (page: Page) => Number((await page.locator("#judul-stok + p span").first().innerText()).replace(/\D/g, ""));

async function bukaBarang(page: Page, kata: string) {
  await page.goto("/barang");
  await page.getByLabel("Cari nama atau kode").fill(kata);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody a").click();
  await expect(page.getByRole("heading", { name: "Kartu stok" })).toBeVisible();
}

async function catat(page: Page, jumlah: number, alasan: string) {
  await page.getByRole("link", { name: "Catat pergerakan" }).click();
  await page.getByRole("group", { name: "Jenis" }).getByText("Keluar", { exact: true }).click();
  await page.getByLabel(/^Jumlah/).fill(String(jumlah));
  await page.getByLabel("Alasan").fill(alasan);
  await page.getByRole("button", { name: "Catat pergerakan" }).click();
}

test("Gudang mencatat barang keluar, kartu stok berubah, lalu dibatalkan", async ({ page }) => {
  await masukSebagai(page, "Gudang");
  await bukaBarang(page, "KSM-001");
  const awal = await stokSekarang(page);

  await catat(page, 3, "Dipakai di bengkel");
  await expect(page.getByText(/^KL-\d{4}-\d{4} tercatat\./)).toBeVisible();
  expect(await stokSekarang(page)).toBe(awal - 3);
  const pertama = page.locator("#kartu tbody tr").first();
  await expect(pertama).toContainText("Barang keluar");
  await expect(pertama).toContainText("Bagas Wirayuda");
  await expect(pertama).toContainText((awal - 3).toLocaleString("id-ID"));
  await pastikanTidakMelebar(page);

  await page.getByRole("link", { name: "Lihat catatannya" }).click();
  await page.getByRole("button", { name: "Batalkan catatan" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Batalkan catatan" }).click();
  await expect(dialog.getByLabel("Alasan pembatalan")).toBeFocused();
  await dialog.getByLabel("Alasan pembatalan").fill("Salah hitung");
  await dialog.getByRole("button", { name: "Batalkan catatan" }).click();
  await expect(page.getByText("Sudah dibatalkan")).toBeVisible();
  await expect(page.getByRole("button", { name: "Batalkan catatan" })).toHaveCount(0);
  await bukaBarang(page, "KSM-001");
  expect(await stokSekarang(page)).toBe(awal);
});

test("jumlah melebihi stok ditolak tanpa menghapus isian", async ({ page }) => {
  await masukSebagai(page, "Gudang");
  await bukaBarang(page, "PKL-005");
  const awal = await stokSekarang(page);
  await catat(page, 9999, "Mencoba");
  const jumlah = page.getByLabel(/^Jumlah/);
  await expect(page.locator("form [role=alert]")).toContainText("Yang bisa diambil");
  await expect(jumlah).toBeFocused();
  await expect(jumlah).toHaveValue("9999");
  await expect(page.getByLabel("Alasan")).toHaveValue("Mencoba");
  await bukaBarang(page, "PKL-005");
  expect(await stokSekarang(page)).toBe(awal);
});

for (const peran of ["Penjualan", "Keuangan"]) {
  test(`${peran} bisa melihat stok tetapi tidak bisa mencatat`, async ({ page }) => {
    await masukSebagai(page, peran);
    await bukaBarang(page, "BRG-001");
    await expect(page.getByRole("link", { name: /Catat pergerakan|Ubah barang/ })).toHaveCount(0);
    await page.goto("/pergerakan/catat");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Halaman ini tidak terbuka untuk peran Anda");
  });
}

test("permintaan catat stok milik Gudang ditolak server bila dikirim Penjualan", async ({ page, browser }) => {
  await masukSebagai(page, "Gudang");
  await bukaBarang(page, "KSM-002");
  const alamat = page.url().split("?")[0] as string;
  const [permintaan] = await Promise.all([page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/pergerakan/catat")), catat(page, 1, "Untuk tes")]);
  await expect(page.getByText(/tercatat\./)).toBeVisible();
  const sesudah = await stokSekarang(page);

  const lain = await browser.newContext();
  const halamanLain = await lain.newPage();
  await masukSebagai(halamanLain, "Penjualan");
  const kepala = await permintaan.allHeaders();
  const jawaban = await lain.request.post("/pergerakan/catat", {
    headers: { "next-action": kepala["next-action"] ?? "", "content-type": kepala["content-type"] ?? "", accept: "text/x-component", origin: new URL(page.url()).origin },
    data: permintaan.postData() ?? "",
    maxRedirects: 0,
  });
  expect(await jawaban.text()).toContain("Peran Anda tidak boleh melakukan tindakan ini.");
  await halamanLain.goto(alamat);
  expect(await stokSekarang(halamanLain)).toBe(sesudah);
  await lain.close();
});

test("Gudang tidak melihat harga beli dan nilai persediaan", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  await bukaBarang(page, "BRG-001");
  await expect(page.getByText("Harga pokok rata-rata")).toBeVisible();
  const alamat = page.url();
  await page.context().clearCookies();
  await masukSebagai(page, "Gudang");
  for (const tujuan of [alamat, "/gudang"]) {
    const jawaban = await page.goto(tujuan);
    expect(await jawaban?.text()).not.toMatch(/harga pokok|nilai persediaan|hargaPokok/i);
  }
  await page.goto("/barang/baru");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Halaman ini tidak terbuka untuk peran Anda");
});

test("Pemilik menambah barang dan mengubahnya", async ({ page }, info) => {
  const kode = `UJI-${info.project.name}-${Date.now() % 1e6}`.toUpperCase();
  await masukSebagai(page, "Pemilik");
  await page.goto("/barang/baru");
  await page.getByRole("button", { name: "Tambah barang" }).click();
  await expect(page.getByLabel("Nama barang")).toBeFocused();
  await page.getByLabel("Nama barang").fill("Barang uji layar");
  await page.getByLabel("Kode").fill(kode);
  await page.getByLabel("Kategori").fill("Bahan habis pakai");
  await page.getByLabel("Stok minimum").fill("5");
  await page.getByLabel("Harga beli (Rp)").fill("10.000");
  await page.getByLabel("Harga jual (Rp)").fill("12.500");
  await page.getByRole("button", { name: "Tambah barang" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Barang uji layar");
  await expect(page.getByText("Belum ada pergerakan.")).toBeVisible();
  await page.getByRole("link", { name: "Ubah barang" }).click();
  await page.getByLabel("Harga jual (Rp)").fill("13.000");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Rp13.000")).toBeVisible();
});

test("saringan, halaman, dan pintasan cari", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  await page.goto("/barang");
  await page.getByRole("link", { name: "Berikutnya" }).click();
  await expect(page.getByText(/^21 sampai 40 dari/)).toBeVisible();
  await page.keyboard.press("/");
  await expect(page.getByLabel("Cari nama atau kode")).toBeFocused();
  await page.keyboard.type("bear");
  await expect(page).toHaveURL(/q=bear$/);
  await expect(page.getByLabel("Cari nama atau kode")).toBeFocused();
  await page.keyboard.type(" tidak ada");
  await expect(page.getByLabel("Cari nama atau kode")).toHaveValue("bear tidak ada");
  await expect(page.getByText("Tidak ada barang yang cocok")).toBeVisible();
  await page.getByRole("button", { name: "Hapus saringan" }).click();
  await expect(page.getByText(/^1 sampai 20 dari/)).toBeVisible();
  await expect(page.getByLabel("Cari nama atau kode")).toHaveValue("");
});

test("semua halaman stok muat di layar tanpa menggeser ke samping", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  for (const alamat of ["/barang", "/pergerakan", "/gudang", "/pergerakan/catat", "/barang/baru"]) {
    await page.goto(alamat);
    await pastikanTidakMelebar(page);
  }
});
