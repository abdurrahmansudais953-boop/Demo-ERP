import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { formatPersen, formatRupiah } from "@/lib/format";
import { db } from "@/server/db";
import { wajibIzin } from "@/server/sesi";
import { FormulirPengaturan } from "./formulir";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function HalamanPengaturan() {
  await wajibIzin("pengaturan:ubah");
  const p = await db().pengaturan.findUniqueOrThrow({ where: { id: 1 } });
  return (
    <main className="halaman">
      <KepalaHalaman judul="Pengaturan" keterangan="Berlaku untuk dokumen yang dibuat setelah disimpan." />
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
