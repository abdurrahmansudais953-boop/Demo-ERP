import "server-only";
import { db } from "./db";

export async function namaUsaha(): Promise<string> {
  const pengaturan = await db().pengaturan.findUnique({ where: { id: 1 }, select: { namaUsaha: true } });
  return pengaturan?.namaUsaha ?? "Aplikasi stok dan piutang";
}
