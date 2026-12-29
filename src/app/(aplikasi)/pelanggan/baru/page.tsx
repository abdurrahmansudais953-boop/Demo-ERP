import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPengaturan } from "@/server/pengaturan";
import { wajibIzin } from "@/server/sesi";
import { kirimPelanggan } from "../../aksi-dagang";
import { FormulirMitra } from "../../formulir-mitra";

export const metadata: Metadata = { title: "Tambah pelanggan" };

export default async function HalamanPelangganBaru() {
  await wajibIzin("penjualan:buat");
  return (
    <main className="halaman">
      <KepalaHalaman judul="Tambah pelanggan" keterangan="Kodenya dibuat otomatis." kembali={{ alamat: "/pelanggan", nama: "pelanggan" }} />
      <FormulirMitra aksi={kirimPelanggan} jenis="pelanggan" jatuhTempoAwal={(await ambilPengaturan()).jatuhTempoHari} />
    </main>
  );
}
