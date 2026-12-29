import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BatangStok } from "@/components/batang-stok";
import { GrafikStok } from "@/components/grafik";
import { KepalaHalaman } from "@/components/halaman";
import { PembagiHalaman } from "@/components/pembagi-halaman";
import { JumlahGerak } from "@/components/sel-stok";
import { type Kolom, Rincian, Tabel } from "@/components/tabel";
import { PER_HALAMAN, nomorHalaman, satu, susunAlamat } from "@/lib/alamat";
import { formatAngka, formatRupiah } from "@/lib/format";
import { labelSumber } from "@/lib/label";
import { formatJam, formatTanggal, formatTanggalKalender } from "@/lib/tanggal";
import { ambilBarang, kartuStok, riwayatSisa } from "@/server/barang";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";

export async function generateMetadata({ params }: PageProps<"/barang/[id]">): Promise<Metadata> {
  const { peran } = await wajibIzin("stok:lihat");
  const barang = await ambilBarang((await params).id, peran);
  return { title: barang ? `Kartu stok ${barang.nama}` : "Barang tidak ditemukan" };
}

function Keterangan({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-redup">{judul}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

export default async function HalamanKartuStok({ params, searchParams }: PageProps<"/barang/[id]">) {
  const { peran } = await wajibIzin("stok:lihat");
  const { id } = await params;
  const p = await searchParams;
  const barang = await ambilBarang(id, peran);
  if (!barang) notFound();
  const gudang = barang.saldo.find((s) => s.id === satu(p.gudang));
  const [kartu, riwayat] = await Promise.all([kartuStok(id, gudang?.id, nomorHalaman(p.halaman)), riwayatSisa(id, gudang?.id)]);
  const baru = satu(p.baru);
  const catatanBaru = baru ? kartu.baris.find((b) => b.sumberNomor === baru) : undefined;
  const { satuan } = barang;
  const jalur = `/barang/${id}`;
  type Baris = (typeof kartu.baris)[number];

  const kolom: Kolom<Baris>[] = [
    {
      judul: "Tanggal",
      isi: (k) => (
        <>
          <span className="whitespace-nowrap">{formatTanggal(k.tanggal)}</span>
          <Rincian>{formatJam(k.tanggal)}</Rincian>
          <Rincian hanyaHp>{labelSumber(k)}</Rincian>
          {!gudang && <Rincian hanyaHp>{k.gudang.nama}</Rincian>}
          <Rincian hanyaHp>Oleh {k.dicatatOleh.nama}</Rincian>
        </>
      ),
    },
    {
      judul: "Jenis",
      tampil: "lebar",
      isi: (k) => (
        <>
          {labelSumber(k)}
          <Rincian>{gudang ? k.sumberNomor : `${k.sumberNomor}, ${k.gudang.nama}`}</Rincian>
          {k.catatan && k.catatan !== labelSumber(k) && <Rincian>{k.catatan}</Rincian>}
        </>
      ),
    },
    { judul: "Masuk", tampil: "lebar", angka: true, className: "border-l border-garis", isi: (k) => (k.jumlah > 0 ? formatAngka(k.jumlah) : "") },
    { judul: "Keluar", tampil: "lebar", angka: true, className: "border-l border-garis", isi: (k) => (k.jumlah < 0 ? formatAngka(-k.jumlah) : "") },
    { judul: "Jumlah", tampil: "hp", angka: true, isi: (k) => <JumlahGerak jumlah={k.jumlah} /> },
    { judul: "Sisa", angka: true, className: "md:border-x md:border-garis", isi: (k) => <span className="font-semibold">{formatAngka(k.sisa)}</span> },
    { judul: "Dicatat oleh", tampil: "lebar", isi: (k) => k.dicatatOleh.nama },
  ];

  return (
    <main className="halaman">
      <KepalaHalaman
        judul={barang.nama}
        keterangan={`${barang.kode}, ${barang.kategori}`}
        kembali={{ alamat: "/barang", nama: "daftar barang" }}
        aksi={
          <>
            {boleh(peran, "barang:kelola") && <Link href={`${jalur}/ubah`} className="tombol-biasa">Ubah barang</Link>}
            {boleh(peran, "stok:catat") && <Link href={`/pergerakan/catat?barang=${id}`} className="tombol-utama">Catat pergerakan</Link>}
          </>
        }
      />

      {catatanBaru && (
        <p role="status" className="mb-6 rounded-lg bg-biru-muda px-4 py-3 text-biru-tua">
          <span className="font-semibold">{catatanBaru.sumberNomor} tercatat.</span> Stok sekarang {formatAngka(barang.jumlah)} {satuan}.{" "}
          <Link href={`/pergerakan/${catatanBaru.sumberNomor}`} className="tautan">Lihat catatannya</Link>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section aria-labelledby="judul-stok" className="kotak p-4 sm:p-6 lg:col-span-2">
          <h2 id="judul-stok" className="text-redup">Stok sekarang</h2>
          <p className="mt-1 flex items-baseline gap-2">
            <span className={`text-4xl leading-tight font-semibold tabular-nums ${barang.jumlah < barang.stokMinimum ? "text-merah" : ""}`}>{formatAngka(barang.jumlah)}</span>
            <span className="text-lg text-redup">{satuan}</span>
          </p>
          <BatangStok jumlah={barang.jumlah} minimum={barang.stokMinimum} className="mt-4" />
          <p className={`mt-3 text-sm ${barang.jumlah < barang.stokMinimum ? "text-merah" : "text-redup"}`}>
            {barang.jumlah < barang.stokMinimum
              ? `Kurang ${formatAngka(barang.stokMinimum - barang.jumlah)} ${satuan} dari stok minimum ${formatAngka(barang.stokMinimum)}.`
              : `Stok minimum ${formatAngka(barang.stokMinimum)} ${satuan}.`}
          </p>
          <dl className="mt-4 divide-y divide-garis border-t border-garis">
            {barang.saldo.map((s) => (
              <Keterangan key={s.id} judul={s.nama}>
                {formatAngka(s.jumlah)} {satuan}
                {s.dipesan > 0 && <span className="block text-sm font-normal text-redup">{formatAngka(s.dipesan)} sudah dipesan</span>}
              </Keterangan>
            ))}
            <Keterangan judul="Harga jual">{formatRupiah(barang.hargaJual)}</Keterangan>
            {barang.modal && (
              <>
                <Keterangan judul="Harga pokok rata-rata">{formatRupiah(barang.modal.hargaPokok)}</Keterangan>
                <Keterangan judul="Nilai persediaan">{formatRupiah(barang.modal.nilai)}</Keterangan>
              </>
            )}
          </dl>
        </section>

        <section aria-labelledby="judul-grafik" className="kotak flex flex-col p-4 sm:p-6 lg:col-span-3">
          <h2 id="judul-grafik" className="font-semibold">Sisa stok 90 hari terakhir</h2>
          <p className="mb-6 text-redup">{gudang ? gudang.nama : "Semua gudang"}, dalam {satuan}</p>
          <GrafikStok
            ringkasan={`Sisa stok 90 hari terakhir, sekarang ${formatAngka(riwayat.at(-1)?.sisa ?? 0)} ${satuan}. Gunakan tombol panah untuk membaca tiap hari.`}
            minimum={barang.stokMinimum}
            titik={riwayat.map((r) => ({ label: formatTanggalKalender(r.tanggal), nilai: r.sisa, teks: `${formatAngka(r.sisa)} ${satuan}` }))}
          />
        </section>
      </div>

      <section id="kartu" aria-labelledby="judul-kartu" className="mt-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 id="judul-kartu" className="text-lg font-semibold">Kartu stok</h2>
          <nav aria-label="Gudang di kartu stok" className="flex gap-1 rounded-md border border-garis bg-white p-1 max-sm:w-full">
            {[{ id: undefined, nama: "Semua" }, ...barang.saldo].map((g) => (
              <Link
                key={g.nama}
                href={susunAlamat(jalur, {}, { gudang: g.id })}
                scroll={false}
                aria-current={g.id === gudang?.id ? "true" : undefined}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded px-3 text-center text-sm whitespace-nowrap hover:bg-dasar aria-[current=true]:bg-biru-muda aria-[current=true]:font-semibold aria-[current=true]:text-biru"
              >
                {g.nama}
              </Link>
            ))}
          </nav>
        </div>
        <Tabel
          keterangan={`Kartu stok ${barang.nama}`}
          kolom={kolom}
          baris={kartu.baris}
          sorot={(k) => k.sumberNomor === baru}
          kosong={<p className="text-redup">Belum ada pergerakan{gudang ? ` di ${gudang.nama}` : ""}. Catat barang masuk untuk mengisi stok pertama.</p>}
        />
        <PembagiHalaman halaman={kartu.halaman} banyak={kartu.banyak} perHalaman={PER_HALAMAN} satuan="catatan" alamat={(n) => susunAlamat(jalur, { gudang: gudang?.id }, { halaman: n > 1 ? String(n) : undefined })} />
      </section>
    </main>
  );
}
