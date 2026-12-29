"use server";

import { revalidatePath } from "next/cache";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { ambilPengguna } from "@/server/sesi";
import { batalkanPergerakan, catatPergerakanManual } from "@/server/stok";

export async function kirimPergerakan(_sebelumnya: HasilAksi | null, formulir: FormData): Promise<HasilAksi> {
  const hasil = await catatPergerakanManual(await ambilPengguna(), Object.fromEntries(formulir));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}

export async function kirimPembatalan(_sebelumnya: HasilAksi | null, formulir: FormData): Promise<HasilAksi> {
  const hasil = await batalkanPergerakan(await ambilPengguna(), Object.fromEntries(formulir));
  if (hasil.ok) revalidatePath("/", "layout");
  return hasil;
}
