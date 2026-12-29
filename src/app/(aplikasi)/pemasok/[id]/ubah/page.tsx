import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPemasok } from "@/server/mitra";
import { wajibIzin } from "@/server/sesi";
import { kirimPemasok } from "../../../aksi-dagang";
import { FormulirMitra } from "../../../formulir-mitra";

export const metadata: Metadata = { title: "Data pemasok" };

export default async function HalamanUbahPemasok({ params }: PageProps<"/pemasok/[id]/ubah">) {
  await wajibIzin("pembelian:buat");
  const m = await ambilPemasok((await params).id);
  if (!m) notFound();
  return (
    <main className="halaman">
      <KepalaHalaman judul={m.nama} keterangan={m.kode} kembali={{ alamat: "/pemasok", nama: "pemasok" }} aksi={<Link href={`/pembelian/baru?pemasok=${m.id}`} className="tombol-biasa">Buat pesanan</Link>} />
      <FormulirMitra aksi={kirimPemasok} jenis="pemasok" isi={m} />
    </main>
  );
}
