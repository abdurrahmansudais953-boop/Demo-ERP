import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Peran } from "@/generated/prisma/enums";
import { db } from "./db";
import { boleh, type Izin } from "./hak-akses";
import { catatLog } from "./log";

const NAMA_COOKIE = "sesi";
const UMUR_MS = 12 * 60 * 60 * 1000;

export type PenggunaMasuk = { id: string; nama: string; peran: Peran };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function bukaSesi(pengguna: PenggunaMasuk): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const berlakuSampai = new Date(Date.now() + UMUR_MS);
  await db().$transaction(async (tx) => {
    await tx.sesi.deleteMany({ where: { berlakuSampai: { lt: new Date() } } });
    await tx.sesi.create({ data: { tokenHash: hashToken(token), penggunaId: pengguna.id, berlakuSampai } });
    await catatLog(tx, pengguna, { aksi: "Masuk", jenisData: "Pengguna", dataId: pengguna.id, dataLabel: pengguna.nama });
  });
  (await cookies()).set(NAMA_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires: berlakuSampai,
  });
}

export async function tutupSesi(): Promise<void> {
  const toples = await cookies();
  const token = toples.get(NAMA_COOKIE)?.value;
  const pengguna = await ambilPengguna();
  if (token && pengguna) {
    await db().$transaction(async (tx) => {
      await tx.sesi.deleteMany({ where: { tokenHash: hashToken(token) } });
      await catatLog(tx, pengguna, { aksi: "Keluar", jenisData: "Pengguna", dataId: pengguna.id, dataLabel: pengguna.nama });
    });
  }
  toples.delete(NAMA_COOKIE);
}

export const ambilPengguna = cache(async (): Promise<PenggunaMasuk | null> => {
  const token = (await cookies()).get(NAMA_COOKIE)?.value;
  if (!token) return null;
  const sesi = await db().sesi.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { berlakuSampai: true, pengguna: { select: { id: true, nama: true, peran: true, aktif: true } } },
  });
  if (!sesi || sesi.berlakuSampai <= new Date() || !sesi.pengguna.aktif) return null;
  const { id, nama, peran } = sesi.pengguna;
  return { id, nama, peran };
});

/** Dipakai di setiap halaman setelah login. */
export async function wajibMasuk(): Promise<PenggunaMasuk> {
  return (await ambilPengguna()) ?? redirect("/masuk");
}

/** Dipakai di setiap halaman yang tidak terbuka untuk semua peran. */
export async function wajibIzin(izin: Izin): Promise<PenggunaMasuk> {
  const pengguna = await wajibMasuk();
  if (!boleh(pengguna.peran, izin)) redirect("/tidak-berwenang");
  return pengguna;
}
