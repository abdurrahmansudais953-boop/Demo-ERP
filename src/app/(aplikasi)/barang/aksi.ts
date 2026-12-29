"use server";

import { revalidatePath } from "next/cache";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { simpanBarang } from "@/server/barang";
import { ambilPengguna } from "@/server/sesi";

export async function kirimBarang(_sebelumnya: HasilAksi | null, formulir: FormData): Promise<HasilAksi> {
  const hasil = await simpanBarang(await ambilPengguna(), Object.fromEntries(formulir));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}
