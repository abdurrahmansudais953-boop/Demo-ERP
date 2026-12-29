import "server-only";
import { z } from "zod";
import type { Peran } from "@/generated/prisma/enums";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { db, type Transaksi } from "./db";
import { boleh, type Izin } from "./hak-akses";

/** Kesalahan yang pesannya aman dan berguna untuk ditampilkan ke pengguna. */
export class GalatPengguna extends Error {}

type Pelaku = { id: string; nama: string; peran: Peran };

/**
 * Pintu tunggal untuk semua perubahan data: periksa hak akses, validasi masukan,
 * lalu jalankan dalam satu transaksi. Satu kegagalan membatalkan semuanya.
 */
export async function jalankan<S extends z.ZodType>(
  pelaku: Pelaku | null,
  izin: Izin,
  skema: S,
  masukan: unknown,
  kerja: (tx: Transaksi, data: z.output<S>, pelaku: Pelaku) => Promise<string>,
): Promise<HasilAksi> {
  if (!pelaku) return { ok: false, pesan: "Sesi Anda sudah berakhir. Silakan masuk lagi." };
  if (!boleh(pelaku.peran, izin)) return { ok: false, pesan: "Peran Anda tidak boleh melakukan tindakan ini." };

  const periksa = skema.safeParse(masukan);
  if (!periksa.success) {
    const galat: Record<string, string> = {};
    for (const isu of periksa.error.issues) galat[isu.path.join(".")] ??= isu.message;
    return { ok: false, pesan: "Ada isian yang perlu diperbaiki.", galat };
  }

  try {
    const pesan = await db().$transaction((tx) => kerja(tx, periksa.data, pelaku), { timeout: 20_000 });
    return { ok: true, pesan };
  } catch (galat) {
    if (galat instanceof GalatPengguna) return { ok: false, pesan: galat.message };
    console.error("Aksi gagal", galat);
    return { ok: false, pesan: "Data gagal disimpan dan tidak ada yang berubah. Coba lagi." };
  }
}
