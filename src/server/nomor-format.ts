import { tanggalWib } from "@/lib/tanggal";

/** Tahun dan bulan WIB, misalnya "2612" untuk Desember 2026. */
export function periodeNomor(waktu: Date): string {
  const t = tanggalWib(waktu);
  return `${String(t.getUTCFullYear()).slice(2)}${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function susunNomor(jenis: string, periode: string, urutan: number): string {
  return `${jenis}-${periode}-${String(urutan).padStart(4, "0")}`;
}
