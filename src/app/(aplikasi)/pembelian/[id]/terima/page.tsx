import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FormulirPemenuhan } from "@/components/dokumen/formulir-pemenuhan";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPembelian } from "@/server/pembelian";
import { wajibIzin } from "@/server/sesi";
import { saldoDiGudang } from "@/server/stok";
import { kirimPenerimaan } from "../../../aksi-dagang";

export const metadata: Metadata = { title: "Terima barang" };

export default async function HalamanTerima({ params }: PageProps<"/pembelian/[id]/terima">) {
  const { peran } = await wajibIzin("penerimaan:catat");
  const p = await ambilPembelian((await params).id, peran);
  if (!p) notFound();
  const alamat = `/pembelian/${p.id}`;
  if (p.status !== "DISETUJUI" && p.status !== "DITERIMA_SEBAGIAN") redirect(alamat);
  const stok = await saldoDiGudang(p.gudang.id, p.item.map((i) => i.barangId));
  return (
    <main className="halaman">
      <KepalaHalaman judul="Terima barang" keterangan={`Dari ${p.pemasok.nama}, masuk ke ${p.gudang.nama}`} kembali={{ alamat, nama: p.nomor }} />
      <FormulirPemenuhan
        aksi={kirimPenerimaan}
        id={p.id}
        gudang={p.gudang.nama}
        arah="masuk"
        baris={p.item.filter((i) => i.diterima < i.jumlah).map((i) => ({ id: i.id, ...i.barang, sisa: i.jumlah - i.diterima, stok: stok[i.barangId] ?? 0 }))}
        tombol="Catat penerimaan"
        menunggu="Mencatat..."
        petunjuk="Hitung barang yang datang, lalu ubah angkanya kalau berbeda. Sisanya bisa diterima lain hari."
        batal={alamat}
      />
    </main>
  );
}
