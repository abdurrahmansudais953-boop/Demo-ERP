import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FormulirPemenuhan } from "@/components/dokumen/formulir-pemenuhan";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPesanan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { saldoDiGudang } from "@/server/stok";
import { kirimSuratJalan } from "../../../aksi-dagang";

export const metadata: Metadata = { title: "Buat surat jalan" };

export default async function HalamanKirim({ params }: PageProps<"/pesanan/[id]/kirim">) {
  await wajibIzin("surat-jalan:buat");
  const p = await ambilPesanan((await params).id);
  if (!p) notFound();
  const alamat = `/pesanan/${p.id}`;
  if (p.status !== "DISETUJUI" && p.status !== "DIKIRIM_SEBAGIAN") redirect(alamat);
  const stok = await saldoDiGudang(p.gudang.id, p.item.map((i) => i.barangId));
  return (
    <main className="halaman">
      <KepalaHalaman judul="Buat surat jalan" keterangan={`Untuk ${p.pelanggan.nama}, ${p.pelanggan.kota}, dari ${p.gudang.nama}`} kembali={{ alamat, nama: p.nomor }} />
      <FormulirPemenuhan
        aksi={kirimSuratJalan}
        id={p.id}
        gudang={p.gudang.nama}
        arah="keluar"
        baris={p.item.filter((i) => i.dikirim < i.jumlah).map((i) => ({ id: i.id, ...i.barang, sisa: i.jumlah - i.dikirim, stok: stok[i.barangId] ?? 0 }))}
        tombol="Sahkan surat jalan"
        menunggu="Mengesahkan..."
        petunjuk="Stok langsung berkurang. Surat jalan yang sudah disahkan tidak bisa diubah, hanya bisa dibatalkan."
        batal={alamat}
      />
    </main>
  );
}
