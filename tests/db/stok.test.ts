import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Peran } from "@/generated/prisma/enums";
import { ambilBarang, daftarBarang, kartuStok, riwayatSisa, simpanBarang } from "@/server/barang";
import { db } from "@/server/db";
import { isiDataContoh } from "@/server/demo/isi";
import { ringkasanGudang } from "@/server/gudang";
import { batalkanPergerakan, catatGerakan, catatPergerakanManual, kunciBarang } from "@/server/stok";

const oleh = (peran: Peran) => ({ id: `pengguna-${peran.toLowerCase()}`, nama: "Penguji", peran });
const GUDANG = oleh("GUDANG");
const [UTAMA, TIMUR] = ["gudang-utama", "gudang-timur"];
let urut = 0;
let id = "";

const stok = async (gudangId = UTAMA) => (await db().saldoStok.findUnique({ where: { barangId_gudangId: { barangId: id, gudangId: gudangId as string } } }))?.jumlah ?? 0;
const catat = (jenis: "MASUK" | "KELUAR" | "PINDAH", jumlah: number, lain: object = {}, siapa = GUDANG) =>
  catatPergerakanManual(siapa, { jenis, barangId: id, gudangId: UTAMA, jumlah: String(jumlah), catatan: "Untuk tes", ...lain });

/** Saldo, nilai, dan sisa di setiap catatan harus sama dengan hasil menjumlahkan kartu stok dari awal. */
async function pastikanCocokDenganKartu() {
  const barang = await db().barang.findUniqueOrThrow({ where: { id }, include: { saldo: true } });
  const gerak = await db().pergerakanStok.findMany({ where: { barangId: id }, orderBy: { urutan: "asc" } });
  let total = 0;
  let nilai = 0n;
  const gudang: Record<string, number> = {};
  for (const g of gerak) {
    total += g.jumlah;
    nilai += g.nilai;
    gudang[g.gudangId] = (gudang[g.gudangId] ?? 0) + g.jumlah;
    expect([g.sisaTotal, g.sisaGudang]).toEqual([total, gudang[g.gudangId]]);
  }
  expect(barang.nilaiPersediaan).toBe(nilai);
  for (const s of barang.saldo) expect(s.jumlah).toBe(gudang[s.gudangId] ?? 0);
}

beforeAll(() => isiDataContoh(db()));
beforeEach(async () => {
  const kode = `UJI-${++urut}`;
  const hasil = await simpanBarang(oleh("PEMILIK"), { kode, nama: `Barang uji ${urut}`, kategori: "Uji", satuan: "pcs", stokMinimum: "2", hargaJual: "15.000", hargaBeli: "10.000" });
  expect(hasil.ok).toBe(true);
  id = (await db().barang.findUniqueOrThrow({ where: { kode } })).id;
});
afterAll(() => db().$disconnect());

describe("stok tidak boleh minus", () => {
  it("dua orang mengambil stok terakhir bersamaan: hanya satu yang berhasil", async () => {
    await catat("MASUK", 1);
    const hasil = await Promise.all([catat("KELUAR", 1), catat("KELUAR", 1, {}, oleh("PEMILIK"))]);
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(hasil.find((h) => !h.ok)?.pesan).toContain("hanya 0 pcs");
    expect(await stok()).toBe(0);
    await pastikanCocokDenganKartu();
  });

  it("25 pengambilan serentak dari stok 10: tepat 10 berhasil", async () => {
    await catat("MASUK", 10);
    const hasil = await Promise.all(Array.from({ length: 25 }, () => catat("KELUAR", 1)));
    expect(hasil.filter((h) => h.ok)).toHaveLength(10);
    expect(await stok()).toBe(0);
    await pastikanCocokDenganKartu();
  });

  it("pindah gudang dua arah serentak tidak saling mengunci dan jumlah total tetap", async () => {
    await catat("MASUK", 20);
    await catat("PINDAH", 10, { gudangTujuanId: TIMUR });
    const hasil = await Promise.all(
      Array.from({ length: 10 }, (_, i) => catat("PINDAH", 1, i % 2 ? { gudangTujuanId: TIMUR } : { gudangId: TIMUR, gudangTujuanId: UTAMA })),
    );
    expect(hasil.every((h) => h.ok)).toBe(true);
    expect((await stok()) + (await stok(TIMUR))).toBe(20);
    await pastikanCocokDenganKartu();
  });

  it("stok yang sudah dipesan pelanggan tidak bisa diambil", async () => {
    await catat("MASUK", 5);
    await db().saldoStok.updateMany({ where: { barangId: id, gudangId: UTAMA }, data: { dipesan: 4 } });
    const hasil = await catat("KELUAR", 2);
    expect(hasil).toMatchObject({ ok: false, galat: { jumlah: expect.stringContaining("4 pcs sudah dipesan pelanggan") } });
    expect((await catat("KELUAR", 1)).ok).toBe(true);
  });
});

describe("satu transaksi", () => {
  it("semua batal bila satu bagian gagal", async () => {
    await catat("MASUK", 5);
    const sebelum = await db().pergerakanStok.count();
    await expect(
      db().$transaction(async (tx) => {
        await kunciBarang(tx, [id]);
        const umum = { barangId: id, gudangId: UTAMA as string, jenis: "KELUAR" as const, sumber: { jenis: "UJI", nomor: "UJI" }, olehId: GUDANG.id };
        await catatGerakan(tx, { ...umum, jumlah: -3 });
        await catatGerakan(tx, { ...umum, jumlah: -3 });
      }),
    ).rejects.toThrow("tinggal 2 pcs");
    expect(await stok()).toBe(5);
    expect(await db().pergerakanStok.count()).toBe(sebelum);
  });
});

describe("pencatatan dan pembatalan", () => {
  it("menyimpan nomor, sisa, pencatat, dan log", async () => {
    const hasil = await catat("MASUK", 7);
    const nomor = hasil.tujuan?.split("baru=")[1];
    expect(hasil.pesan).toContain("sisa 7");
    const { baris } = await kartuStok(id, undefined, 1);
    expect(baris[0]).toMatchObject({ sumberNomor: nomor, jumlah: 7, sisa: 7, dicatatOleh: { nama: "Bagas Wirayuda" }, catatan: "Untuk tes" });
    expect(await db().logAktivitas.count({ where: { dataId: nomor, aksi: "Mencatat barang masuk" } })).toBeGreaterThan(0);
  });

  it.each(["MASUK", "KELUAR", "PINDAH"] as const)("pembatalan %s mengembalikan stok dan nilai lewat catatan pembalik", async (jenis) => {
    await catat("MASUK", 10);
    const sebelum = await db().barang.findUniqueOrThrow({ where: { id }, include: { saldo: { orderBy: { gudangId: "asc" } } } });
    const hasil = await catat(jenis, 3, { gudangTujuanId: TIMUR });
    const nomor = hasil.tujuan?.split("baru=")[1];
    const batal = await Promise.all([1, 2, 3].map(() => batalkanPergerakan(GUDANG, { nomor, alasan: "Salah catat" })));
    expect(batal.filter((b) => b.ok)).toHaveLength(1);
    const sesudah = await db().barang.findUniqueOrThrow({ where: { id }, include: { saldo: true } });
    expect(sesudah.nilaiPersediaan).toBe(sebelum.nilaiPersediaan);
    expect(await stok()).toBe(10);
    expect(await stok(TIMUR)).toBe(0);
    await pastikanCocokDenganKartu();
  });

  it("barang masuk yang sudah terpakai tidak bisa dibatalkan", async () => {
    const hasil = await catat("MASUK", 5);
    await catat("KELUAR", 4);
    expect((await batalkanPergerakan(GUDANG, { nomor: hasil.tujuan?.split("baru=")[1], alasan: "Salah catat" })).ok).toBe(false);
    expect(await stok()).toBe(1);
  });

  it("catatan dari surat jalan tidak bisa dibatalkan dari halaman pergerakan", async () => {
    const sj = await db().pergerakanStok.findFirstOrThrow({ where: { sumberJenis: "SURAT_JALAN" } });
    expect((await batalkanPergerakan(GUDANG, { nomor: sj.sumberNomor, alasan: "Mencoba" })).ok).toBe(false);
  });

  it("menolak isian yang tidak wajar", async () => {
    for (const jumlah of [0, -1, 1.5]) expect((await catat("MASUK", jumlah)).galat).toHaveProperty("jumlah");
    expect((await catat("PINDAH", 1, { gudangTujuanId: UTAMA })).galat).toHaveProperty("gudangTujuanId");
    expect((await catat("MASUK", 1, { catatan: " " })).galat).toHaveProperty("catatan");
    expect((await catat("MASUK", 1, { gudangId: "tidak-ada" })).ok).toBe(false);
    expect(await db().pergerakanStok.count({ where: { barangId: id } })).toBe(0);
  });
});

describe("hak akses", () => {
  it.each(["PENJUALAN", "KEUANGAN"] as const)("%s tidak bisa mengubah stok", async (peran) => {
    expect(await catat("MASUK", 1, {}, oleh(peran))).toEqual({ ok: false, pesan: "Peran Anda tidak boleh melakukan tindakan ini." });
    expect(await stok()).toBe(0);
  });
  it.each(["GUDANG", "PENJUALAN", "KEUANGAN"] as const)("%s tidak bisa mengubah data barang", async (peran) => {
    expect((await simpanBarang(oleh(peran), { id, kode: "X-1", nama: "Diganti", kategori: "Uji", satuan: "pcs", stokMinimum: "1", hargaJual: "1" })).ok).toBe(false);
  });
  it("Gudang dan Penjualan tidak menerima harga beli dan nilai persediaan", async () => {
    for (const peran of ["GUDANG", "PENJUALAN"] as const) {
      expect((await ambilBarang(id, peran))?.modal).toBeNull();
      expect((await ringkasanGudang(peran)).every((g) => g.nilai === null)).toBe(true);
    }
    expect((await ambilBarang(id, "PEMILIK"))?.modal?.hargaBeliTerakhir).toBe(10_000n);
  });
});

describe("data barang", () => {
  const isi = { nama: "Barang uji", kategori: "Uji", satuan: "pcs", stokMinimum: "2", hargaJual: "15000" };
  it("menolak kode kembar dan penggantian satuan setelah ada catatan stok", async () => {
    const { kode } = await db().barang.findUniqueOrThrow({ where: { id } });
    expect((await simpanBarang(oleh("PEMILIK"), { ...isi, kode: kode.toLowerCase(), hargaBeli: "1" })).galat).toHaveProperty("kode");
    await catat("MASUK", 1);
    expect((await simpanBarang(oleh("PEMILIK"), { ...isi, id, kode, satuan: "box" })).galat).toHaveProperty("satuan");
  });
  it("mencari, menyaring, dan membagi halaman", async () => {
    expect((await daftarBarang({ hampirHabis: true, kategori: "Bearing dan seal", halaman: 1 })).banyak).toBeGreaterThanOrEqual(0);
    expect((await daftarBarang({ q: "pkt-001", halaman: 1 })).baris.map((b) => b.kode)).toEqual(["PKT-001"]);
    expect((await daftarBarang({ q: "%", halaman: 1 })).banyak).toBe(0);
    const akhir = await daftarBarang({ halaman: 999 });
    expect(akhir.halaman).toBe(Math.ceil(akhir.banyak / 20));
    expect(akhir.baris.length).toBeGreaterThan(0);
  });
  it("grafik berakhir pada stok sekarang", async () => {
    await catat("MASUK", 9);
    const titik = await riwayatSisa(id, undefined);
    expect(titik).toHaveLength(90);
    expect([titik[0]?.sisa, titik.at(-1)?.sisa]).toEqual([0, 9]);
  });
  it("nilai per gudang berjumlah sama dengan nilai persediaan", async () => {
    const gudang = (await ringkasanGudang("PEMILIK")).reduce((n, g) => n + (g.nilai ?? 0n), 0n);
    const { _sum } = await db().barang.aggregate({ _sum: { nilaiPersediaan: true } });
    const beda = Number(gudang - (_sum.nilaiPersediaan ?? 0n));
    expect(Math.abs(beda)).toBeLessThanOrEqual(2);
  });
});
