import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { wajibIzin } from "@/server/sesi";
import { kirimPemasok } from "../../aksi-dagang";
import { FormulirMitra } from "../../formulir-mitra";

export const metadata: Metadata = { title: "Tambah pemasok" };

export default async function HalamanPemasokBaru() {
  await wajibIzin("pembelian:buat");
  return (
    <main className="halaman">
      <KepalaHalaman judul="Tambah pemasok" keterangan="Kodenya dibuat otomatis." kembali={{ alamat: "/pemasok", nama: "pemasok" }} />
      <FormulirMitra aksi={kirimPemasok} jenis="pemasok" />
    </main>
  );
}
