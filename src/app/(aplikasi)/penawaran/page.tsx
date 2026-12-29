import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { Status } from "@/components/status";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, PER_HALAMAN, satu, susunAlamat } from "@/lib/alamat";
import { formatRupiah } from "@/lib/format";
import { SARING_PENAWARAN, statusPenawaran } from "@/lib/label";
import { formatTanggal, formatTanggalKalender, tanggalWib } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { daftarPenawaran } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Penawaran" };

export default async function HalamanPenawaran({ searchParams }: PageProps<"/penawaran">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const p = await searchParams;
  const hariIni = tanggalWib(new Date());
  const { baris, banyak, halaman } = await daftarPenawaran({ q: satu(p.q), status: SARING_PENAWARAN[satu(p.status) ?? ""]?.status, halaman: nomorHalaman(p.halaman) });
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Penawaran"
        keterangan="Harga yang ditawarkan ke pelanggan. Stok belum disisihkan sampai jadi pesanan."
        aksi={boleh(peran, "penjualan:buat") && <Link href="/penawaran/baru" className="tombol-utama">Buat penawaran</Link>}
      />
      <Saringan labelCari="Cari nomor atau pelanggan" saringan={[{ nama: "status", label: "Status", pilihan: Object.entries(SARING_PENAWARAN).map(([nilai, { teks }]) => ({ nilai, teks })) }]} />
      <Tabel
        keterangan="Daftar penawaran"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada penawaran yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Pelanggan",
            isi: (b) => (
              <>
                <TautanBaris href={`/penawaran/${b.id}`}>{b.pelanggan.nama}</TautanBaris>
                <Rincian>{b.nomor}</Rincian>
                <Rincian hanyaHp>Berlaku sampai {formatTanggalKalender(b.berlakuSampai)}</Rincian>
                <span className="mt-1.5 block md:hidden"><Status {...statusPenawaran(b, hariIni)} /></span>
              </>
            ),
          },
          { judul: "Tanggal", tampil: "lebar", isi: (b) => formatTanggal(b.tanggal) },
          { judul: "Berlaku sampai", tampil: "lebar", isi: (b) => formatTanggalKalender(b.berlakuSampai) },
          { judul: "Status", tampil: "lebar", isi: (b) => <Status {...statusPenawaran(b, hariIni)} /> },
          { judul: "Total", angka: true, isi: (b) => formatRupiah(b.total) },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="penawaran" alamat={(n) => susunAlamat("/penawaran", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
