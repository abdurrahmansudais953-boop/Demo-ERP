import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Peran } from "@/generated/prisma/enums";
import { simpanBarang } from "@/server/barang";
import { db } from "@/server/db";
import { isiDataContoh } from "@/server/demo/isi";
import { ambilPelanggan, daftarPelanggan, simpanPelanggan, simpanPemasok } from "@/server/mitra";
import { ambilPembelian, batalkanPenerimaan, daftarPembelian, setujuiPesananBeli, simpanPesananBeli, terimaBarang, tolakPesananBeli, tutupPesananBeli } from "@/server/pembelian";
import { ambilSuratJalan, batalkanSuratJalan, buatPesanan, daftarSuratJalan, periksaStokPesanan, sahkanSuratJalan, simpanPenawaran, tutupPesanan } from "@/server/penjualan";
import { catatPergerakanManual } from "@/server/stok";
import { batalkanTagihan, buatTagihan, daftarTagihan } from "@/server/tagihan";

const oleh = (peran: Peran) => ({ id: `pengguna-${peran.toLowerCase()}`, nama: "Penguji", peran });
const [PEMILIK, GUDANG, PENJUALAN, KEUANGAN] = (["PEMILIK", "GUDANG", "PENJUALAN", "KEUANGAN"] as const).map(oleh) as [ReturnType<typeof oleh>, ReturnType<typeof oleh>, ReturnType<typeof oleh>, ReturnType<typeof oleh>];
const UTAMA = "gudang-utama";
const alasan = "Untuk tes";
let urut = 0;
let barangId = "";

const idDari = (hasil: { ok: boolean; pesan: string; tujuan?: string }) => {
  expect(hasil).toMatchObject({ ok: true });
  return hasil.tujuan?.split("/").at(-1) as string;
};
const saldo = async (id = barangId) => {
  const s = await db().saldoStok.findUnique({ where: { barangId_gudangId: { barangId: id, gudangId: UTAMA } } });
  return [s?.jumlah ?? 0, s?.dipesan ?? 0];
};
const isiStok = (jumlah: number) => catatPergerakanManual(GUDANG, { jenis: "MASUK", barangId, gudangId: UTAMA, jumlah, catatan: alasan });
const pesan = (jumlah: number, lain: object = {}) =>
  buatPesanan(PENJUALAN, { pelangganId: "pelanggan-04", gudangId: UTAMA, item: [{ barangId, jumlah: String(jumlah), harga: "15.000" }], ...lain });
const pesanan = (id: string) => db().pesananJual.findUniqueOrThrow({ where: { id }, include: { item: true } });
const kirim = async (id: string, jumlah: number) => sahkanSuratJalan(PENJUALAN, { id, item: (await pesanan(id)).item.map((i) => ({ id: i.id, jumlah })) });
const beli = (jumlah: number, harga: string, siapa = KEUANGAN, tindakan = "ajukan") =>
  simpanPesananBeli(siapa, { pemasokId: "pemasok-02", gudangId: UTAMA, tindakan, item: [{ barangId, jumlah: String(jumlah), harga }] });
const pembelian = (id: string) => db().pesananBeli.findUniqueOrThrow({ where: { id }, include: { item: true, penerimaan: { include: { utang: true }, orderBy: { nomor: "asc" } } } });
const terima = async (id: string, jumlah: number) => terimaBarang(GUDANG, { id, item: (await pembelian(id)).item.map((i) => ({ id: i.id, jumlah })) });
const nilai = async () => (await db().barang.findUniqueOrThrow({ where: { id: barangId } })).nilaiPersediaan;

beforeAll(() => isiDataContoh(db()));
beforeEach(async () => {
  const kode = `DGN-${++urut}`;
  await simpanBarang(PEMILIK, { kode, nama: `Barang dagang ${urut}`, kategori: "Uji", satuan: "pcs", stokMinimum: "0", hargaJual: "15.000", hargaBeli: "10.000" });
  barangId = (await db().barang.findUniqueOrThrow({ where: { kode } })).id;
});
afterAll(async () => {
  // Setelah semua tes, saldo dan stok dipesan harus tetap cocok dengan dokumennya
  const beda = await db().$queryRaw<unknown[]>`
    WITH pesan AS (
      SELECT i."barangId", p."gudangId", SUM(i."jumlah" - i."dikirim") AS n FROM "item_pesanan_jual" i JOIN "pesanan_jual" p ON p."id" = i."pesananJualId"
      WHERE p."status" IN ('DISETUJUI', 'DIKIRIM_SEBAGIAN') GROUP BY 1, 2),
    gerak AS (SELECT "barangId", "gudangId", SUM("jumlah") AS n FROM "pergerakan_stok" GROUP BY 1, 2)
    SELECT s.* FROM "saldo_stok" s LEFT JOIN pesan p USING ("barangId", "gudangId") LEFT JOIN gerak g USING ("barangId", "gudangId")
    WHERE s."dipesan" <> COALESCE(p.n, 0) OR s."jumlah" <> COALESCE(g.n, 0)`;
  expect(beda).toEqual([]);
  await db().$disconnect();
});

describe("penjualan", () => {
  it("dari penawaran sampai tagihan", async () => {
    await isiStok(10);
    const pwId = idDari(await simpanPenawaran(PENJUALAN, { pelangganId: "pelanggan-04", berlakuSampai: "2199-01-01", tindakan: "ajukan", item: [{ barangId, jumlah: "4", harga: "15.000" }] }));
    const id = idDari(await pesan(4, { penawaranId: pwId }));
    expect(await saldo()).toEqual([10, 4]);
    expect((await db().penawaran.findUniqueOrThrow({ where: { id: pwId } })).status).toBe("JADI_PESANAN");
    expect((await pesan(4, { penawaranId: pwId })).ok).toBe(false);

    const sjId = idDari(await kirim(id, 4));
    expect(await saldo()).toEqual([6, 0]);
    expect((await pesanan(id)).status).toBe("SELESAI");
    const [item] = await db().itemSuratJalan.findMany({ where: { suratJalanId: sjId } });
    expect(item?.nilaiPokok).toBe(40_000n);

    const tgId = idDari(await buatTagihan(KEUANGAN, { id: sjId }));
    const t = await db().tagihan.findUniqueOrThrow({ where: { id: tgId } });
    expect([t.subtotal, t.pajak, t.total]).toEqual([60_000n, 6_600n, 66_600n]);
  });

  it("stok kurang: ditahan dengan alasan, lalu dilepas setelah barang masuk", async () => {
    await isiStok(3);
    const id = idDari(await pesan(5));
    expect(await pesanan(id)).toMatchObject({ status: "DITAHAN", alasanDitahan: expect.stringContaining("kurang 2 pcs (diminta 5, tersedia 3)") });
    expect(await saldo()).toEqual([3, 0]);
    expect((await kirim(id, 1)).ok).toBe(false);
    expect((await periksaStokPesanan(PENJUALAN, { id })).pesan).toContain("belum cukup");
    await isiStok(2);
    expect((await periksaStokPesanan(PENJUALAN, { id })).pesan).toContain("siap dikirim");
    expect(await saldo()).toEqual([5, 5]);
  });

  it("dua pesanan bersamaan untuk stok terakhir: satu disetujui, satu ditahan", async () => {
    await isiStok(5);
    const id = (await Promise.all([pesan(5), pesan(5)])).map(idDari);
    expect((await Promise.all(id.map(pesanan))).map((p) => p.status).sort()).toEqual(["DISETUJUI", "DITAHAN"]);
    expect(await saldo()).toEqual([5, 5]);
  });

  it("surat jalan yang ditekan lima kali serentak hanya mengurangi stok sekali", async () => {
    await isiStok(5);
    const id = idDari(await pesan(3));
    const hasil = await Promise.all(Array.from({ length: 5 }, () => kirim(id, 3)));
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(await saldo()).toEqual([2, 0]);
  });

  it("kirim sebagian, tolak kelebihan, lalu tutup sisanya", async () => {
    await isiStok(10);
    const id = idDari(await pesan(8));
    await kirim(id, 3);
    expect((await pesanan(id)).status).toBe("DIKIRIM_SEBAGIAN");
    expect(await saldo()).toEqual([7, 5]);
    expect((await kirim(id, 6)).galat).toEqual({ "item.0.jumlah": "Maksimal 5." });
    expect((await kirim(id, 0)).ok).toBe(false);
    expect((await tutupPesanan(PENJUALAN, { id, alasan })).pesan).toContain("Sisa");
    expect((await pesanan(id)).status).toBe("SELESAI");
    expect(await saldo()).toEqual([7, 0]);
  });

  it("pembatalan berurutan mengembalikan stok, nilai, dan status", async () => {
    await isiStok(9);
    const awal = await nilai();
    const id = idDari(await pesan(4));
    const sjId = idDari(await kirim(id, 4));
    const tgId = idDari(await buatTagihan(KEUANGAN, { id: sjId }));
    expect((await batalkanSuratJalan(PENJUALAN, { id: sjId, alasan })).pesan).toContain("Batalkan tagihannya dulu");
    expect((await batalkanTagihan(KEUANGAN, { id: tgId, alasan })).ok).toBe(true);
    const batal = await Promise.all([1, 2, 3].map(() => batalkanSuratJalan(PENJUALAN, { id: sjId, alasan })));
    expect(batal.filter((b) => b.ok)).toHaveLength(1);
    expect(await saldo()).toEqual([9, 4]);
    expect(await nilai()).toBe(awal);
    expect((await pesanan(id)).status).toBe("DISETUJUI");
    await tutupPesanan(PENJUALAN, { id, alasan });
    expect((await pesanan(id)).status).toBe("DIBATALKAN");
    expect(await saldo()).toEqual([9, 0]);
  });

  it("satu surat jalan hanya bisa ditagih sekali, meskipun serentak", async () => {
    await isiStok(2);
    const sjId = idDari(await kirim(idDari(await pesan(2)), 2));
    const hasil = await Promise.all(Array.from({ length: 5 }, () => buatTagihan(KEUANGAN, { id: sjId })));
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
  });

  it("tagihan yang sudah dibayar tidak bisa dibatalkan", async () => {
    const t = await db().tagihan.findFirstOrThrow({ where: { dibayar: { gt: 0 } } });
    expect((await batalkanTagihan(KEUANGAN, { id: t.id, alasan })).ok).toBe(false);
  });

  it("pajak yang dimatikan di Pengaturan tidak ditambahkan", async () => {
    await db().pengaturan.update({ where: { id: 1 }, data: { pajakAktif: false } });
    const id = idDari(await pesan(2));
    await db().pengaturan.update({ where: { id: 1 }, data: { pajakAktif: true } });
    expect(await pesanan(id)).toMatchObject({ pajak: 0n, total: 30_000n, pajakBasisPoin: 0 });
  });

  it("menolak isian yang tidak wajar", async () => {
    expect((await pesan(0)).galat).toHaveProperty("item.0.jumlah");
    const kembar = { barangId, jumlah: "1", harga: "1" };
    expect((await pesan(1, { item: [kembar, kembar] })).galat).toEqual({ "item.1.barangId": "Barang ini sudah ada di baris 1." });
    expect((await pesan(1, { item: [] })).galat).toHaveProperty("item");
    expect((await pesan(1, { pelangganId: "tidak-ada" })).galat).toHaveProperty("pelangganId");
  });
});

describe("pembelian", () => {
  it("di atas batas menunggu Pemilik, dan hanya diputuskan sekali", async () => {
    const id = idDari(await beli(1000, "10.000"));
    expect((await pembelian(id)).status).toBe("MENUNGGU_PERSETUJUAN");
    expect((await terima(id, 1)).ok).toBe(false);
    expect((await setujuiPesananBeli(KEUANGAN, { id })).ok).toBe(false);
    const putusan = await Promise.all([setujuiPesananBeli(PEMILIK, { id }), tolakPesananBeli(PEMILIK, { id, alasan })]);
    expect(putusan.filter((p) => p.ok)).toHaveLength(1);
    expect(await db().notifikasi.count({ where: { tautan: `/pembelian/${id}` } })).toBe(1);
  });

  it("tepat di batas langsung disetujui", async () => {
    await db().pengaturan.update({ where: { id: 1 }, data: { batasPersetujuanBeli: 11_100n } });
    const status = async (harga: string) => (await pembelian(idDari(await beli(1, harga)))).status;
    expect([await status("10.000"), await status("10.001")]).toEqual(["DISETUJUI", "MENUNGGU_PERSETUJUAN"]);
    await db().pengaturan.update({ where: { id: 1 }, data: { batasPersetujuanBeli: 10_000_000n } });
  });

  it("diterima bertahap: stok, harga rata-rata, dan utang ikut berubah", async () => {
    await isiStok(10);
    const id = idDari(await beli(10, "13.000"));
    await terima(id, 4);
    expect(await pembelian(id)).toMatchObject({ status: "DITERIMA_SEBAGIAN", penerimaan: [{ utang: { total: 57_720n } }] });
    expect((await terima(id, 7)).galat).toEqual({ "item.0.jumlah": "Maksimal 6." });
    await terima(id, 6);
    expect((await pembelian(id)).status).toBe("SELESAI");
    expect(await saldo()).toEqual([20, 0]);
    expect(await nilai()).toBe(230_000n);
  });

  it("pembatalan penerimaan mengembalikan harga rata-rata semula", async () => {
    await isiStok(10);
    const id = idDari(await beli(10, "13.000"));
    await terima(id, 10);
    const [tb] = (await pembelian(id)).penerimaan;
    expect((await batalkanPenerimaan(GUDANG, { id: tb?.id, alasan })).ok).toBe(true);
    expect(await nilai()).toBe(100_000n);
    expect(await saldo()).toEqual([10, 0]);
    expect(await pembelian(id)).toMatchObject({ status: "DISETUJUI", item: [{ diterima: 0 }], penerimaan: [{ status: "DIBATALKAN", utang: { status: "DIBATALKAN" } }] });
  });

  it("penerimaan yang barangnya sudah dipesan atau utangnya dibayar tidak bisa dibatalkan", async () => {
    const id = idDari(await beli(5, "10.000"));
    await terima(id, 5);
    await pesan(3);
    const [tb] = (await pembelian(id)).penerimaan;
    expect((await batalkanPenerimaan(GUDANG, { id: tb?.id, alasan })).pesan).toContain("Yang bebas tinggal 2 pcs");
    const lunas = await db().utang.findFirstOrThrow({ where: { dibayar: { gt: 0 } } });
    expect((await batalkanPenerimaan(GUDANG, { id: lunas.penerimaanId, alasan })).pesan).toContain("sudah dibayar");
  });

  it("draf bisa diubah, yang sudah diajukan tidak", async () => {
    const id = idDari(await beli(5, "10.000", KEUANGAN, "draf"));
    const ubah = (tindakan: string) => simpanPesananBeli(KEUANGAN, { id, pemasokId: "pemasok-03", gudangId: UTAMA, tindakan, item: [{ barangId, jumlah: "7", harga: "9.000" }] });
    expect((await ubah("ajukan")).ok).toBe(true);
    expect(await pembelian(id)).toMatchObject({ status: "DISETUJUI", pemasokId: "pemasok-03", item: [{ jumlah: 7 }] });
    expect((await ubah("draf")).ok).toBe(false);
    expect((await tutupPesananBeli(KEUANGAN, { id, alasan })).ok).toBe(true);
    expect((await pembelian(id)).status).toBe("DIBATALKAN");
  });
});

describe("hak akses dan data", () => {
  it("setiap aksi terlarang ditolak dan tidak mengubah apa pun", async () => {
    await isiStok(5);
    const pj = idDari(await pesan(2));
    const pb = idDari(await beli(2, "10.000"));
    const item = [{ barangId, jumlah: "1", harga: "1" }];
    const hasil = await Promise.all([
      buatPesanan(GUDANG, { pelangganId: "pelanggan-04", gudangId: UTAMA, item }),
      buatPesanan(KEUANGAN, { pelangganId: "pelanggan-04", gudangId: UTAMA, item }),
      sahkanSuratJalan(GUDANG, { id: pj }), tutupPesanan(KEUANGAN, { id: pj, alasan }), tutupPesananBeli(GUDANG, { id: pb, alasan }),
      simpanPesananBeli(PENJUALAN, { item }), terimaBarang(PENJUALAN, { id: pb }), terimaBarang(KEUANGAN, { id: pb }),
      buatTagihan(PENJUALAN, { id: "surat-jalan-1" }), simpanPemasok(PENJUALAN, {}), simpanPelanggan(GUDANG, {}), buatPesanan(null, {}),
    ]);
    expect(hasil.map((h) => h.pesan).slice(0, -1)).toEqual(Array(11).fill("Peran Anda tidak boleh melakukan tindakan ini."));
    expect(hasil.at(-1)?.ok).toBe(false);
    expect(await saldo()).toEqual([5, 2]);
  });

  it("Gudang melihat pembelian tanpa harga dan tanpa yang belum disetujui", async () => {
    const { baris } = await daftarPembelian("GUDANG", { halaman: 1 });
    expect(baris.length).toBeGreaterThan(0);
    expect(baris.every((b) => b.total === null && !["DRAF", "MENUNGGU_PERSETUJUAN"].includes(b.status))).toBe(true);
    const p = await ambilPembelian("pesanan-beli-1", "GUDANG");
    expect(p?.uang).toBeNull();
    expect(p?.item.every((i) => i.harga === null)).toBe(true);
    expect(p?.penerimaan.every((t) => t.utang === null)).toBe(true);
  });

  it("nilai pokok tidak ikut di data surat jalan", async () => {
    expect(JSON.stringify(await ambilSuratJalan("surat-jalan-1"), (_, v) => (typeof v === "bigint" ? String(v) : v))).not.toContain("nilaiPokok");
  });

  it("jumlah di daftar sama dengan hasil menjumlah barisnya", async () => {
    const lewat = await daftarTagihan({ status: "lewat", halaman: 1 });
    expect(lewat.banyak).toBe(5);
    expect(lewat.baris.reduce((n, t) => n + t.total - t.dibayar, 0n)).toBe(lewat.sisaSemua);
    let [jumlah, halaman] = [0n, 1];
    for (;;) {
      const d = await daftarSuratJalan({ bulanIni: true, halaman });
      jumlah += d.baris.reduce((n, s) => n + s.nilai, 0n);
      if (halaman * 20 >= d.banyak) {
        expect(jumlah).toBe(d.nilaiSemua);
        break;
      }
      halaman++;
    }
  });

  it("data pribadi pelanggan tersimpan terenkripsi dan tidak masuk log", async () => {
    const isi = { nama: "Bengkel Uji Coba", kota: "Semarang", kontak: "Orang Contoh", telepon: "0800-0000-0999", alamat: "Jalan Uji No. 1", jatuhTempoHari: "14" };
    const hasil = await Promise.all([simpanPelanggan(PENJUALAN, isi), simpanPelanggan(PENJUALAN, { ...isi, nama: "Bengkel Uji Lain" })]);
    expect(hasil.every((h) => h.ok)).toBe(true);
    const mentah = await db().pelanggan.findFirstOrThrow({ where: { nama: isi.nama } });
    expect([mentah.telepon, mentah.kontak, mentah.alamat].every((v) => v.startsWith("v1."))).toBe(true);
    expect(await ambilPelanggan(mentah.id)).toMatchObject({ telepon: isi.telepon, alamat: isi.alamat });
    expect((await daftarPelanggan("uji coba", 1)).banyak).toBe(1);
    await simpanPelanggan(PENJUALAN, { ...isi, id: mentah.id, telepon: "0800-0000-0998" });
    const log = await db().logAktivitas.findFirstOrThrow({ where: { aksi: "Mengubah pelanggan", dataId: mentah.id } });
    expect(log.rincian).toEqual({ berubah: "Telepon" });
  });
});
