import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, PER_HALAMAN, satu, susunAlamat } from "@/lib/alamat";
import { boleh } from "@/server/hak-akses";
import { daftarPelanggan } from "@/server/mitra";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Pelanggan" };

export default async function HalamanPelanggan({ searchParams }: PageProps<"/pelanggan">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const p = await searchParams;
  const bolehUbah = boleh(peran, "penjualan:buat");
  const { baris, banyak, halaman } = await daftarPelanggan(satu(p.q), nomorHalaman(p.halaman));
  return (
    <main className="halaman">
      <KepalaHalaman judul="Pelanggan" keterangan="Telepon dan alamat disimpan terenkripsi, jadi pencarian memakai nama, kode, atau kota." aksi={bolehUbah && <Link href="/pelanggan/baru" className="tombol-utama">Tambah pelanggan</Link>} />
      <Saringan labelCari="Cari nama, kode, atau kota" saringan={[]} />
      <Tabel
        keterangan="Daftar pelanggan"
        baris={baris}
        bisaDibuka={bolehUbah}
        kosong={<Kosong judul="Tidak ada pelanggan yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Nama",
            isi: (m) => (
              <>
                {bolehUbah ? <TautanBaris href={`/pelanggan/${m.id}/ubah`}>{m.nama}</TautanBaris> : <span className="font-medium">{m.nama}</span>}
                <Rincian>{m.kode}, {m.kota}</Rincian>
                <Rincian hanyaHp>{m.kontak}, {m.telepon}</Rincian>
              </>
            ),
          },
          { judul: "Kontak", tampil: "lebar", isi: (m) => <>{m.kontak}<Rincian>{m.telepon}</Rincian></> },
          { judul: "Alamat", tampil: "lebar", isi: (m) => m.alamat },
          { judul: "Jatuh tempo", tampil: "lebar", angka: true, isi: (m) => `${m.jatuhTempoHari} hari` },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="pelanggan" alamat={(n) => susunAlamat("/pelanggan", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
