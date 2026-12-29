import type { Metadata } from "next";
import { FormulirDokumen } from "@/components/dokumen/formulir-dokumen";
import { KepalaHalaman } from "@/components/halaman";
import { satu } from "@/lib/alamat";
import { ambilPenawaran, bahanPenjualan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimPesanan } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Buat pesanan" };

export default async function HalamanPesananBaru({ searchParams }: PageProps<"/pesanan/baru">) {
  await wajibIzin("penjualan:buat");
  const p = await searchParams;
  const dari = satu(p.penawaran);
  const [{ barang, pelanggan, gudang, pajakBasisPoin }, asal] = await Promise.all([bahanPenjualan(), dari ? ambilPenawaran(dari) : null]);
  const penawaran = asal?.status === "TERKIRIM" ? asal : null;
  const kembali = penawaran ? { alamat: `/penawaran/${penawaran.id}`, nama: penawaran.nomor } : { alamat: "/pesanan", nama: "pesanan" };
  return (
    <main className="halaman">
      <KepalaHalaman judul={penawaran ? `Pesanan dari ${penawaran.nomor}` : "Buat pesanan"} keterangan="Stok disisihkan untuk pesanan ini, lalu berkurang saat surat jalan disahkan." kembali={kembali} />
      <FormulirDokumen
        aksi={kirimPesanan}
        tersembunyi={penawaran ? { penawaranId: penawaran.id } : undefined}
        mitra={{ kolom: "pelangganId", label: "Pelanggan", pilihan: pelanggan, nilai: penawaran?.pelanggan.id ?? satu(p.pelanggan), terkunci: Boolean(penawaran) }}
        gudang={{ label: "Dikirim dari", pilihan: gudang }}
        barang={barang}
        itemAwal={penawaran?.item}
        catatan={penawaran?.catatan}
        pajakBasisPoin={pajakBasisPoin}
        labelHarga="Harga jual (Rp)"
        cekStok
        tombol="Simpan pesanan"
        batal={kembali.alamat}
      />
    </main>
  );
}
