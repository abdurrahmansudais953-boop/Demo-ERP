import type { Metadata } from "next";
import { formatPersen, formatRupiah } from "@/lib/format";
import { db } from "@/server/db";
import { wajibIzin } from "@/server/sesi";
import { FormulirPengaturan } from "./formulir";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function HalamanPengaturan() {
  await wajibIzin("pengaturan:ubah");
  const p = await db().pengaturan.findUniqueOrThrow({ where: { id: 1 } });
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="text-2xl font-semibold">Pengaturan</h1>
      <FormulirPengaturan
        isi={{
          namaUsaha: p.namaUsaha,
          alamatUsaha: p.alamatUsaha,
          teleponUsaha: p.teleponUsaha,
          pajakAktif: p.pajakAktif,
          pajakPersen: formatPersen(p.pajakBasisPoin),
          batasPersetujuanBeli: formatRupiah(p.batasPersetujuanBeli).replace("Rp", ""),
          jatuhTempoHari: p.jatuhTempoHari,
        }}
      />
    </main>
  );
}
