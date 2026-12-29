/** Pembagian bilangan bulat tak negatif dengan pembulatan setengah ke atas. */
export function bagiBulat(pembilang: bigint, penyebut: bigint): bigint {
  if (penyebut <= 0n) throw new Error("Penyebut harus lebih dari nol");
  if (pembilang < 0n) throw new Error("Pembilang tidak boleh minus");
  return (pembilang * 2n + penyebut) / (penyebut * 2n);
}

export type Persediaan = { jumlah: number; nilai: bigint };

/** Harga pokok rata-rata per satuan, dibulatkan ke rupiah. */
export function hargaPokok({ jumlah, nilai }: Persediaan): bigint {
  return jumlah === 0 ? 0n : bagiBulat(nilai, BigInt(jumlah));
}

function pastikanJumlah(jumlah: number) {
  if (!Number.isSafeInteger(jumlah) || jumlah <= 0) {
    throw new Error("Jumlah harus bilangan bulat lebih dari nol");
  }
}

export function barangMasuk(awal: Persediaan, jumlah: number, nilaiMasuk: bigint): Persediaan {
  pastikanJumlah(jumlah);
  if (nilaiMasuk < 0n) throw new Error("Nilai masuk tidak boleh minus");
  return { jumlah: awal.jumlah + jumlah, nilai: awal.nilai + nilaiMasuk };
}

/**
 * Nilai yang keluar dihitung dari nilai total, bukan dari harga rata-rata yang
 * sudah dibulatkan. Dengan begitu nilai persediaan tepat nol saat stok habis.
 * nilaiAsli dipakai saat membatalkan penerimaan, supaya harga rata-rata kembali seperti semula.
 */
export function barangKeluar(awal: Persediaan, jumlah: number, nilaiAsli?: bigint): Persediaan & { nilaiKeluar: bigint } {
  pastikanJumlah(jumlah);
  if (jumlah > awal.jumlah) throw new Error("Stok tidak cukup");
  const rata = bagiBulat(awal.nilai * BigInt(jumlah), BigInt(awal.jumlah));
  const nilaiKeluar = jumlah === awal.jumlah ? awal.nilai : nilaiAsli !== undefined && nilaiAsli <= awal.nilai ? nilaiAsli : rata;
  return { jumlah: awal.jumlah - jumlah, nilai: awal.nilai - nilaiKeluar, nilaiKeluar };
}
