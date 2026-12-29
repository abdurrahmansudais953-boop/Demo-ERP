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
import { SARING_PESANAN, STATUS_PESANAN } from "@/lib/label";
import { formatTanggal } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { daftarPesanan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Pesanan penjualan" };

export default async function HalamanPesanan({ searchParams }: PageProps<"/pesanan">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const p = await searchParams;
  const { baris, banyak, halaman } = await daftarPesanan({ q: satu(p.q), status: SARING_PESANAN[satu(p.status) ?? ""]?.status, halaman: nomorHalaman(p.halaman) });
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Pesanan penjualan"
        keterangan="Pesanan yang stoknya cukup langsung disisihkan. Yang kurang ditahan sampai barangnya ada."
        aksi={boleh(peran, "penjualan:buat") && <Link href="/pesanan/baru" className="tombol-utama">Buat pesanan</Link>}
      />
      <Saringan labelCari="Cari nomor atau pelanggan" saringan={[{ nama: "status", label: "Status", pilihan: Object.entries(SARING_PESANAN).map(([nilai, { teks }]) => ({ nilai, teks })) }]} />
      <Tabel
        keterangan="Daftar pesanan penjualan"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada pesanan yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Pelanggan",
            isi: (b) => (
              <>
                <TautanBaris href={`/pesanan/${b.id}`}>{b.pelanggan.nama}</TautanBaris>
                <Rincian>{b.nomor}</Rincian>
                <Rincian hanyaHp>{formatTanggal(b.tanggal)}</Rincian>
                <span className="mt-1.5 block md:hidden"><Status {...STATUS_PESANAN[b.status]} /></span>
              </>
            ),
          },
          { judul: "Tanggal", tampil: "lebar", isi: (b) => formatTanggal(b.tanggal) },
          { judul: "Gudang", tampil: "lebar", isi: (b) => b.gudang.nama },
          { judul: "Status", tampil: "lebar", isi: (b) => <Status {...STATUS_PESANAN[b.status]} /> },
          { judul: "Total", angka: true, isi: (b) => formatRupiah(b.total) },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="pesanan" alamat={(n) => susunAlamat("/pesanan", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
