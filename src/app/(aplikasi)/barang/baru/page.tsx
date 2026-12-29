import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { pilihanBarangBaru } from "@/server/barang";
import { wajibIzin } from "@/server/sesi";
import { FormulirBarang } from "../formulir";

export const metadata: Metadata = { title: "Tambah barang" };

export default async function HalamanTambahBarang() {
  await wajibIzin("barang:kelola");
  return (
    <main className="halaman">
      <KepalaHalaman judul="Tambah barang" keterangan="Stok awalnya nol. Isi lewat catatan barang masuk." kembali={{ alamat: "/barang", nama: "daftar barang" }} />
      <FormulirBarang {...await pilihanBarangBaru()} />
    </main>
  );
}
