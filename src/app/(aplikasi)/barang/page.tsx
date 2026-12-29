import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { SelStok } from "@/components/sel-stok";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, satu, susunAlamat } from "@/lib/alamat";
import { formatAngka, formatRupiah } from "@/lib/format";
import { daftarBarang, PER_HALAMAN, pilihanSaringan } from "@/server/barang";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Barang" };

export default async function HalamanBarang({ searchParams }: PageProps<"/barang">) {
  const { peran } = await wajibIzin("stok:lihat");
  const p = await searchParams;
  const hampirHabis = satu(p.status) === "hampir-habis";
  const [{ kategori, gudang }, { baris, banyak, halaman }] = await Promise.all([
    pilihanSaringan(),
    daftarBarang({ q: satu(p.q), kategori: satu(p.kategori), gudangId: satu(p.gudang), hampirHabis, halaman: nomorHalaman(p.halaman) }),
  ]);
  const disaring = Boolean(satu(p.q) || satu(p.kategori) || satu(p.gudang) || hampirHabis);

  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Barang"
        keterangan="Stok berubah lewat catatan pergerakan, tidak pernah diketik langsung."
        aksi={
          <>
            {boleh(peran, "barang:kelola") && <Link href="/barang/baru" className="tombol-biasa">Tambah barang</Link>}
            {boleh(peran, "stok:catat") && <Link href="/pergerakan/catat" className="tombol-utama">Catat pergerakan</Link>}
          </>
        }
      />
      <Saringan
        labelCari="Cari nama atau kode"
        saringan={[
          { nama: "status", label: "Stok", pilihan: [{ nilai: "hampir-habis", teks: "Hampir habis" }] },
          { nama: "kategori", label: "Kategori", pilihan: kategori.map((k) => ({ nilai: k, teks: k })) },
          { nama: "gudang", label: "Ada di", pilihan: gudang.map((g) => ({ nilai: g.id, teks: g.nama })) },
        ]}
      />
      <Tabel
        keterangan="Daftar barang"
        baris={baris}
        bisaDibuka
        kosong={
          disaring ? (
            <Kosong judul="Tidak ada barang yang cocok">
              Coba kata lain, atau tekan Hapus saringan di atas.
            </Kosong>
          ) : (
            <Kosong judul="Belum ada barang" aksi={boleh(peran, "barang:kelola") && <Link href="/barang/baru" className="tombol-biasa">Tambah barang pertama</Link>}>
              Barang yang ditambahkan akan muncul di sini, lengkap dengan stok di tiap gudang.
            </Kosong>
          )
        }
        kolom={[
          {
            judul: "Barang",
            isi: (b) => (
              <>
                <TautanBaris href={`/barang/${b.id}`}>{b.nama}</TautanBaris>
                <Rincian>{b.kode}</Rincian>
              </>
            ),
          },
          { judul: "Kategori", tampil: "lebar", className: "max-lg:hidden", isi: (b) => b.kategori },
          ...gudang.map((g) => ({ judul: g.nama, tampil: "lebar" as const, angka: true, isi: (b: (typeof baris)[number]) => formatAngka(b.perGudang[g.id] ?? 0) })),
          { judul: "Minimum", tampil: "lebar", angka: true, isi: (b) => formatAngka(b.stokMinimum) },
          { judul: "Total stok", angka: true, isi: (b) => <SelStok jumlah={b.jumlah} minimum={b.stokMinimum} satuan={b.satuan} /> },
          { judul: "Harga jual", tampil: "lebar", angka: true, isi: (b) => formatRupiah(b.hargaJual) },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="barang" alamat={(n) => susunAlamat("/barang", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
