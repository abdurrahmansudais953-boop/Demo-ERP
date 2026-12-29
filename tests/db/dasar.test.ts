import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Peran } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { isiDataContoh } from "@/server/demo/isi";
import { dekripsi } from "@/server/enkripsi";
import { BATAS_GAGAL, periksaLogin } from "@/server/login";
import { nomorBerikutnya } from "@/server/nomor";
import { simpanPengaturan } from "@/server/pengaturan";
import { ambilRingkasan } from "@/server/ringkasan";

const SANDI = "sandi-khusus-tes";
const pelaku = (peran: Peran) => ({ id: `pengguna-${peran.toLowerCase()}`, nama: "Penguji", peran });
const pengaturanBaru = {
  namaUsaha: "Sumber Jaya Teknik", alamatUsaha: "Jalan Contoh Raya No. 88", teleponUsaha: "0800-0000-0001",
  pajakAktif: "on", pajakPersen: "12,5", batasPersetujuanBeli: "15.000.000", jatuhTempoHari: "21",
};

beforeAll(async () => {
  await db().percobaanLogin.deleteMany();
  await isiDataContoh(db());
});
afterAll(() => db().$disconnect());

describe("data contoh di database", () => {
  it("tersimpan lengkap", async () => {
    expect(await Promise.all([db().barang.count(), db().gudang.count(), db().pemasok.count(), db().pelanggan.count(), db().pengguna.count()])).toEqual([80, 2, 12, 30, 4]);
  });
  it("nomor telepon tersimpan terenkripsi", async () => {
    const p = await db().pelanggan.findFirstOrThrow({ where: { kode: "PLG-001" } });
    expect(p.telepon).not.toContain("0800");
    expect(dekripsi(p.telepon)).toBe("0800-0000-0201");
  });
  it("pengisian ulang tidak menggandakan data dan tidak menghapus log lama", async () => {
    const sebelum = await db().logAktivitas.count();
    await isiDataContoh(db());
    expect(await db().barang.count()).toBe(80);
    expect(await db().logAktivitas.count()).toBeGreaterThan(sebelum);
  });
  it("ditolak bila bukan mode demo", async () => {
    process.env.DEMO_MODE = "false";
    try {
      await expect(isiDataContoh(db())).rejects.toThrow("DEMO_MODE");
    } finally {
      process.env.DEMO_MODE = "true";
    }
    expect(await db().barang.count()).toBe(80);
  });
});

describe("login", () => {
  it("menerima sandi yang benar dan menolak yang salah", async () => {
    expect((await periksaLogin("Keuangan ", SANDI)).ok).toBe(true);
    expect((await periksaLogin("keuangan", "salah")).ok).toBe(false);
    expect((await periksaLogin("tidak-ada", SANDI)).ok).toBe(false);
  });
  it("terkunci 15 menit setelah 5 kali gagal, termasuk untuk sandi yang benar", async () => {
    const mulai = new Date();
    for (let i = 0; i < BATAS_GAGAL; i++) await periksaLogin("gudang", "salah", mulai);
    const terkunci = await periksaLogin("gudang", SANDI, new Date(mulai.getTime() + 14 * 60_000));
    expect(terkunci).toEqual({ ok: false, pesan: "Terlalu banyak percobaan gagal. Coba lagi dalam 1 menit." });
    expect((await periksaLogin("gudang", SANDI, new Date(mulai.getTime() + 15 * 60_000))).ok).toBe(true);
  });
  it("20 percobaan bersamaan tidak bisa melewati batas", async () => {
    const hasil = await Promise.all(Array.from({ length: 20 }, () => periksaLogin("penjualan", "salah")));
    const diperiksa = hasil.filter((h) => !h.ok && h.pesan.includes("salah")).length;
    expect(diperiksa).toBe(BATAS_GAGAL - 1);
    expect((await periksaLogin("penjualan", SANDI)).ok).toBe(false);
  });
});

describe("nomor dokumen", () => {
  it("berurutan dan tidak kembar walau dibuat bersamaan", async () => {
    const saat = new Date("2030-01-15T03:00:00Z");
    const nomor = await Promise.all(Array.from({ length: 20 }, () => db().$transaction((tx) => nomorBerikutnya(tx, "UJI", saat), { maxWait: 20_000 })));
    expect(nomor.sort()).toEqual(Array.from({ length: 20 }, (_, i) => `UJI-3001-${String(i + 1).padStart(4, "0")}`));
  });
  it("tidak melompat saat transaksinya batal", async () => {
    const saat = new Date("2030-02-15T03:00:00Z");
    const ambil = (batal: boolean) =>
      db().$transaction(async (tx) => {
        const no = await nomorBerikutnya(tx, "UJI", saat);
        if (batal) throw new Error("batal");
        return no;
      });
    await ambil(false);
    await expect(ambil(true)).rejects.toThrow("batal");
    expect(await ambil(false)).toBe("UJI-3002-0002");
  });
});

describe("pengaman database", () => {
  it("log aktivitas dan kartu stok tidak bisa diubah, dihapus, atau dikosongkan", async () => {
    await expect(db().logAktivitas.updateMany({ data: { aksi: "diganti" } })).rejects.toThrow(/tidak boleh diubah/);
    await expect(db().logAktivitas.deleteMany()).rejects.toThrow(/tidak boleh diubah/);
    await expect(db().$executeRaw`TRUNCATE "log_aktivitas"`).rejects.toThrow(/tidak boleh diubah/);
    await expect(db().pergerakanStok.updateMany({ data: { jumlah: 1 } })).rejects.toThrow(/tidak boleh diubah/);
    await expect(db().pergerakanStok.deleteMany()).rejects.toThrow(/tidak boleh diubah/);
  });
  it("stok minus ditolak database", async () => {
    await expect(db().saldoStok.updateMany({ data: { jumlah: -1 } })).rejects.toThrow();
  });
});

describe("pengaturan", () => {
  it.each(["GUDANG", "PENJUALAN", "KEUANGAN"] as const)("%s ditolak server", async (peran) => {
    const sebelum = await db().pengaturan.findFirstOrThrow();
    expect(await simpanPengaturan(pelaku(peran), pengaturanBaru)).toEqual({ ok: false, pesan: "Peran Anda tidak boleh melakukan tindakan ini." });
    expect(await db().pengaturan.findFirstOrThrow()).toEqual(sebelum);
  });
  it("tanpa sesi ditolak", async () => {
    expect((await simpanPengaturan(null, pengaturanBaru)).ok).toBe(false);
  });
  it("Pemilik bisa mengubah dan perubahannya tercatat", async () => {
    expect((await simpanPengaturan(pelaku("PEMILIK"), pengaturanBaru)).ok).toBe(true);
    const p = await db().pengaturan.findFirstOrThrow();
    expect([p.pajakBasisPoin, p.batasPersetujuanBeli, p.jatuhTempoHari]).toEqual([1250, 15_000_000n, 21]);
    const log = await db().logAktivitas.findFirstOrThrow({ orderBy: { urutan: "desc" } });
    expect(log.aksi).toBe("Mengubah pengaturan");
    expect(log.rincian).toMatchObject({ Pajak: { sebelum: "11%", sesudah: "12,5%" } });
  });
  it("menolak isian yang salah dan menunjuk kolomnya", async () => {
    const hasil = await simpanPengaturan(pelaku("PEMILIK"), { ...pengaturanBaru, pajakPersen: "101", batasPersetujuanBeli: "-5" });
    expect(Object.keys(hasil.galat ?? {}).sort()).toEqual(["batasPersetujuanBeli", "pajakPersen"]);
  });
});

describe("ringkasan", () => {
  it("tidak mengirim data uang ke Gudang", async () => {
    const r = await ambilRingkasan("GUDANG");
    expect(r.stokMenipis).toHaveLength(6);
    expect([r.pembelianMenunggu, r.opnameMenunggu, r.tagihanLewat, r.penjualan]).toEqual([null, null, null, null]);
  });
  it("menampilkan angka yang diminta ke Pemilik", async () => {
    const r = await ambilRingkasan("PEMILIK");
    expect([r.stokMenipis.length, r.tagihanLewat?.length, r.opnameMenunggu?.length]).toEqual([6, 5, 1]);
    expect(r.pembelianMenunggu?.length).toBeGreaterThanOrEqual(2);
  });
});
