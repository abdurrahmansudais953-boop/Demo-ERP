import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { satu } from "@/lib/alamat";
import { barangUntukPergerakan, pilihanSaringan } from "@/server/barang";
import { wajibIzin } from "@/server/sesi";
import { FormulirPergerakan } from "./formulir";

export const metadata: Metadata = { title: "Catat pergerakan stok" };

export default async function HalamanCatatPergerakan({ searchParams }: PageProps<"/pergerakan/catat">) {
  await wajibIzin("stok:catat");
  const [barang, { gudang }] = await Promise.all([barangUntukPergerakan(), pilihanSaringan()]);
  const awal = satu((await searchParams).barang);
  const asal = barang.find((b) => b.id === awal);
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Catat pergerakan stok"
        keterangan="Penjualan dan pembelian mengubah stok lewat dokumennya sendiri. Pakai halaman ini untuk hal lain."
        kembali={asal ? { alamat: `/barang/${asal.id}`, nama: asal.nama } : { alamat: "/pergerakan", nama: "pergerakan stok" }}
      />
      <FormulirPergerakan barang={barang} gudang={gudang} barangAwal={asal?.id} />
    </main>
  );
}
