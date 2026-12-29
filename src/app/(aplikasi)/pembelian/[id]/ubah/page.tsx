import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormulirDokumen } from "@/components/dokumen/formulir-dokumen";
import { KepalaHalaman } from "@/components/halaman";
import { boleh } from "@/server/hak-akses";
import { ambilPembelian } from "@/server/pembelian";
import { ambilPengaturan } from "@/server/pengaturan";
import { bahanPembelian } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimPembelian } from "../../../aksi-dagang";

export const metadata: Metadata = { title: "Ubah pesanan ke pemasok" };

export default async function HalamanUbahPembelian({ params }: PageProps<"/pembelian/[id]/ubah">) {
  const { peran } = await wajibIzin("pembelian:buat");
  const [p, { barang, pemasok, gudang, pajakBasisPoin }, pengaturan] = await Promise.all([ambilPembelian((await params).id, peran), bahanPembelian(), ambilPengaturan()]);
  if (p?.status !== "DRAF") notFound();
  const alamat = `/pembelian/${p.id}`;
  return (
    <main className="halaman">
      <KepalaHalaman judul={`Ubah ${p.nomor}`} keterangan="Masih draf, jadi isinya bisa diubah." kembali={{ alamat, nama: p.nomor }} />
      <FormulirDokumen
        aksi={kirimPembelian}
        tersembunyi={{ id: p.id }}
        mitra={{ kolom: "pemasokId", label: "Pemasok", pilihan: pemasok, nilai: p.pemasok.id }}
        gudang={{ label: "Dikirim ke", pilihan: gudang, nilai: p.gudang.id }}
        barang={barang}
        itemAwal={p.item.map((i) => ({ barangId: i.barangId, jumlah: i.jumlah, harga: i.harga ?? 0n }))}
        catatan={p.catatan}
        pajakBasisPoin={pajakBasisPoin}
        labelHarga="Harga beli (Rp)"
        batasPersetujuan={boleh(peran, "pembelian:setujui") ? undefined : pengaturan.batasPersetujuanBeli}
        tombol="Ajukan pesanan"
        bisaDraf
        batal={alamat}
      />
    </main>
  );
}
