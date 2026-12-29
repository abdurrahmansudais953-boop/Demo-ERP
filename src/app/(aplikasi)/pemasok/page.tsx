import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, PER_HALAMAN, satu, susunAlamat } from "@/lib/alamat";
import { daftarPemasok } from "@/server/mitra";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Pemasok" };

export default async function HalamanPemasok({ searchParams }: PageProps<"/pemasok">) {
  await wajibIzin("pembelian:buat");
  const p = await searchParams;
  const { baris, banyak, halaman } = await daftarPemasok(satu(p.q), nomorHalaman(p.halaman));
  return (
    <main className="halaman">
      <KepalaHalaman judul="Pemasok" keterangan="Telepon dan alamat disimpan terenkripsi, jadi pencarian memakai nama, kode, atau kota." aksi={<Link href="/pemasok/baru" className="tombol-utama">Tambah pemasok</Link>} />
      <Saringan labelCari="Cari nama, kode, atau kota" saringan={[]} />
      <Tabel
        keterangan="Daftar pemasok"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada pemasok yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Nama",
            isi: (m) => (
              <>
                <TautanBaris href={`/pemasok/${m.id}/ubah`}>{m.nama}</TautanBaris>
                <Rincian>{m.kode}, {m.kota}</Rincian>
                <Rincian hanyaHp>{m.kontak}, {m.telepon}</Rincian>
              </>
            ),
          },
          { judul: "Kontak", tampil: "lebar", isi: (m) => <>{m.kontak}<Rincian>{m.telepon}</Rincian></> },
          { judul: "Alamat", tampil: "lebar", isi: (m) => m.alamat },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="pemasok" alamat={(n) => susunAlamat("/pemasok", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
