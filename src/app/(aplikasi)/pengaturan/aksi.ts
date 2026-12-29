"use server";

import { revalidatePath } from "next/cache";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { simpanPengaturan } from "@/server/pengaturan";
import { ambilPengguna } from "@/server/sesi";

export async function ubahPengaturan(_sebelumnya: HasilAksi | null, formulir: FormData): Promise<HasilAksi> {
  const hasil = await simpanPengaturan(await ambilPengguna(), Object.fromEntries(formulir));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}
