import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KepalaHalaman } from "@/components/halaman";
import { formatRupiah } from "@/lib/format";
import { ambilBarang, pilihanBarangBaru } from "@/server/barang";
import { wajibIzin } from "@/server/sesi";
import { FormulirBarang } from "../../formulir";

export const metadata: Metadata = { title: "Ubah barang" };

export default async function HalamanUbahBarang({ params }: PageProps<"/barang/[id]/ubah">) {
  const { peran } = await wajibIzin("barang:kelola");
  const barang = await ambilBarang((await params).id, peran);
  if (!barang) notFound();
  const { id, kode, nama, kategori, satuan, stokMinimum, hargaJual } = barang;
  return (
    <main className="halaman">
      <KepalaHalaman judul="Ubah barang" keterangan="Jumlah stok tidak bisa diubah dari sini." kembali={{ alamat: `/barang/${id}`, nama }} />
      <FormulirBarang {...await pilihanBarangBaru()} isi={{ id, kode, nama, kategori, satuan, stokMinimum, hargaJual: formatRupiah(hargaJual).replace("Rp", "") }} />
    </main>
  );
}
