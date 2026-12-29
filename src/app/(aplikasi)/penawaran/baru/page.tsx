import type { Metadata } from "next";
import { FormulirDokumen } from "@/components/dokumen/formulir-dokumen";
import { KepalaHalaman } from "@/components/halaman";
import { satu } from "@/lib/alamat";
import { tambahHari, tanggalWib } from "@/lib/tanggal";
import { bahanPenjualan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimPenawaran } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Buat penawaran" };

const BERLAKU_HARI = 14;

export default async function HalamanPenawaranBaru({ searchParams }: PageProps<"/penawaran/baru">) {
  await wajibIzin("penjualan:buat");
  const [{ barang, pelanggan, pajakBasisPoin }, p] = await Promise.all([bahanPenjualan(), searchParams]);
  return (
    <main className="halaman">
      <KepalaHalaman judul="Buat penawaran" keterangan="Harga terisi dari daftar barang dan bisa diubah untuk penawaran ini." kembali={{ alamat: "/penawaran", nama: "penawaran" }} />
      <FormulirDokumen
        aksi={kirimPenawaran}
        mitra={{ kolom: "pelangganId", label: "Pelanggan", pilihan: pelanggan, nilai: satu(p.pelanggan) }}
        berlakuSampai={tambahHari(tanggalWib(new Date()), BERLAKU_HARI).toISOString().slice(0, 10)}
        barang={barang}
        pajakBasisPoin={pajakBasisPoin}
        labelHarga="Harga jual (Rp)"
        tombol="Simpan penawaran"
        bisaDraf
        batal="/penawaran"
      />
    </main>
  );
}
