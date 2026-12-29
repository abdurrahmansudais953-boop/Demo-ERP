import type { JenisPergerakan, Peran, StatusBayar, StatusPenawaran, StatusPesananBeli, StatusPesananJual } from "@/generated/prisma/enums";
import { selisihHari } from "./tanggal";

export const LABEL_PERAN: Record<Peran, string> = {
  PEMILIK: "Pemilik",
  GUDANG: "Gudang",
  PENJUALAN: "Penjualan",
  KEUANGAN: "Keuangan",
};

/** Kelompok yang dipakai di saringan. Pindah gudang selalu dicatat berpasangan. */
export const KELOMPOK_JENIS: Record<string, { teks: string; jenis: JenisPergerakan[] }> = {
  masuk: { teks: "Barang masuk", jenis: ["MASUK"] },
  keluar: { teks: "Barang keluar", jenis: ["KELUAR"] },
  pindah: { teks: "Pindah gudang", jenis: ["PINDAH_MASUK", "PINDAH_KELUAR"] },
  penyesuaian: { teks: "Penyesuaian opname", jenis: ["PENYESUAIAN"] },
};

const LABEL_SUMBER: Record<string, string> = {
  SALDO_AWAL: "Saldo awal",
  PENERIMAAN: "Terima dari pemasok",
  SURAT_JALAN: "Surat jalan",
  PINDAH_GUDANG: "Pindah gudang",
  OPNAME: "Stok opname",
  MANUAL_MASUK: "Barang masuk",
  MANUAL_KELUAR: "Barang keluar",
};

export function labelSumber(g: { sumberJenis: string; pembalik: boolean }): string {
  const nama = LABEL_SUMBER[g.sumberJenis] ?? g.sumberJenis;
  return g.pembalik ? `Batal: ${nama.toLowerCase()}` : nama;
}

/** "+12" atau "−5", memakai tanda minus yang selebar tanda tambah. */
export function tandaJumlah(jumlah: number): string {
  return `${jumlah > 0 ? "+" : "−"}${Math.abs(jumlah).toLocaleString("id-ID")}`;
}

/** Merah hanya untuk masalah. Yang masih berjalan biru, yang menunggu diberi garis, yang selesai abu-abu. */
export type Nada = "masalah" | "berjalan" | "menunggu" | "selesai";
export type LabelStatus = { teks: string; nada: Nada };

const DIBATALKAN: LabelStatus = { teks: "Dibatalkan", nada: "selesai" };
const DRAF: LabelStatus = { teks: "Draf", nada: "menunggu" };

export const STATUS_PEMBELIAN: Record<StatusPesananBeli, LabelStatus> = {
  DRAF,
  MENUNGGU_PERSETUJUAN: { teks: "Menunggu persetujuan", nada: "menunggu" },
  DISETUJUI: { teks: "Menunggu barang", nada: "berjalan" },
  DITERIMA_SEBAGIAN: { teks: "Diterima sebagian", nada: "berjalan" },
  SELESAI: { teks: "Selesai", nada: "selesai" },
  DITOLAK: { teks: "Ditolak", nada: "selesai" },
  DIBATALKAN,
};

export const STATUS_PESANAN: Record<StatusPesananJual, LabelStatus> = {
  DRAF,
  DITAHAN: { teks: "Ditahan, stok kurang", nada: "masalah" },
  DISETUJUI: { teks: "Siap dikirim", nada: "berjalan" },
  DIKIRIM_SEBAGIAN: { teks: "Dikirim sebagian", nada: "berjalan" },
  SELESAI: { teks: "Selesai", nada: "selesai" },
  DIBATALKAN,
};

const STATUS_PENAWARAN: Record<StatusPenawaran, LabelStatus> = {
  DRAF,
  TERKIRIM: { teks: "Menunggu jawaban", nada: "berjalan" },
  JADI_PESANAN: { teks: "Jadi pesanan", nada: "selesai" },
  DIBATALKAN,
};

export function statusPenawaran(p: { status: StatusPenawaran; berlakuSampai: Date }, hariIni: Date): LabelStatus {
  return p.status === "TERKIRIM" && p.berlakuSampai < hariIni ? { teks: "Masa berlaku habis", nada: "menunggu" } : STATUS_PENAWARAN[p.status];
}

const STATUS_BAYAR: Record<StatusBayar, LabelStatus> = {
  BELUM_DIBAYAR: { teks: "Belum dibayar", nada: "menunggu" },
  DIBAYAR_SEBAGIAN: { teks: "Dibayar sebagian", nada: "berjalan" },
  LUNAS: { teks: "Lunas", nada: "selesai" },
  DIBATALKAN,
};

export function statusBayarLabel(t: { status: StatusBayar; jatuhTempo: Date }, hariIni: Date): LabelStatus {
  const terbuka = t.status === "BELUM_DIBAYAR" || t.status === "DIBAYAR_SEBAGIAN";
  return terbuka && t.jatuhTempo < hariIni ? { teks: `Terlambat ${selisihHari(t.jatuhTempo, hariIni)} hari`, nada: "masalah" } : STATUS_BAYAR[t.status];
}

/** Saringan status di halaman daftar, memakai kata yang sama dengan yang tampil di tabel. */
export const SARING_PEMBELIAN: Record<string, { teks: string; status: StatusPesananBeli[] }> = {
  menunggu: { teks: "Menunggu persetujuan", status: ["MENUNGGU_PERSETUJUAN"] },
  ditunggu: { teks: "Menunggu barang", status: ["DISETUJUI", "DITERIMA_SEBAGIAN"] },
  selesai: { teks: "Selesai", status: ["SELESAI"] },
  draf: { teks: "Draf", status: ["DRAF"] },
  batal: { teks: "Ditolak atau batal", status: ["DITOLAK", "DIBATALKAN"] },
};

export const SARING_PESANAN: Record<string, { teks: string; status: StatusPesananJual[] }> = {
  ditahan: { teks: "Ditahan, stok kurang", status: ["DITAHAN"] },
  dikirim: { teks: "Perlu dikirim", status: ["DISETUJUI", "DIKIRIM_SEBAGIAN"] },
  selesai: { teks: "Selesai", status: ["SELESAI"] },
  batal: { teks: "Dibatalkan", status: ["DIBATALKAN"] },
};

export const SARING_PENAWARAN: Record<string, { teks: string; status: StatusPenawaran[] }> = {
  terkirim: { teks: "Menunggu jawaban", status: ["TERKIRIM"] },
  draf: { teks: "Draf", status: ["DRAF"] },
  jadi: { teks: "Jadi pesanan", status: ["JADI_PESANAN"] },
  batal: { teks: "Dibatalkan", status: ["DIBATALKAN"] },
};
