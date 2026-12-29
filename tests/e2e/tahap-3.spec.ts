import { expect, type Page } from "@playwright/test";
import { masukSebagai, pastikanTidakMelebar, test } from "./bantu";

const judul = (page: Page) => page.getByRole("heading", { level: 1 });

async function stok(page: Page, id: string) {
  await page.goto(`/barang/${id}`);
  return Number((await page.locator("#judul-stok + p span").first().innerText()).replace(/\D/g, ""));
}

async function idBarang(page: Page, kode: string) {
  await page.goto(`/barang?q=${kode}`);
  return (await page.locator("tbody a").first().getAttribute("href"))?.split("/")[2] as string;
}

async function isiBaris(page: Page, ke: number, barangId: string, jumlah: number) {
  const baris = page.getByRole("group", { name: `Baris ${ke}` });
  await baris.getByLabel("Barang").selectOption(barangId);
  await baris.getByLabel("Jumlah").fill(String(jumlah));
}

async function ganti(page: Page, peran: string) {
  await page.context().clearCookies();
  await masukSebagai(page, peran);
}

async function batalkan(page: Page, tombol: string) {
  await page.getByRole("button", { name: tombol }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Alasan/).fill("Untuk tes");
  await dialog.getByRole("button", { name: tombol }).click();
  await expect(dialog).toBeHidden();
}

test("penawaran jadi pesanan, surat jalan mengurangi stok, lalu ditagih", async ({ page }) => {
  await masukSebagai(page, "Penjualan");
  const barang = await idBarang(page, "KSM-003");
  const awal = await stok(page, barang);

  await page.goto("/penawaran");
  await page.getByRole("link", { name: "Buat penawaran" }).click();
  await page.getByRole("button", { name: "Simpan penawaran" }).click();
  await expect(page.getByLabel("Pelanggan")).toBeFocused();
  await page.getByLabel("Pelanggan").selectOption("pelanggan-05");
  await isiBaris(page, 1, barang, 3);
  await page.getByRole("button", { name: "Simpan penawaran" }).click();
  await expect(judul(page)).toHaveText(/^Penawaran PW-/);
  await expect(page.getByRole("link", { name: "Buka di WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/628000000\d{4}\?text=/);
  await pastikanTidakMelebar(page);

  await page.getByRole("link", { name: "Jadikan pesanan" }).click();
  await page.getByRole("button", { name: "Simpan pesanan" }).click();
  await expect(judul(page)).toHaveText(/^Pesanan PJ-/);
  await expect(page.getByText("Siap dikirim")).toBeVisible();
  await pastikanTidakMelebar(page);
  const pesanan = page.url();
  expect(await stok(page, barang)).toBe(awal);

  await page.goto(pesanan);
  await page.getByRole("link", { name: "Buat surat jalan" }).click();
  await page.getByLabel(/^Dikirim/).fill("2");
  await pastikanTidakMelebar(page);
  await page.getByRole("button", { name: "Sahkan surat jalan" }).click();
  await expect(judul(page)).toHaveText(/^Surat jalan SJ-/);
  await expect(page.getByText("Stok sudah berkurang")).toBeVisible();
  await expect(page.getByRole("button", { name: "Buat tagihan" })).toHaveCount(0);
  await pastikanTidakMelebar(page);
  const suratJalan = page.url();
  const nomor = (await judul(page).innerText()).replace("Surat jalan ", "");
  expect(await stok(page, barang)).toBe(awal - 2);
  const catatan = page.locator("#kartu tbody tr").first();
  await expect(catatan).toContainText("Surat jalan");
  await expect(catatan).toContainText("Laras Anindya");
  await page.goto(pesanan);
  await expect(page.getByText("Dikirim sebagian")).toBeVisible();

  await ganti(page, "Keuangan");
  await page.goto(suratJalan);
  await page.getByRole("button", { name: "Buat tagihan" }).click();
  await expect(judul(page)).toHaveText(/^Tagihan TG-/);
  await expect(page.getByRole("navigation", { name: "Jejak dokumen" })).toContainText(nomor);
  await pastikanTidakMelebar(page);
  await batalkan(page, "Batalkan tagihan");
  await expect(page.getByText("Sudah dibatalkan")).toBeVisible();

  await ganti(page, "Penjualan");
  await page.goto(suratJalan);
  await batalkan(page, "Batalkan surat jalan");
  await expect(page.getByText("Sudah dibatalkan")).toBeVisible();
  expect(await stok(page, barang)).toBe(awal);
  await page.goto(pesanan);
  await batalkan(page, "Batalkan pesanan");
  await expect(page.getByText("Pesanan dibatalkan")).toBeVisible();
});

test("pesanan yang stoknya kurang ditahan dengan alasan yang terlihat", async ({ page }) => {
  await masukSebagai(page, "Penjualan");
  const barang = await idBarang(page, "PKL-006");
  await page.goto("/pesanan/baru");
  await page.getByLabel("Pelanggan").selectOption("pelanggan-06");
  await isiBaris(page, 1, barang, 9000);
  await expect(page.getByText("Pesanan akan ditahan.")).toBeVisible();
  await page.getByRole("button", { name: "Tambah barang lain" }).click();
  const kedua = page.getByRole("group", { name: "Baris 2" });
  await expect(kedua.getByLabel("Barang")).toBeFocused();
  for (const [kolom, lebar] of [["Barang", 220], ["Jumlah", 70], [/^Harga/, 120]] as const) {
    expect((await kedua.getByLabel(kolom).boundingBox())?.width, String(kolom)).toBeGreaterThan(lebar);
  }
  await pastikanTidakMelebar(page);
  await kedua.getByRole("button", { name: "Hapus baris 2" }).click();
  await page.getByRole("button", { name: "Simpan pesanan" }).click();
  await expect(page.getByText("Pesanan ditahan", { exact: true })).toBeVisible();
  await expect(page.getByText(/diminta 9\.000, tersedia/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Buat surat jalan" })).toHaveCount(0);
  await page.getByRole("button", { name: "Periksa stok lagi" }).click();
  await expect(page.getByText("Stok masih belum cukup. Pesanan tetap ditahan.")).toBeVisible();
  await batalkan(page, "Batalkan pesanan");
});

test("pembelian di atas batas disetujui Pemilik, lalu diterima Gudang sebagian", async ({ page }) => {
  await masukSebagai(page, "Keuangan");
  const barang = await idBarang(page, "LST-010");
  const awal = await stok(page, barang);
  await page.goto("/pembelian/baru");
  await page.getByLabel("Pemasok").selectOption("pemasok-05");
  await isiBaris(page, 1, barang, 8);
  await expect(page.getByText(/menunggu persetujuan Pemilik dulu/)).toBeVisible();
  await page.getByRole("button", { name: "Ajukan pesanan" }).click();
  await expect(judul(page)).toHaveText(/^Pembelian PB-/);
  await expect(page.getByRole("button", { name: "Setujui pesanan" })).toHaveCount(0);
  await pastikanTidakMelebar(page);
  const pembelian = page.url();

  await ganti(page, "Gudang");
  await page.goto(pembelian);
  await expect(page.getByText("tidak ditemukan", { exact: false }).first()).toBeVisible();

  await ganti(page, "Pemilik");
  await page.goto(pembelian);
  await page.getByRole("button", { name: "Setujui pesanan" }).click();
  await expect(page.getByText("Menunggu barang")).toBeVisible();

  await ganti(page, "Gudang");
  const jawaban = await page.goto(pembelian);
  expect(await jawaban?.text()).not.toMatch(/Rp\d|harga|1845000/i);
  await page.getByRole("link", { name: "Terima barang" }).click();
  await page.getByLabel(/^Diterima/).fill("5");
  await pastikanTidakMelebar(page);
  await page.getByRole("button", { name: "Catat penerimaan" }).click();
  await expect(page.getByText("Diterima sebagian")).toBeVisible();
  expect(await stok(page, barang)).toBe(awal + 5);

  await page.goto(pembelian);
  await batalkan(page, "Batalkan penerimaan");
  await expect(page.getByText("Dibatalkan. Untuk tes")).toBeVisible();
  expect(await stok(page, barang)).toBe(awal);
});

const TERLARANG: Record<string, string[]> = {
  Gudang: ["/penawaran", "/pesanan", "/surat-jalan", "/tagihan", "/pelanggan", "/pemasok", "/pembelian/baru", "/pesanan/baru"],
  Penjualan: ["/tagihan", "/tagihan/tagihan-1", "/pembelian", "/pemasok", "/pembelian/baru"],
  Keuangan: ["/pesanan/baru", "/penawaran/baru", "/pelanggan/baru", "/pembelian/pesanan-beli-1/terima"],
};
for (const [peran, alamat] of Object.entries(TERLARANG)) {
  test(`${peran} ditolak server di halaman yang bukan bagiannya`, async ({ page }) => {
    await masukSebagai(page, peran);
    for (const a of alamat) {
      await page.goto(a);
      await expect(judul(page), a).toHaveText("Halaman ini tidak terbuka untuk peran Anda");
    }
  });
}

test("permintaan setuju milik Pemilik ditolak bila dikirim Keuangan", async ({ page, browser }) => {
  await masukSebagai(page, "Keuangan");
  const barang = await idBarang(page, "LST-010");
  const buat = async () => {
    await page.goto("/pembelian/baru");
    await page.getByLabel("Pemasok").selectOption("pemasok-05");
    await isiBaris(page, 1, barang, 9);
    await page.getByRole("button", { name: "Ajukan pesanan" }).click();
    await expect(judul(page)).toHaveText(/^Pembelian PB-/);
    return page.url();
  };
  const [satu, dua] = [await buat(), await buat()];
  const lain = await browser.newContext();
  const pemilik = await lain.newPage();
  await masukSebagai(pemilik, "Pemilik");
  await pemilik.goto(satu);
  const [permintaan] = await Promise.all([pemilik.waitForRequest((r) => r.method() === "POST"), pemilik.getByRole("button", { name: "Setujui pesanan" }).click()]);
  await expect(pemilik.getByText("Menunggu barang")).toBeVisible();
  const kepala = await permintaan.allHeaders();
  const id = (alamat: string) => alamat.split("/").at(-1) as string;
  const jawaban = await page.request.post(dua, {
    headers: { "next-action": kepala["next-action"] ?? "", "content-type": kepala["content-type"] ?? "", accept: "text/x-component", origin: new URL(page.url()).origin },
    data: (permintaan.postData() ?? "").replaceAll(id(satu), id(dua)),
    maxRedirects: 0,
  });
  expect(await jawaban.text()).toContain("Peran Anda tidak boleh melakukan tindakan ini.");
  await page.goto(dua);
  await expect(page.getByText("Menunggu persetujuan", { exact: true })).toBeVisible();
  await lain.close();
});

test("pelanggan baru tersimpan dan bisa langsung dipesan", async ({ page }, info) => {
  const nama = `Bengkel Uji ${info.project.name} ${Date.now() % 1e6}`;
  await masukSebagai(page, "Penjualan");
  await page.goto("/pelanggan/baru");
  await page.getByLabel("Nama pelanggan").fill(nama);
  await page.getByLabel("Orang yang dihubungi").fill("Orang Contoh");
  await page.getByLabel("Telepon").fill("abc");
  await page.getByLabel("Alamat").fill("Jalan Contoh No. 99");
  await page.getByLabel("Kota").fill("Semarang");
  await page.getByRole("button", { name: "Tambah pelanggan" }).click();
  await expect(page.getByLabel("Telepon")).toBeFocused();
  await expect(page.getByLabel("Alamat")).toHaveValue("Jalan Contoh No. 99");
  await page.getByLabel("Telepon").fill("0800-0000-0299");
  await page.getByRole("button", { name: "Tambah pelanggan" }).click();
  await expect(judul(page)).toHaveText("Pelanggan");
  await page.goto(`/pelanggan?q=${encodeURIComponent(nama)}`);
  await page.locator("tbody a").first().click();
  await page.getByRole("link", { name: "Buat pesanan" }).click();
  await expect(page.getByLabel("Pelanggan").locator("option:checked")).toHaveText(`${nama}, Semarang`);
});

test("semua halaman dagang muat di layar", async ({ page }) => {
  await masukSebagai(page, "Pemilik");
  for (const a of ["/penawaran", "/pesanan", "/surat-jalan", "/tagihan", "/pembelian", "/pelanggan", "/pemasok", "/pesanan/baru", "/pembelian/baru", "/tagihan/tagihan-1", "/surat-jalan/surat-jalan-1", "/pembelian/pesanan-beli-1", "/pesanan/pesanan-jual-1"]) {
    await page.goto(a);
    await expect(judul(page)).toBeVisible();
    await pastikanTidakMelebar(page);
  }
});
