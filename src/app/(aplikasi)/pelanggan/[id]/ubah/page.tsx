import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPelanggan } from "@/server/mitra";
import { wajibIzin } from "@/server/sesi";
import { kirimPelanggan } from "../../../aksi-dagang";
import { FormulirMitra } from "../../../formulir-mitra";

export const metadata: Metadata = { title: "Data pelanggan" };

export default async function HalamanUbahPelanggan({ params }: PageProps<"/pelanggan/[id]/ubah">) {
  await wajibIzin("penjualan:buat");
  const m = await ambilPelanggan((await params).id);
  if (!m) notFound();
  return (
    <main className="halaman">
      <KepalaHalaman judul={m.nama} keterangan={m.kode} kembali={{ alamat: "/pelanggan", nama: "pelanggan" }} aksi={<Link href={`/pesanan/baru?pelanggan=${m.id}`} className="tombol-biasa">Buat pesanan</Link>} />
      <FormulirMitra aksi={kirimPelanggan} jenis="pelanggan" isi={m} jatuhTempoAwal={m.jatuhTempoHari} />
    </main>
  );
}
