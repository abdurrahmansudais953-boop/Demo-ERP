import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormulirDokumen } from "@/components/dokumen/formulir-dokumen";
import { KepalaHalaman } from "@/components/halaman";
import { ambilPenawaran, bahanPenjualan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimPenawaran } from "../../../aksi-dagang";

export const metadata: Metadata = { title: "Ubah penawaran" };

export default async function HalamanUbahPenawaran({ params }: PageProps<"/penawaran/[id]/ubah">) {
  await wajibIzin("penjualan:buat");
  const [penawaran, { barang, pelanggan, pajakBasisPoin }] = await Promise.all([ambilPenawaran((await params).id), bahanPenjualan()]);
  if (penawaran?.status !== "DRAF") notFound();
  const alamat = `/penawaran/${penawaran.id}`;
  return (
    <main className="halaman">
      <KepalaHalaman judul={`Ubah ${penawaran.nomor}`} keterangan="Masih draf, jadi isinya bisa diubah." kembali={{ alamat, nama: penawaran.nomor }} />
      <FormulirDokumen
        aksi={kirimPenawaran}
        tersembunyi={{ id: penawaran.id }}
        mitra={{ kolom: "pelangganId", label: "Pelanggan", pilihan: pelanggan, nilai: penawaran.pelanggan.id }}
        berlakuSampai={penawaran.berlakuSampai.toISOString().slice(0, 10)}
        barang={barang}
        itemAwal={penawaran.item}
        catatan={penawaran.catatan}
        pajakBasisPoin={pajakBasisPoin}
        labelHarga="Harga jual (Rp)"
        tombol="Simpan penawaran"
        bisaDraf
        batal={alamat}
      />
    </main>
  );
}
