import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Peran } from "@/generated/prisma/enums";
import type { Transaksi } from "./db";

export type Pelaku = { id: string | null; nama: string; peran: Peran | null };

export type IsiLog = {
  aksi: string;
  jenisData: string;
  dataId?: string;
  dataLabel: string;
  rincian?: Prisma.InputJsonObject;
};

/** Dipanggil di dalam transaksi yang sama dengan perubahannya. */
export async function catatLog(tx: Transaksi, pelaku: Pelaku, isi: IsiLog): Promise<void> {
  const pengaturan = await tx.pengaturan.findUnique({ where: { id: 1 }, select: { putaran: true } });
  await tx.logAktivitas.create({
    data: {
      ...isi,
      putaran: pengaturan?.putaran ?? 1,
      penggunaId: pelaku.id,
      namaPengguna: pelaku.nama,
      peran: pelaku.peran,
    },
  });
}
