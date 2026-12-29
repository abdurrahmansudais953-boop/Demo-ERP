import "server-only";
import { z } from "zod";
import { batasiHalaman, PER_HALAMAN } from "@/lib/alamat";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { db } from "./db";
import { skemaId } from "./dokumen";
import { dekripsi, enkripsi } from "./enkripsi";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";

/** Telepon tersimpan terenkripsi, jadi pencarian hanya lewat nama, kode, dan kota. */
const cocokMitra = (q?: string) => {
  const cocok = { contains: q, mode: "insensitive" as const };
  return { dihapusPada: null, ...(q ? { OR: [{ nama: cocok }, { kode: cocok }, { kota: cocok }] } : {}) };
};

const buka = <T extends { kontak: string; telepon: string; alamat: string }>(m: T): T => ({
  ...m,
  kontak: dekripsi(m.kontak),
  telepon: dekripsi(m.telepon),
  alamat: dekripsi(m.alamat),
});

export async function daftarPelanggan(q: string | undefined, diminta: number) {
  const where = cocokMitra(q);
  const banyak = await db().pelanggan.count({ where });
  const halaman = batasiHalaman(diminta, banyak);
  const baris = await db().pelanggan.findMany({ where, orderBy: { nama: "asc" }, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN });
  return { banyak, halaman, baris: baris.map(buka) };
}

export async function daftarPemasok(q: string | undefined, diminta: number) {
  const where = cocokMitra(q);
  const banyak = await db().pemasok.count({ where });
  const halaman = batasiHalaman(diminta, banyak);
  const baris = await db().pemasok.findMany({ where, orderBy: { nama: "asc" }, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN });
  return { banyak, halaman, baris: baris.map(buka) };
}

export async function ambilPelanggan(id: string) {
  const m = await db().pelanggan.findFirst({ where: { id, dihapusPada: null } });
  return m && buka(m);
}

export async function ambilPemasok(id: string) {
  const m = await db().pemasok.findFirst({ where: { id, dihapusPada: null } });
  return m && buka(m);
}

const skemaMitra = z.object({
  id: skemaId.optional(),
  nama: z.string("Isi nama.").trim().min(3, "Nama minimal 3 huruf.").max(100, "Nama maksimal 100 huruf."),
  kota: z.string("Isi kota.").trim().min(2, "Isi kota.").max(60, "Kota maksimal 60 huruf."),
  kontak: z.string("Isi nama kontak.").trim().min(2, "Isi nama orang yang dihubungi.").max(80, "Maksimal 80 huruf."),
  telepon: z.string("Isi nomor telepon.").trim().regex(/^[0-9+][0-9 -]{7,19}$/, "Isi nomor telepon dengan angka, contoh 0800-0000-0101."),
  alamat: z.string("Isi alamat.").trim().min(5, "Alamat minimal 5 huruf.").max(200, "Alamat maksimal 200 huruf."),
});

const NAMA_KOLOM: Record<string, string> = { nama: "Nama", kota: "Kota", kontak: "Kontak", telepon: "Telepon", alamat: "Alamat", jatuhTempoHari: "Jatuh tempo" };

/** Log hanya menyebut kolom mana yang berubah, supaya data pribadi tidak tersimpan tanpa enkripsi. */
function kolomBerubah(lama: Record<string, unknown>, baru: Record<string, unknown>): string {
  return Object.keys(NAMA_KOLOM).filter((k) => k in baru && lama[k] !== baru[k]).map((k) => NAMA_KOLOM[k]).join(", ");
}

const kodeBerikut = (awalan: string, terakhir: string | undefined) => `${awalan}-${String(Number(terakhir?.split("-")[1] ?? 0) + 1).padStart(3, "0")}`;

export function simpanPelanggan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  const skema = skemaMitra.extend({ jatuhTempoHari: z.coerce.number("Isi jumlah hari.").int("Isi bilangan bulat.").min(0, "Minimal 0 hari.").max(180, "Maksimal 180 hari.") });
  return jalankan(pelaku, "penjualan:buat", skema, masukan, async (tx, { id, ...isi }, oleh) => {
    const aman = { ...isi, kontak: enkripsi(isi.kontak), telepon: enkripsi(isi.telepon), alamat: enkripsi(isi.alamat) };
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7340022)`;
    if (!id) {
      const terakhir = await tx.pelanggan.findFirst({ orderBy: [{ dibuatPada: "desc" }, { kode: "desc" }], select: { kode: true } });
      const baru = await tx.pelanggan.create({ data: { ...aman, kode: kodeBerikut("PLG", terakhir?.kode) } });
      await catatLog(tx, oleh, { aksi: "Menambah pelanggan", jenisData: "Pelanggan", dataId: baru.id, dataLabel: `${baru.kode} ${baru.nama}` });
      return { pesan: `${baru.nama} ditambahkan.`, tujuan: "/pelanggan" };
    }
    const lama = await tx.pelanggan.findFirst({ where: { id, dihapusPada: null } });
    if (!lama) throw new GalatPengguna("Pelanggan tidak ditemukan.");
    const berubah = kolomBerubah(buka(lama), isi);
    if (berubah) {
      await tx.pelanggan.update({ where: { id }, data: aman });
      await catatLog(tx, oleh, { aksi: "Mengubah pelanggan", jenisData: "Pelanggan", dataId: id, dataLabel: `${lama.kode} ${isi.nama}`, rincian: { berubah } });
    }
    return { pesan: "Perubahan disimpan.", tujuan: "/pelanggan" };
  });
}

export function simpanPemasok(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "pembelian:buat", skemaMitra, masukan, async (tx, { id, ...isi }, oleh) => {
    const aman = { ...isi, kontak: enkripsi(isi.kontak), telepon: enkripsi(isi.telepon), alamat: enkripsi(isi.alamat) };
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7340023)`;
    if (!id) {
      const terakhir = await tx.pemasok.findFirst({ orderBy: [{ dibuatPada: "desc" }, { kode: "desc" }], select: { kode: true } });
      const baru = await tx.pemasok.create({ data: { ...aman, kode: kodeBerikut("PMS", terakhir?.kode) } });
      await catatLog(tx, oleh, { aksi: "Menambah pemasok", jenisData: "Pemasok", dataId: baru.id, dataLabel: `${baru.kode} ${baru.nama}` });
      return { pesan: `${baru.nama} ditambahkan.`, tujuan: "/pemasok" };
    }
    const lama = await tx.pemasok.findFirst({ where: { id, dihapusPada: null } });
    if (!lama) throw new GalatPengguna("Pemasok tidak ditemukan.");
    const berubah = kolomBerubah(buka(lama), isi);
    if (berubah) {
      await tx.pemasok.update({ where: { id }, data: aman });
      await catatLog(tx, oleh, { aksi: "Mengubah pemasok", jenisData: "Pemasok", dataId: id, dataLabel: `${lama.kode} ${isi.nama}`, rincian: { berubah } });
    }
    return { pesan: "Perubahan disimpan.", tujuan: "/pemasok" };
  });
}
