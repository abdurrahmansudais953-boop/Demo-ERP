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
import { SARING_PEMBELIAN, STATUS_PEMBELIAN } from "@/lib/label";
import { formatTanggal } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { daftarPembelian } from "@/server/pembelian";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Pembelian" };

const SARING_GUDANG = ["ditunggu", "selesai"];

export default async function HalamanPembelian({ searchParams }: PageProps<"/pembelian">) {
  const { peran } = await wajibIzin("pembelian:lihat");
  const p = await searchParams;
  const lihatHarga = boleh(peran, "harga-beli:lihat");
  const { baris, banyak, halaman } = await daftarPembelian(peran, { q: satu(p.q), status: SARING_PEMBELIAN[satu(p.status) ?? ""]?.status, halaman: nomorHalaman(p.halaman) });
  const pilihan = Object.entries(SARING_PEMBELIAN).filter(([nilai]) => lihatHarga || SARING_GUDANG.includes(nilai)).map(([nilai, { teks }]) => ({ nilai, teks }));
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Pembelian"
        keterangan={lihatHarga ? "Pesanan ke pemasok, dari persetujuan sampai barangnya diterima." : "Pesanan ke pemasok yang barangnya akan datang. Buka satu pesanan untuk mencatat penerimaannya."}
        aksi={boleh(peran, "pembelian:buat") && <Link href="/pembelian/baru" className="tombol-utama">Buat pesanan ke pemasok</Link>}
      />
      <Saringan labelCari="Cari nomor atau pemasok" saringan={[{ nama: "status", label: "Status", pilihan }]} />
      <Tabel
        keterangan="Daftar pembelian"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada pembelian yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Pemasok",
            isi: (b) => (
              <>
                <TautanBaris href={`/pembelian/${b.id}`}>{b.pemasok.nama}</TautanBaris>
                <Rincian>{b.nomor}</Rincian>
                <Rincian hanyaHp>{formatTanggal(b.tanggal)}, {b.gudang.nama}</Rincian>
                <span className="mt-1.5 block md:hidden"><Status {...STATUS_PEMBELIAN[b.status]} /></span>
              </>
            ),
          },
          { judul: "Tanggal", tampil: "lebar", isi: (b) => formatTanggal(b.tanggal) },
          { judul: "Dikirim ke", tampil: "lebar", isi: (b) => b.gudang.nama },
          { judul: "Status", tampil: "lebar", isi: (b) => <Status {...STATUS_PEMBELIAN[b.status]} /> },
          ...(lihatHarga ? [{ judul: "Total", angka: true, isi: (b: (typeof baris)[number]) => formatRupiah(b.total ?? 0n) }] : []),
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="pembelian" alamat={(n) => susunAlamat("/pembelian", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
