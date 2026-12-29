import Link from "next/link";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { Status } from "@/components/status";
import { formatAngka, formatPersen, formatRupiah } from "@/lib/format";
import type { LabelStatus } from "@/lib/label";

/** Nama pihak dan status dokumen di bawah judul halaman. */
export function PihakDanStatus({ pihak, status }: { pihak: { nama: string; kota: string }; status: LabelStatus }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {pihak.nama}, {pihak.kota}
      <Status {...status} />
    </span>
  );
}

type Langkah = { nama: string; isi: { nomor: string; alamat?: string; keterangan?: string }[]; sekarang?: boolean };

/** Perjalanan satu transaksi dari dokumen pertama sampai terakhir, masing-masing bisa dibuka. */
export function JejakDokumen({ langkah }: { langkah: Langkah[] }) {
  return (
    <nav aria-label="Jejak dokumen" className="mb-6">
      <ol className="kotak divide-y divide-garis overflow-hidden md:flex md:divide-x md:divide-y-0">
        {langkah.map((l) => (
          <li key={l.nama} aria-current={l.sekarang ? "step" : undefined} className={`flex min-w-0 items-baseline justify-between gap-4 px-4 py-2.5 md:flex-1 md:flex-col md:justify-start md:gap-0.5 md:py-3 ${l.sekarang ? "bg-biru-muda" : ""}`}>
            <span className="text-sm text-redup">{l.nama}</span>
            <span className="text-right md:text-left">
              {l.isi.length === 0 && <span className="text-redup">Belum ada</span>}
              {l.isi.map((d) => (
                <span key={d.nomor} className="block">
                  {d.alamat ? <Link href={d.alamat} className="tautan inline-flex min-h-8 items-center whitespace-nowrap">{d.nomor}</Link> : <span className={`inline-flex min-h-8 items-center whitespace-nowrap ${l.sekarang ? "font-semibold" : ""}`}>{d.nomor}</span>}
                  {d.keterangan && <span className="ml-2 text-sm text-redup">{d.keterangan}</span>}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pemberitahuan({ judul, masalah, children }: { judul: string; masalah?: boolean; children: React.ReactNode }) {
  return (
    <div role="status" className={`mb-6 rounded-lg px-4 py-3 ${masalah ? "bg-merah-muda" : "bg-biru-muda"}`}>
      <p className={`font-semibold ${masalah ? "text-merah" : "text-biru"}`}>{judul}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

export function Keterangan({ isi }: { isi: { nama: string; nilai: React.ReactNode }[] }) {
  return (
    <dl className="mb-6 grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-4">
      {isi.filter((i) => i.nilai).map((i) => (
        <div key={i.nama} className="min-w-0">
          <dt className="text-sm text-redup">{i.nama}</dt>
          <dd className="break-words">{i.nilai}</dd>
        </div>
      ))}
    </dl>
  );
}

type Item = { id: string; barangId: string; barang: { nama: string; kode: string; satuan: string }; jumlah: number; harga: bigint | null };
type Uang = { subtotal: bigint; pajak: bigint; total: bigint; pajakBasisPoin: number };
type PropsTabelItem<T> = { item: T[]; uang: Uang | null; dibayar?: bigint; terpenuhi?: { judul: string; nilai: (item: T) => number } };

export function TabelItem<T extends Item>({ item, uang, terpenuhi, dibayar }: PropsTabelItem<T>) {
  const jumlah = (i: T) => `${formatAngka(i.jumlah)} ${i.barang.satuan}`;
  return (
    <section aria-label="Isi dokumen">
      <Tabel
        keterangan="Isi dokumen"
        baris={item}
        bisaDibuka
        kolom={[
          {
            judul: "Barang",
            isi: (i) => (
              <>
                <TautanBaris href={`/barang/${i.barangId}`}>{i.barang.nama}</TautanBaris>
                <Rincian>{i.barang.kode}</Rincian>
                {uang && i.harga !== null && <Rincian hanyaHp>{jumlah(i)} x {formatRupiah(i.harga)}</Rincian>}
                {uang && terpenuhi && <Rincian hanyaHp>{terpenuhi.judul} {formatAngka(terpenuhi.nilai(i))}</Rincian>}
              </>
            ),
          },
          { judul: "Jumlah", angka: true, tampil: uang ? "lebar" : undefined, isi: jumlah },
          ...(terpenuhi ? [{ judul: terpenuhi.judul, angka: true, tampil: uang ? ("lebar" as const) : undefined, isi: (i: T) => formatAngka(terpenuhi.nilai(i)) }] : []),
          ...(uang
            ? [
                { judul: "Harga", angka: true, tampil: "lebar" as const, isi: (i: T) => formatRupiah(i.harga ?? 0n) },
                { judul: "Nilai", angka: true, isi: (i: T) => formatRupiah(BigInt(i.jumlah) * (i.harga ?? 0n)) },
              ]
            : []),
        ]}
      />
      {uang && <RingkasanUang {...uang} dibayar={dibayar} />}
    </section>
  );
}

export function RingkasanUang({ subtotal, pajak, total, pajakBasisPoin, dibayar }: Uang & { dibayar?: bigint }) {
  const baris = (nama: string, nilai: bigint) => (
    <div className="flex justify-between gap-6">
      <dt className="text-redup">{nama}</dt>
      <dd>{formatRupiah(nilai)}</dd>
    </div>
  );
  const tebal = (nama: string, nilai: bigint) => (
    <div className="flex items-baseline justify-between gap-6 border-t border-garis pt-2 text-lg font-semibold">
      <dt>{nama}</dt>
      <dd>{formatRupiah(nilai)}</dd>
    </div>
  );
  return (
    <dl className="mt-4 ml-auto w-full space-y-1.5 px-4 tabular-nums sm:max-w-80">
      {baris("Jumlah", subtotal)}
      {pajakBasisPoin > 0 && baris(`Pajak ${formatPersen(pajakBasisPoin)}%`, pajak)}
      {dibayar ? (
        <>
          {baris("Total", total)}
          {baris("Sudah dibayar", dibayar)}
          {tebal("Sisa", total - dibayar)}
        </>
      ) : (
        tebal("Total", total)
      )}
    </dl>
  );
}
