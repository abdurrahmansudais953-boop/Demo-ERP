import type { Metadata } from "next";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, PER_HALAMAN, satu, susunAlamat } from "@/lib/alamat";
import { formatRupiah } from "@/lib/format";
import { formatTanggal } from "@/lib/tanggal";
import { daftarSuratJalan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";

export const metadata: Metadata = { title: "Surat jalan" };

const keadaanTagihan = (s: { status: string; tagihan: string | null }) => (s.status === "DIBATALKAN" ? "Dibatalkan" : (s.tagihan ?? "Belum ditagih"));

export default async function HalamanSuratJalan({ searchParams }: PageProps<"/surat-jalan">) {
  await wajibIzin("penjualan:lihat");
  const p = await searchParams;
  const tampil = satu(p.tampil);
  const { baris, banyak, halaman, nilaiSemua } = await daftarSuratJalan({ q: satu(p.q), bulanIni: tampil === "bulan-ini", belumDitagih: tampil === "belum-ditagih", halaman: nomorHalaman(p.halaman) });
  return (
    <main className="halaman">
      <KepalaHalaman judul="Surat jalan" keterangan="Stok berkurang saat surat jalan disahkan. Surat jalan dibuat dari halaman pesanan." />
      <Saringan
        labelCari="Cari nomor atau pelanggan"
        saringan={[{ nama: "tampil", label: "Tampilkan", pilihan: [{ nilai: "bulan-ini", teks: "Bulan ini" }, { nilai: "belum-ditagih", teks: "Belum ditagih" }] }]}
      />
      {banyak > 0 && <p className="mb-3">Nilai seluruhnya <strong className="font-semibold tabular-nums">{formatRupiah(nilaiSemua)}</strong> sebelum pajak.</p>}
      <Tabel
        keterangan="Daftar surat jalan"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada surat jalan yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Pelanggan",
            isi: (b) => (
              <>
                <TautanBaris href={`/surat-jalan/${b.id}`}>{b.pelanggan}</TautanBaris>
                <Rincian>{b.nomor}</Rincian>
                <Rincian hanyaHp>{formatTanggal(b.tanggal)}</Rincian>
                <Rincian hanyaHp>{keadaanTagihan(b)}</Rincian>
              </>
            ),
          },
          { judul: "Tanggal", tampil: "lebar", isi: (b) => formatTanggal(b.tanggal) },
          { judul: "Gudang", tampil: "lebar", isi: (b) => b.gudang.nama },
          { judul: "Tagihan", tampil: "lebar", isi: (b) => <span className={b.tagihan ? "" : "text-redup"}>{keadaanTagihan(b)}</span> },
          { judul: "Nilai", angka: true, isi: (b) => <span className={b.status === "DIBATALKAN" ? "text-redup line-through" : ""}>{formatRupiah(b.nilai)}</span> },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="surat jalan" alamat={(n) => susunAlamat("/surat-jalan", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
