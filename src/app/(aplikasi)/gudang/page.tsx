import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { formatAngka, formatRupiah } from "@/lib/format";
import { ringkasanGudang } from "@/server/gudang";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Gudang" };

export default async function HalamanGudang() {
  const { peran } = await wajibIzin("stok:lihat");
  const gudang = await ringkasanGudang(peran);
  const total = gudang.reduce((n, g) => n + (g.nilai ?? 0n), 0n);
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Gudang"
        keterangan={boleh(peran, "harga-beli:lihat") ? `Nilai persediaan di semua gudang ${formatRupiah(total)}, menurut harga pokok rata-rata.` : "Pilih gudang untuk melihat isinya."}
      />
      <Tabel
        keterangan="Daftar gudang"
        baris={gudang}
        bisaDibuka
        kosong={<p className="text-redup">Belum ada gudang. Jalankan pengisian data contoh untuk memulai.</p>}
        kolom={[
          { judul: "Gudang", isi: (g) => <><TautanBaris href={`/barang?gudang=${g.id}`}>{g.nama}</TautanBaris><Rincian>{g.kode}</Rincian><Rincian hanyaHp>{formatAngka(g.jenisBarang)} jenis barang</Rincian></> },
          { judul: "Jenis barang", tampil: "lebar", angka: true, isi: (g) => formatAngka(g.jenisBarang) },
          { judul: "Sudah dipesan", tampil: "lebar", angka: true, isi: (g) => `${formatAngka(g.dipesan)} jenis` },
          ...(boleh(peran, "harga-beli:lihat") ? [{ judul: "Nilai", angka: true, isi: (g: (typeof gudang)[number]) => formatRupiah(g.nilai ?? 0n) }] : []),
        ]}
      />
    </main>
  );
}
