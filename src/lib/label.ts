import type { JenisPergerakan, Peran } from "@/generated/prisma/enums";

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
