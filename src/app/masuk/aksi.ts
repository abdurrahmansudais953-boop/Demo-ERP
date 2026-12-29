"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { db } from "@/server/db";
import { AKUN_CONTOH } from "@/server/demo/daftar";
import { periksaLogin } from "@/server/login";
import { modeDemo } from "@/server/mode-demo";
import { bukaSesi, tutupSesi } from "@/server/sesi";

const skemaMasuk = z.object({
  namaPengguna: z.string().trim().min(1, "Isi nama pengguna.").max(60, "Nama pengguna terlalu panjang."),
  sandi: z.string().min(1, "Isi kata sandi.").max(200, "Kata sandi terlalu panjang."),
});

export async function masuk(_sebelumnya: HasilAksi | null, formulir: FormData): Promise<HasilAksi> {
  const periksa = skemaMasuk.safeParse(Object.fromEntries(formulir));
  if (!periksa.success) {
    const galat = Object.fromEntries(periksa.error.issues.map((i) => [i.path.join("."), i.message]));
    return { ok: false, pesan: "Nama pengguna dan kata sandi harus diisi.", galat };
  }
  const hasil = await periksaLogin(periksa.data.namaPengguna, periksa.data.sandi);
  if (!hasil.ok) return hasil;
  await bukaSesi(hasil.pengguna);
  redirect("/");
}

export async function masukCepat(formulir: FormData): Promise<void> {
  if (!modeDemo()) redirect("/masuk");
  const peran = z.enum(["PEMILIK", "GUDANG", "PENJUALAN", "KEUANGAN"]).parse(formulir.get("peran"));
  const akun = AKUN_CONTOH.find((a) => a.peran === peran);
  const pengguna = akun && (await db().pengguna.findUnique({ where: { id: akun.id } }));
  if (!pengguna?.aktif) redirect("/masuk?kosong=1");
  await bukaSesi(pengguna);
  redirect("/");
}

export async function keluar(): Promise<void> {
  await tutupSesi();
  redirect("/masuk");
}
