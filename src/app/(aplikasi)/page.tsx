import type { Metadata } from "next";
import Link from "next/link";
import { GrafikRupiahHarian } from "@/components/grafik";
import { KepalaHalaman } from "@/components/halaman";
import { JumlahGerak, Pencatat, SelStok } from "@/components/sel-stok";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { formatAngka, formatRupiah } from "@/lib/format";
import { labelSumber } from "@/lib/label";
import { formatTanggal, formatTanggalKalender, selisihHari, tanggalWib } from "@/lib/tanggal";
import { ambilRingkasan } from "@/server/ringkasan";
import { wajibMasuk } from "@/server/sesi";

export const metadata: Metadata = { title: "Ringkasan" };

function Angka({ tujuan, nilai, label, masalah }: { tujuan: string; nilai: string; label: string; masalah?: boolean }) {
  return (
    <Link href={tujuan} className="group flex min-h-14 items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-biru-muda md:flex-col-reverse md:items-start md:justify-end md:gap-1 md:py-4">
      <span className="text-redup underline decoration-garis underline-offset-4 group-hover:decoration-biru">{label}</span>
      <span className={`text-xl font-semibold whitespace-nowrap tabular-nums xl:text-2xl ${masalah ? "text-merah" : ""}`}>{nilai}</span>
    </Link>
  );
}

type PropsBagian = { id: string; judul: string; keterangan: React.ReactNode; aksi?: React.ReactNode; className?: string; children: React.ReactNode };

function Bagian({ id, judul, keterangan, aksi, className = "", children }: PropsBagian) {
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className={`min-w-0 ${className}`}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 id={`${id}-judul`} className="text-lg font-semibold">{judul}</h2>
          <p className="text-redup">{keterangan}</p>
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

const lihat = (alamat: string, nama: string) => (
  <Link href={alamat} className="tautan inline-flex min-h-11 items-end whitespace-nowrap">{nama}</Link>
);

export default async function HalamanRingkasan() {
  const { peran } = await wajibMasuk();
  const sekarang = new Date();
  const hariIni = tanggalWib(sekarang);
  const r = await ambilRingkasan(peran, sekarang);
  const { stokMenipis, pembelianMenunggu, opnameMenunggu, tagihanLewat, penjualan, penjualanHarian, pergerakanTerakhir } = r;
  const totalPenjualan = penjualan?.reduce((n, p) => n + p.nilai, 0n) ?? 0n;
  const totalTunggakan = tagihanLewat?.reduce((n, t) => n + t.sisa, 0n) ?? 0n;
  const total30Hari = penjualanHarian?.reduce((n, p) => n + p.nilai, 0n) ?? 0n;

  return (
    <main className="halaman">
      <KepalaHalaman judul="Ringkasan" keterangan={`Keadaan per ${formatTanggal(sekarang)}`} />

      <div className="kotak grid divide-y divide-garis overflow-hidden md:auto-cols-fr md:grid-flow-col md:divide-x md:divide-y-0">
        <Angka tujuan="/barang?status=hampir-habis" nilai={formatAngka(stokMenipis.length)} label="Barang hampir habis" masalah={stokMenipis.length > 0} />
        {tagihanLewat && <Angka tujuan="#tagihan-lewat" nilai={formatAngka(tagihanLewat.length)} label="Tagihan lewat jatuh tempo" masalah={tagihanLewat.length > 0} />}
        {pembelianMenunggu && <Angka tujuan="#pembelian-menunggu" nilai={formatAngka(pembelianMenunggu.length)} label="Pesanan menunggu persetujuan" />}
        {opnameMenunggu && <Angka tujuan="#opname-menunggu" nilai={formatAngka(opnameMenunggu.length)} label="Opname menunggu persetujuan" />}
        {penjualan && <Angka tujuan="#penjualan-bulan-ini" nilai={formatRupiah(totalPenjualan)} label="Penjualan bulan ini" />}
      </div>

      <div className="mt-10 grid items-start gap-x-8 gap-y-10 lg:grid-cols-5">
        <Bagian id="pergerakan-terakhir" className="lg:col-span-3" judul="Pergerakan stok terakhir" keterangan="Setiap perubahan stok, dan siapa yang mencatatnya." aksi={lihat("/pergerakan", "Lihat semua")}>
          <Tabel
            keterangan="Pergerakan stok terakhir"
            baris={pergerakanTerakhir}
            bisaDibuka
            kosong={<p className="text-redup">Belum ada pergerakan stok yang dicatat.</p>}
            kolom={[
              {
                judul: "Barang",
                isi: (g) => (
                  <>
                    <TautanBaris href={`/barang/${g.barang.id}`}>{g.barang.nama}</TautanBaris>
                    <Rincian>{labelSumber(g)}, {g.gudang.nama}</Rincian>
                    <Rincian hanyaHp>Oleh {g.dicatatOleh.nama}</Rincian>
                  </>
                ),
              },
              { judul: "Jumlah", angka: true, isi: (g) => <JumlahGerak jumlah={g.jumlah} satuan={g.barang.satuan} /> },
              { judul: "Dicatat oleh", tampil: "lebar", isi: (g) => <Pencatat {...g} /> },
            ]}
          />
        </Bagian>

        <Bagian id="stok-menipis" className="lg:col-span-2" judul="Barang hampir habis" keterangan="Garis tegak menandai stok minimum.">
          <Tabel
            keterangan="Barang hampir habis"
            baris={stokMenipis}
            bisaDibuka
            kosong={<p className="text-redup">Semua barang masih di atas stok minimum.</p>}
            kolom={[
              { judul: "Barang", isi: (b) => <><TautanBaris href={`/barang/${b.id}`}>{b.nama}</TautanBaris><Rincian>{b.kode}</Rincian></> },
              { judul: "Sisa", angka: true, isi: (b) => <SelStok jumlah={b.jumlah} minimum={b.stokMinimum} satuan={b.satuan} /> },
            ]}
          />
        </Bagian>
      </div>

      {penjualanHarian && (
        <Bagian id="penjualan-harian" className="mt-10" judul="Penjualan per hari" keterangan={`30 hari terakhir berjumlah ${formatRupiah(total30Hari)}, sebelum pajak.`}>
          <div className="kotak px-4 pt-8 pb-4">
            <GrafikRupiahHarian
              ringkasan={`Penjualan per hari selama 30 hari terakhir, jumlahnya ${formatRupiah(total30Hari)}. Gunakan tombol panah untuk membaca tiap hari.`}
              titik={penjualanHarian.map((p) => ({ label: formatTanggal(p.tanggal), nilai: Number(p.nilai), teks: formatRupiah(p.nilai) }))}
            />
          </div>
        </Bagian>
      )}

      {tagihanLewat && (
        <Bagian id="tagihan-lewat" className="mt-10" judul="Tagihan lewat jatuh tempo" keterangan={`Belum dibayar pelanggan: ${formatRupiah(totalTunggakan)}.`}>
          <Tabel
            keterangan="Tagihan lewat jatuh tempo"
            baris={tagihanLewat}
            kosong={<p className="text-redup">Tidak ada tagihan yang lewat jatuh tempo.</p>}
            kolom={[
              { judul: "Pelanggan", isi: (t) => <>{t.pelanggan.nama}<Rincian hanyaHp>{t.nomor}</Rincian><Rincian hanyaHp>Terlambat {selisihHari(t.jatuhTempo, hariIni)} hari</Rincian></> },
              { judul: "Nomor", tampil: "lebar", isi: (t) => t.nomor },
              { judul: "Jatuh tempo", tampil: "lebar", isi: (t) => formatTanggalKalender(t.jatuhTempo) },
              { judul: "Terlambat", tampil: "lebar", angka: true, isi: (t) => `${selisihHari(t.jatuhTempo, hariIni)} hari` },
              { judul: "Sisa tagihan", angka: true, isi: (t) => formatRupiah(t.sisa) },
            ]}
          />
        </Bagian>
      )}

      {(pembelianMenunggu || opnameMenunggu) && (
        <div className="mt-10 grid items-start gap-x-8 gap-y-10 lg:grid-cols-2">
          {pembelianMenunggu && (
            <Bagian id="pembelian-menunggu" judul="Pesanan menunggu persetujuan" keterangan="Pembelian yang nilainya di atas batas di Pengaturan.">
              <Tabel
                keterangan="Pesanan pembelian menunggu persetujuan"
                baris={pembelianMenunggu}
                kosong={<p className="text-redup">Tidak ada pesanan yang menunggu persetujuan.</p>}
                kolom={[
                  { judul: "Pemasok", isi: (p) => <>{p.pemasok.nama}<Rincian>{p.nomor}, {formatTanggal(p.tanggal)}</Rincian></> },
                  { judul: "Nilai", angka: true, isi: (p) => formatRupiah(p.total) },
                ]}
              />
            </Bagian>
          )}
          {opnameMenunggu && (
            <Bagian id="opname-menunggu" judul="Opname menunggu persetujuan" keterangan="Stok baru berubah setelah Pemilik menyetujui.">
              <Tabel
                keterangan="Stok opname menunggu persetujuan"
                baris={opnameMenunggu}
                kosong={<p className="text-redup">Tidak ada stok opname yang menunggu persetujuan.</p>}
                kolom={[
                  { judul: "Opname", isi: (o) => <>{o.nomor}<Rincian>{o.gudang.nama}, {formatTanggal(o.tanggal)}</Rincian></> },
                  { judul: "Dihitung oleh", isi: (o) => o.dibuatOleh.nama },
                ]}
              />
            </Bagian>
          )}
        </div>
      )}

      {penjualan && (
        <Bagian id="penjualan-bulan-ini" className="mt-10" judul="Penjualan bulan ini" keterangan={`${formatAngka(penjualan.length)} surat jalan, sebelum pajak.`}>
          <Tabel
            keterangan="Penjualan bulan ini"
            baris={penjualan}
            gulir={penjualan.length > 10}
            kosong={<p className="text-redup">Belum ada barang yang dikirim bulan ini.</p>}
            kolom={[
              { judul: "Pelanggan", isi: (p) => <>{p.pelanggan}<Rincian hanyaHp>{p.nomor}</Rincian><Rincian hanyaHp>{formatTanggal(p.tanggal)}</Rincian></> },
              { judul: "Surat jalan", tampil: "lebar", isi: (p) => p.nomor },
              { judul: "Tanggal", tampil: "lebar", isi: (p) => formatTanggal(p.tanggal) },
              { judul: "Nilai", angka: true, isi: (p) => formatRupiah(p.nilai) },
            ]}
          />
        </Bagian>
      )}
    </main>
  );
}
