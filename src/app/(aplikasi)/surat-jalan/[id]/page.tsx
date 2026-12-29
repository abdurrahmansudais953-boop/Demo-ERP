import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { JejakDokumen, Keterangan, Pemberitahuan, TabelItem } from "@/components/dokumen/rincian";
import { KepalaHalaman } from "@/components/halaman";
import { TombolAksi } from "@/components/tombol-aksi";
import { formatWaktu } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { hitungTotal } from "@/server/hitung/dokumen";
import { ambilSuratJalan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimBatalSuratJalan, kirimTagihan } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Rincian surat jalan" };

export default async function HalamanRincianSuratJalan({ params }: PageProps<"/surat-jalan/[id]">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const s = await ambilSuratJalan((await params).id);
  if (!s) notFound();
  const { pesananJual: pesanan, pelanggan } = s;
  const tagihan = s.tagihan[0];
  const sah = s.status === "DISAHKAN";
  const pajakBasisPoin = pesanan.pajakBasisPoin;
  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`Surat jalan ${s.nomor}`}
        keterangan={`${pelanggan.nama}, ${pelanggan.kota}`}
        kembali={{ alamat: "/surat-jalan", nama: "surat jalan" }}
        aksi={
          sah && !tagihan && (
            <>
              {boleh(peran, "tagihan:kelola") && <TombolAksi aksi={kirimTagihan} id={s.id} teks="Buat tagihan" menunggu="Membuat..." />}
              {boleh(peran, "surat-jalan:buat") && (
                <DialogAlasan aksi={kirimBatalSuratJalan} kunci={{ nama: "id", nilai: s.id }} tombol="Batalkan surat jalan" judul={`Batalkan ${s.nomor}?`} keterangan="Stok dikembalikan lewat catatan pembalik. Surat jalan aslinya tetap tersimpan." label="Alasan pembatalan" menunggu="Membatalkan..." />
              )}
            </>
          )
        }
      />
      {sah ? (
        <Pemberitahuan judul="Stok sudah berkurang">
          Dicatat {s.dibuatOleh.nama}, {formatWaktu(s.tanggal)}. <Link href={`/pergerakan/${s.nomor}`} className="tautan">Lihat catatan stoknya</Link>
        </Pemberitahuan>
      ) : (
        <Pemberitahuan masalah judul="Sudah dibatalkan">
          Stok sudah dikembalikan. Alasannya: {s.alasanBatal}. <Link href={`/pergerakan/${s.nomor}`} className="tautan">Lihat catatan stoknya</Link>
        </Pemberitahuan>
      )}
      <JejakDokumen
        langkah={[
          ...(pesanan.penawaran ? [{ nama: "Penawaran", isi: [{ nomor: pesanan.penawaran.nomor, alamat: `/penawaran/${pesanan.penawaran.id}` }] }] : []),
          { nama: "Pesanan", isi: [{ nomor: pesanan.nomor, alamat: `/pesanan/${pesanan.id}` }] },
          { nama: "Surat jalan", isi: [{ nomor: s.nomor }], sekarang: true },
          { nama: "Tagihan", isi: tagihan ? [{ nomor: tagihan.nomor, alamat: boleh(peran, "tagihan:lihat") ? `/tagihan/${tagihan.id}` : undefined }] : [] },
        ]}
      />
      <Keterangan
        isi={[
          { nama: "Dikirim dari", nilai: s.gudang.nama },
          { nama: "Alamat kirim", nilai: pelanggan.alamat },
          { nama: "Penerima", nilai: `${pelanggan.kontak}, ${pelanggan.telepon}` },
          { nama: "Catatan", nilai: s.catatan },
        ]}
      />
      <TabelItem item={s.item} uang={{ ...hitungTotal(s.item, pajakBasisPoin), pajakBasisPoin }} />
    </main>
  );
}
