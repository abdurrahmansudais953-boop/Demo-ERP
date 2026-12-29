function pisahRibuan(angka: string): string {
  return angka.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatRupiah(nilai: bigint): string {
  const minus = nilai < 0n;
  return `${minus ? "-" : ""}Rp${pisahRibuan((minus ? -nilai : nilai).toString())}`;
}

export function formatAngka(nilai: number): string {
  return `${nilai < 0 ? "-" : ""}${pisahRibuan(Math.abs(nilai).toString())}`;
}

/** 1100 basis poin menjadi "11", 1150 menjadi "11,5". */
export function formatPersen(basisPoin: number): string {
  return (basisPoin / 100).toString().replace(".", ",");
}
