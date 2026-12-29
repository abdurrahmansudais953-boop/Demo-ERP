import type { Metadata } from "next";
import { Tabel } from "@/components/tabel";
import { formatAngka, formatRupiah } from "@/lib/format";
import { formatTanggal, formatTanggalKalender, selisihHari, tanggalWib } from "@/lib/tanggal";
import { ambilRingkasan } from "@/server/ringkasan";
import { wajibMasuk } from "@/server/sesi";

export const metadata: Metadata = { title: "Ringkasan" };

function Angka({ tujuan, nilai, label, masalah }: { tujuan: string; nilai: string; label: string; masalah?: boolean }) {
  return (
    <a href={tujuan} className="group flex items-baseline justify-between gap-4 px-4 py-3 hover:bg-dasar sm:flex-col-reverse sm:justify-end sm:gap-1 sm:py-4">
      <span className="text-redup underline decoration-garis underline-offset-4 group-hover:decoration-biru">{label}</span>
      <span className={`text-xl font-semibold whitespace-nowrap tabular-nums sm:text-2xl ${masalah ? "text-merah" : ""}`}>{nilai}</span>
    </a>
  );
}

function Bagian({ id, judul, keterangan, kosong, children }: { id: string; judul: string; keterangan: string; kosong?: string | false; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="mt-10">
      <h2 id={`${id}-judul`} className="text-lg font-semibold">{judul}</h2>
      <p className="mb-3 text-redup">{keterangan}</p>
      {kosong ? <p className="rounded-md border border-garis bg-white px-4 py-5 text-redup">{kosong}</p> : children}
    </section>
  );
}

/** Rincian yang kolomnya disembunyikan di HP. */
function Kecil({ isi }: { isi: string[] }) {
  return isi.map((teks) => <span key={teks} className="mr-2 inline-block text-sm whitespace-nowrap text-redup sm:hidden">{teks}</span>);
}

export default async function HalamanRingkasan() {
  const { peran } = await wajibMasuk();
  const sekarang = new Date();
  const hariIni = tanggalWib(sekarang);
  const { stokMenipis, pembelianMenunggu, opnameMenunggu, tagihanLewat, penjualan } = await ambilRingkasan(peran, sekarang);
  const totalPenjualan = penjualan?.reduce((n, p) => n + p.nilai, 0n) ?? 0n;
  const totalTunggakan = tagihanLewat?.reduce((n, t) => n + t.sisa, 0n) ?? 0n;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <h1 className="text-2xl font-semibold">Ringkasan</h1>
      <p className="mt-1 text-redup">{formatTanggal(sekarang)}</p>

      <div className="mt-5 grid divide-y divide-garis rounded-md border border-garis bg-white sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0">
        <Angka tujuan="#stok-menipis" nilai={formatAngka(stokMenipis.length)} label="Barang hampir habis" masalah={stokMenipis.length > 0} />
        {tagihanLewat && <Angka tujuan="#tagihan-lewat" nilai={formatAngka(tagihanLewat.length)} label="Tagihan lewat jatuh tempo" masalah={tagihanLewat.length > 0} />}
        {pembelianMenunggu && <Angka tujuan="#pembelian-menunggu" nilai={formatAngka(pembelianMenunggu.length)} label="Pesanan menunggu persetujuan" />}
        {opnameMenunggu && <Angka tujuan="#opname-menunggu" nilai={formatAngka(opnameMenunggu.length)} label="Opname menunggu persetujuan" />}
        {penjualan && <Angka tujuan="#penjualan-bulan-ini" nilai={formatRupiah(totalPenjualan)} label="Penjualan bulan ini" />}
      </div>

      <Bagian id="stok-menipis" judul="Barang hampir habis" keterangan="Jumlah di semua gudang sudah di bawah stok minimum." kosong={stokMenipis.length === 0 && "Semua barang masih di atas stok minimum."}>
        <Tabel
          keterangan="Barang hampir habis"
          baris={stokMenipis}
          kolom={[
            { judul: "Barang", isi: (b) => <>{b.nama}<br className="sm:hidden" /><Kecil isi={[b.kode]} /></> },
            { judul: "Kode", hp: false, isi: (b) => b.kode },
            { judul: "Sisa", angka: true, isi: (b) => <span className="font-medium text-merah">{formatAngka(b.jumlah)} {b.satuan}</span> },
            { judul: "Minimum", angka: true, isi: (b) => `${formatAngka(b.stokMinimum)} ${b.satuan}` },
          ]}
        />
      </Bagian>

      {tagihanLewat && (
        <Bagian id="tagihan-lewat" judul="Tagihan lewat jatuh tempo" keterangan={`Belum dibayar pelanggan: ${formatRupiah(totalTunggakan)}.`} kosong={tagihanLewat.length === 0 && "Tidak ada tagihan yang lewat jatuh tempo."}>
          <Tabel
            keterangan="Tagihan lewat jatuh tempo"
            baris={tagihanLewat}
            kolom={[
              { judul: "Pelanggan", isi: (t) => <>{t.pelanggan.nama}<br className="sm:hidden" /><Kecil isi={[t.nomor, `terlambat ${selisihHari(t.jatuhTempo, hariIni)} hari`]} /></> },
              { judul: "Nomor", hp: false, isi: (t) => t.nomor },
              { judul: "Jatuh tempo", hp: false, isi: (t) => formatTanggalKalender(t.jatuhTempo) },
              { judul: "Terlambat", hp: false, angka: true, isi: (t) => `${selisihHari(t.jatuhTempo, hariIni)} hari` },
              { judul: "Sisa tagihan", angka: true, isi: (t) => formatRupiah(t.sisa) },
            ]}
          />
        </Bagian>
      )}

      {pembelianMenunggu && (
        <Bagian id="pembelian-menunggu" judul="Pesanan pembelian menunggu persetujuan" keterangan="Nilainya di atas batas yang ditentukan di Pengaturan." kosong={pembelianMenunggu.length === 0 && "Tidak ada pesanan yang menunggu persetujuan."}>
          <Tabel
            keterangan="Pesanan pembelian menunggu persetujuan"
            baris={pembelianMenunggu}
            kolom={[
              { judul: "Pemasok", isi: (p) => <>{p.pemasok.nama}<br className="sm:hidden" /><Kecil isi={[p.nomor, formatTanggal(p.tanggal)]} /></> },
              { judul: "Nomor", hp: false, isi: (p) => p.nomor },
              { judul: "Tanggal", hp: false, isi: (p) => formatTanggal(p.tanggal) },
              { judul: "Nilai", angka: true, isi: (p) => formatRupiah(p.total) },
            ]}
          />
        </Bagian>
      )}

      {opnameMenunggu && (
        <Bagian id="opname-menunggu" judul="Stok opname menunggu persetujuan" keterangan="Stok baru berubah setelah Pemilik menyetujui." kosong={opnameMenunggu.length === 0 && "Tidak ada stok opname yang menunggu persetujuan."}>
          <Tabel
            keterangan="Stok opname menunggu persetujuan"
            baris={opnameMenunggu}
            kolom={[
              { judul: "Nomor", isi: (o) => <><span className="whitespace-nowrap">{o.nomor}</span><br className="sm:hidden" /><Kecil isi={[formatTanggal(o.tanggal)]} /></> },
              { judul: "Gudang", isi: (o) => o.gudang.nama },
              { judul: "Tanggal", hp: false, isi: (o) => formatTanggal(o.tanggal) },
              { judul: "Dihitung oleh", isi: (o) => o.dibuatOleh.nama },
            ]}
          />
        </Bagian>
      )}

      {penjualan && (
        <Bagian id="penjualan-bulan-ini" judul="Penjualan bulan ini" keterangan={`${formatAngka(penjualan.length)} surat jalan, sebelum pajak.`} kosong={penjualan.length === 0 && "Belum ada barang yang dikirim bulan ini."}>
          <Tabel
            keterangan="Penjualan bulan ini"
            baris={penjualan}
            kolom={[
              { judul: "Pelanggan", isi: (p) => <>{p.pelanggan}<br className="sm:hidden" /><Kecil isi={[p.nomor, formatTanggal(p.tanggal)]} /></> },
              { judul: "Surat jalan", hp: false, isi: (p) => p.nomor },
              { judul: "Tanggal", hp: false, isi: (p) => formatTanggal(p.tanggal) },
              { judul: "Nilai", angka: true, isi: (p) => formatRupiah(p.nilai) },
            ]}
          />
        </Bagian>
      )}
    </main>
  );
}
