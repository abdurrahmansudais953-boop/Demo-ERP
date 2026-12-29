/** Pembangkit acak berbenih: urutan angkanya selalu sama untuk benih yang sama. */
export function buatAcak(benih: number) {
  let isi = benih >>> 0;
  const pecahan = () => {
    isi = (isi + 0x6d2b79f5) >>> 0;
    let t = isi;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const bulat = (min: number, maks: number) => min + Math.floor(pecahan() * (maks - min + 1));
  return {
    bulat,
    peluang: (p: number) => pecahan() < p,
    pilih: <T>(daftar: readonly T[]): T => {
      if (daftar.length === 0) throw new Error("Daftar kosong");
      return daftar[bulat(0, daftar.length - 1)] as T;
    },
  };
}
