import "server-only";
import type { Transaksi } from "./db";
import { periodeNomor, susunNomor } from "./nomor-format";

/**
 * Baris penghitung terkunci sampai transaksi selesai: dua orang tidak mungkin mendapat
 * nomor sama, dan transaksi yang batal tidak meninggalkan nomor kosong.
 */
export async function nomorBerikutnya(tx: Transaksi, jenis: string, waktu = new Date()): Promise<string> {
  const periode = periodeNomor(waktu);
  const { terakhir } = await tx.nomorDokumen.upsert({
    where: { jenis_periode: { jenis, periode } },
    create: { jenis, periode, terakhir: 1 },
    update: { terakhir: { increment: 1 } },
  });
  return susunNomor(jenis, periode, terakhir);
}
