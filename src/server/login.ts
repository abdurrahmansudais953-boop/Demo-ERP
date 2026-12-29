import "server-only";
import { db } from "./db";
import { catatLog } from "./log";
import { cocokkanSandi, periksaSandiPalsu } from "./sandi";
import type { Pengguna } from "@/generated/prisma/client";

export const BATAS_GAGAL = 5;
export const TUNGGU_MENIT = 15;
const TUNGGU_MS = TUNGGU_MENIT * 60_000;

type Hasil = { ok: true; pengguna: Pengguna } | { ok: false; pesan: string };

const pesanTerkunci = (sisaMs: number) =>
  `Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.max(1, Math.ceil(sisaMs / 60_000))} menit.`;

/**
 * Percobaan dihitung sebelum kata sandi diperiksa. Kalau dihitung sesudahnya,
 * banyak permintaan yang dikirim bersamaan bisa melewati batas.
 */
async function hitungPercobaan(namaPengguna: string, sekarang: Date) {
  const kedaluwarsa = new Date(sekarang.getTime() - TUNGGU_MS);
  const baris = await db().$queryRaw<{ jumlahGagal: number; terakhirPada: Date }[]>`
    INSERT INTO "percobaan_login" AS p ("namaPengguna", "jumlahGagal", "terakhirPada")
    VALUES (${namaPengguna}, 1, ${sekarang})
    ON CONFLICT ("namaPengguna") DO UPDATE SET
      "jumlahGagal" = CASE WHEN p."terakhirPada" <= ${kedaluwarsa} THEN 1
                           ELSE LEAST(p."jumlahGagal" + 1, ${BATAS_GAGAL + 1}::int) END,
      "terakhirPada" = CASE WHEN p."terakhirPada" > ${kedaluwarsa} AND p."jumlahGagal" >= ${BATAS_GAGAL}::int
                            THEN p."terakhirPada" ELSE ${sekarang} END
    RETURNING "jumlahGagal", "terakhirPada"`;
  const isi = baris[0];
  if (!isi) throw new Error("Percobaan login gagal dicatat");
  return isi;
}

export async function periksaLogin(namaMasukan: string, sandi: string, sekarang = new Date()): Promise<Hasil> {
  const namaPengguna = namaMasukan.trim().toLowerCase();
  const { jumlahGagal, terakhirPada } = await hitungPercobaan(namaPengguna, sekarang);
  if (jumlahGagal > BATAS_GAGAL) {
    return { ok: false, pesan: pesanTerkunci(terakhirPada.getTime() + TUNGGU_MS - sekarang.getTime()) };
  }

  const pengguna = await db().pengguna.findUnique({ where: { namaPengguna } });
  const cocok = pengguna ? await cocokkanSandi(pengguna.sandiHash, sandi) : (await periksaSandiPalsu(sandi), false);
  if (pengguna?.aktif && cocok) {
    await db().percobaanLogin.deleteMany({ where: { namaPengguna } });
    return { ok: true, pengguna };
  }

  if (pengguna) {
    await db().$transaction((tx) =>
      catatLog(tx, { id: null, nama: "Tidak dikenal", peran: null }, {
        aksi: jumlahGagal === BATAS_GAGAL ? "Gagal masuk, akun dikunci 15 menit" : "Gagal masuk",
        jenisData: "Pengguna",
        dataId: pengguna.id,
        dataLabel: pengguna.nama,
      }),
    );
  }
  return {
    ok: false,
    pesan: jumlahGagal === BATAS_GAGAL ? pesanTerkunci(TUNGGU_MS) : "Nama pengguna atau kata sandi salah.",
  };
}
