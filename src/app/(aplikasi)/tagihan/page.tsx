import type { Metadata } from "next";
import Link from "next/link";
import { KepalaHalaman } from "@/components/halaman";
import { Kosong } from "@/components/kosong";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { Saringan } from "@/components/saringan";
import { Status } from "@/components/status";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { nomorHalaman, PER_HALAMAN, satu, susunAlamat } from "@/lib/alamat";
import { formatAngka, formatRupiah } from "@/lib/format";
import { statusBayarLabel } from "@/lib/label";
import { formatTanggal, formatTanggalKalender, tanggalWib } from "@/lib/tanggal";
import { wajibIzin } from "@/server/sesi";
import { banyakBelumDitagih, daftarTagihan, type SaringanTagihan } from "@/server/tagihan";

export const metadata: Metadata = { title: "Tagihan" };

const SARING: { nilai: SaringanTagihan; teks: string }[] = [
  { nilai: "belum-lunas", teks: "Belum lunas" },
  { nilai: "lewat", teks: "Lewat jatuh tempo" },
  { nilai: "lunas", teks: "Lunas" },
  { nilai: "dibatalkan", teks: "Dibatalkan" },
];

export default async function HalamanTagihan({ searchParams }: PageProps<"/tagihan">) {
  await wajibIzin("tagihan:lihat");
  const p = await searchParams;
  const hariIni = tanggalWib(new Date());
  const status = SARING.find((s) => s.nilai === satu(p.status))?.nilai;
  const [{ baris, banyak, halaman, sisaSemua }, belumDitagih] = await Promise.all([daftarTagihan({ q: satu(p.q), status, halaman: nomorHalaman(p.halaman) }), banyakBelumDitagih()]);
  return (
    <main className="halaman">
      <KepalaHalaman
        judul="Tagihan"
        keterangan="Tagihan dibuat dari surat jalan yang sudah disahkan."
        aksi={belumDitagih > 0 && <Link href="/surat-jalan?tampil=belum-ditagih" className="tombol-utama">Tagih {formatAngka(belumDitagih)} surat jalan</Link>}
      />
      <Saringan labelCari="Cari nomor atau pelanggan" saringan={[{ nama: "status", label: "Status", pilihan: SARING }]} />
      {sisaSemua > 0n && <p className="mb-3">Belum dibayar pelanggan <strong className="font-semibold tabular-nums">{formatRupiah(sisaSemua)}</strong>.</p>}
      <Tabel
        keterangan="Daftar tagihan"
        baris={baris}
        bisaDibuka
        kosong={<Kosong judul="Tidak ada tagihan yang cocok">Coba kata lain, atau tekan Hapus saringan di atas.</Kosong>}
        kolom={[
          {
            judul: "Pelanggan",
            isi: (t) => (
              <>
                <TautanBaris href={`/tagihan/${t.id}`}>{t.pelanggan.nama}</TautanBaris>
                <Rincian>{t.nomor}</Rincian>
                <Rincian hanyaHp>Jatuh tempo {formatTanggalKalender(t.jatuhTempo)}</Rincian>
                <span className="mt-1.5 block md:hidden"><Status {...statusBayarLabel(t, hariIni)} /></span>
              </>
            ),
          },
          { judul: "Tanggal", tampil: "lebar", isi: (t) => formatTanggal(t.tanggal) },
          { judul: "Jatuh tempo", tampil: "lebar", isi: (t) => formatTanggalKalender(t.jatuhTempo) },
          { judul: "Status", tampil: "lebar", isi: (t) => <Status {...statusBayarLabel(t, hariIni)} /> },
          { judul: "Total", tampil: "lebar", angka: true, isi: (t) => formatRupiah(t.total) },
          { judul: "Sisa", angka: true, isi: (t) => (t.status === "DIBATALKAN" ? <span className="text-redup">Rp0</span> : formatRupiah(t.total - t.dibayar)) },
        ]}
      />
      <PembagiHalaman halaman={halaman} banyak={banyak} perHalaman={PER_HALAMAN} satuan="tagihan" alamat={(n) => susunAlamat("/tagihan", p, { halaman: n > 1 ? String(n) : undefined })} />
    </main>
  );
}
