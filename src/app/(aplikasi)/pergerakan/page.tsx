import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { JumlahGerak, Pencatat } from "@/components/sel-stok";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, satu, susunAlamat } from "@/lib/alamat";
import { KELOMPOK_JENIS, labelSumber } from "@/lib/label";
import { formatJam, formatTanggal } from "@/lib/tanggal";
import { daftarPergerakan, PER_HALAMAN, pilihanSaringan } from "@/server/barang";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Pergerakan stok" };

export default async function HalamanPergerakan({ searchParams }: PageProps<"/pergerakan">) {
  const { peran } = await wajibIzin("stok:lihat");
  const p = await searchParams;
  const [{ gudang }, { baris, banyak, halaman }] = await Promise.all([
    pilihanSaringan(),
    daftarPergerakan({ q: satu(p.q), jenis: KELOMPOK_JENIS[satu(p.jenis) ?? ""]?.jenis, gudangId: satu(p.gudang), halaman: nomorHalaman(p.halaman) }),
  ]);
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Pergerakan stok"
        keterangan="Semua yang masuk, keluar, dan pindah, dengan nama pencatatnya."
        aksi={boleh(peran, "stok:catat") && <Link href="/pergerakan/catat" className="tombol-utama">Catat pergerakan</Link>}
      />
      <Saringan
        labelCari="Cari barang, nomor, atau pencatat"
        saringan={[
          { nama: "jenis", label: "Jenis", pilihan: Object.entries(KELOMPOK_JENIS).map(([nilai, { teks }]) => ({ nilai, teks })) },
          { nama: "gudang", label: "Gudang", pilihan: gudang.map((g) => ({ nilai: g.id, teks: g.nama })) },
        ]}
      />
      <Tabel
        keterangan="Daftar pergerakan stok"
        baris={baris}
        bisaDibuka
        kosong={
          <Kosong judul="Tidak ada catatan yang cocok">
            Coba kata lain, atau tekan Hapus saringan di atas.
          </Kosong>
        }
        kolom={[
          {
            judul: "Barang",
            isi: (g) => (
              <>
                <TautanBaris href={`/pergerakan/${g.sumberNomor}`}>{g.barang.nama}</TautanBaris>
                <Rincian hanyaHp>{labelSumber(g)}, {g.gudang.nama}</Rincian>
                <Rincian hanyaHp>{formatTanggal(g.tanggal)}, {formatJam(g.tanggal)}</Rincian>
                <Rincian hanyaHp>Oleh {g.dicatatOleh.nama}</Rincian>
              </>
            ),
          },
          { judul: "Dokumen", tampil: "lebar", isi: (g) => <>{labelSumber(g)}<Rincian>{g.sumberNomor}</Rincian></> },
          { judul: "Gudang", tampil: "lebar", isi: (g) => g.gudang.nama },
          { judul: "Jumlah", angka: true, isi: (g) => <JumlahGerak jumlah={g.jumlah} satuan={g.barang.satuan} /> },
          { judul: "Dicatat oleh", tampil: "lebar", isi: (g) => <Pencatat {...g} /> },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="catatan" alamat={(n) => susunAlamat("/pergerakan", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
