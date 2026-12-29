import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { KepalaHalaman } from "@/components/halaman";
import { JumlahGerak } from "@/components/sel-stok";
import { Rincian, Tabel, TautanBaris } from "@/components/tabel";
import { formatAngka } from "@/lib/format";
import { LABEL_PERAN, labelSumber } from "@/lib/label";
import { formatWaktu } from "@/lib/tanggal";
import { ambilPergerakan } from "@/server/barang";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";
import { SUMBER_MANUAL } from "@/server/stok";
import { kirimPembatalan } from "../aksi";

export async function generateMetadata({ params }: PageProps<"/pergerakan/[nomor]">): Promise<Metadata> {
  return { title: `Pergerakan ${decodeURIComponent((await params).nomor)}` };
}

export default async function HalamanDokumenPergerakan({ params }: PageProps<"/pergerakan/[nomor]">) {
  const { peran } = await wajibIzin("stok:lihat");
  const nomor = decodeURIComponent((await params).nomor);
  const baris = await ambilPergerakan(nomor);
  const pertama = baris?.[0];
  if (!baris || !pertama) notFound();
  const pembalik = baris.find((b) => b.pembalik);
  const bisaDibatalkan = !pembalik && SUMBER_MANUAL.includes(pertama.sumberJenis) && boleh(peran, "stok:catat");

  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`${labelSumber(pertama)} ${nomor}`}
        keterangan={`Dicatat ${pertama.dicatatOleh.nama} (${LABEL_PERAN[pertama.dicatatOleh.peran]}), ${formatWaktu(pertama.tanggal)}`}
        kembali={{ alamat: "/pergerakan", nama: "pergerakan stok" }}
        aksi={
          bisaDibatalkan ? (
            <DialogAlasan aksi={kirimPembatalan} kunci={{ nama: "nomor", nilai: nomor }} tombol="Batalkan catatan" judul={`Batalkan ${nomor}?`} keterangan="Stok dikembalikan lewat catatan pembalik. Catatan aslinya tetap tersimpan di kartu stok." label="Alasan pembatalan" menunggu="Membatalkan..." />
          ) : (
            pertama.sumberJenis === "SURAT_JALAN" && boleh(peran, "penjualan:lihat") && <Link href={`/surat-jalan/${pertama.sumberId}`} className="tombol-biasa">Buka surat jalan</Link>
          )
        }
      />
      {pembalik && (
        <p role="status" className="mb-6 rounded-lg bg-merah-muda px-4 py-3">
          <span className="font-semibold text-merah">Sudah dibatalkan</span> oleh {pembalik.dicatatOleh.nama}, {formatWaktu(pembalik.tanggal)}. Catatan aslinya tetap disimpan.
        </p>
      )}
      <Tabel
        keterangan={`Isi catatan ${nomor}`}
        baris={baris}
        bisaDibuka
        kolom={[
          {
            judul: "Barang",
            isi: (b) => (
              <>
                <TautanBaris href={`/barang/${b.barang.id}`}>{b.barang.nama}</TautanBaris>
                <Rincian>{b.barang.kode}</Rincian>
                {b.catatan && <Rincian>{b.catatan}</Rincian>}
                <Rincian hanyaHp>{b.gudang.nama}</Rincian>
              </>
            ),
          },
          { judul: "Gudang", tampil: "lebar", isi: (b) => b.gudang.nama },
          { judul: "Jumlah", angka: true, isi: (b) => <JumlahGerak jumlah={b.jumlah} satuan={b.barang.satuan} /> },
          { judul: "Sisa di gudang", tampil: "lebar", angka: true, isi: (b) => formatAngka(b.sisaGudang) },
        ]}
      />
    </main>
  );
}
