export const PER_HALAMAN = 20;

/** Nomor halaman yang benar-benar ada, meskipun alamatnya diketik sembarangan. */
export function batasiHalaman(diminta: number, banyak: number, ukuran = PER_HALAMAN): number {
  return Math.min(diminta, Math.max(1, Math.ceil(banyak / ukuran)));
}

export type ParameterAlamat = Record<string, string | string[] | undefined>;

export function satu(nilai: string | string[] | undefined): string | undefined {
  const isi = (Array.isArray(nilai) ? nilai[0] : nilai)?.trim();
  return isi ? isi.slice(0, 100) : undefined;
}

export function nomorHalaman(nilai: string | string[] | undefined): number {
  const n = Number(satu(nilai));
  return Number.isSafeInteger(n) && n > 0 && n < 100_000 ? n : 1;
}

/** Menyusun alamat baru dari parameter sekarang. Nilai undefined menghapus parameternya. */
export function susunAlamat(jalur: string, sekarang: ParameterAlamat, ubah: Record<string, string | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sekarang, ...ubah })) {
    const isi = satu(v);
    if (isi) p.set(k, isi);
  }
  const teks = p.toString();
  return teks ? `${jalur}?${teks}` : jalur;
}
