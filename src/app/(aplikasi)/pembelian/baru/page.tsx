import type { Metadata } from "next";
import { FormulirDokumen } from "@/components/dokumen/formulir-dokumen";
import { KepalaHalaman } from "@/components/halaman";
import { satu } from "@/lib/alamat";
import { boleh } from "@/server/hak-akses";
import { bahanPembelian } from "@/server/penjualan";
import { ambilPengaturan } from "@/server/pengaturan";
import { wajibIzin } from "@/server/sesi";
import { kirimPembelian } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Buat pesanan ke pemasok" };

export default async function HalamanPembelianBaru({ searchParams }: PageProps<"/pembelian/baru">) {
  const { peran } = await wajibIzin("pembelian:buat");
  const [{ barang, pemasok, gudang, pajakBasisPoin }, pengaturan, p] = await Promise.all([bahanPembelian(), ambilPengaturan(), searchParams]);
  return (
    <main className="halaman">
      <KepalaHalaman judul="Buat pesanan ke pemasok" keterangan="Stok baru bertambah setelah Gudang mencatat penerimaannya." kembali={{ alamat: "/pembelian", nama: "pembelian" }} />
      <FormulirDokumen
        aksi={kirimPembelian}
        mitra={{ kolom: "pemasokId", label: "Pemasok", pilihan: pemasok, nilai: satu(p.pemasok) }}
        gudang={{ label: "Dikirim ke", pilihan: gudang }}
        barang={barang}
        pajakBasisPoin={pajakBasisPoin}
        labelHarga="Harga beli (Rp)"
        batasPersetujuan={boleh(peran, "pembelian:setujui") ? undefined : pengaturan.batasPersetujuanBeli}
        tombol="Ajukan pesanan"
        bisaDraf
        batal="/pembelian"
      />
    </main>
  );
}
