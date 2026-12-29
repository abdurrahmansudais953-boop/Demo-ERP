import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { JejakDokumen, Keterangan, PihakDanStatus, Pemberitahuan, TabelItem } from "@/components/dokumen/rincian";
import { KepalaHalaman } from "@/components/halaman";
import { Rincian, Tabel } from "@/components/tabel";
import { formatRupiah } from "@/lib/format";
import { statusBayarLabel } from "@/lib/label";
import { formatTanggal, formatTanggalKalender, tanggalWib } from "@/lib/tanggal";
import { tautanWhatsapp } from "@/lib/whatsapp";
import { boleh } from "@/server/hak-akses";
import { wajibIzin } from "@/server/sesi";
import { ambilTagihan } from "@/server/tagihan";
import { namaUsaha } from "@/server/usaha";
import { kirimBatalTagihan } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Rincian tagihan" };

export default async function HalamanRincianTagihan({ params }: PageProps<"/tagihan/[id]">) {
  const { peran } = await wajibIzin("tagihan:lihat");
  const [t, usaha] = await Promise.all([ambilTagihan((await params).id), namaUsaha()]);
  if (!t) notFound();
  const { suratJalan, pelanggan, pembayaran } = t;
  const pesanan = suratJalan.pesananJual;
  const terbuka = t.status === "BELUM_DIBAYAR" || t.status === "DIBAYAR_SEBAGIAN";
  const hariIni = tanggalWib(new Date());
  const pesanWa = `Halo ${pelanggan.kontak}, kami dari ${usaha} mengingatkan tagihan ${t.nomor} sebesar ${formatRupiah(t.total - t.dibayar)}, ${t.jatuhTempo < hariIni ? "sudah lewat" : "akan"} jatuh tempo ${formatTanggalKalender(t.jatuhTempo)}. Terima kasih.`;
  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`Tagihan ${t.nomor}`}
        keterangan={<PihakDanStatus pihak={pelanggan} status={statusBayarLabel(t, hariIni)} />}
        kembali={{ alamat: "/tagihan", nama: "tagihan" }}
        aksi={
          terbuka && (
            <>
              <a href={tautanWhatsapp(pelanggan.telepon, pesanWa)} target="_blank" rel="noopener noreferrer" className="tombol-utama">Ingatkan lewat WhatsApp</a>
              {boleh(peran, "tagihan:kelola") && t.dibayar === 0n && (
                <DialogAlasan aksi={kirimBatalTagihan} kunci={{ nama: "id", nilai: t.id }} tombol="Batalkan tagihan" judul={`Batalkan ${t.nomor}?`} keterangan="Tagihan yang dibatalkan tetap tersimpan. Surat jalannya bisa ditagih lagi." label="Alasan pembatalan" menunggu="Membatalkan..." />
              )}
            </>
          )
        }
      />
      {t.alasanBatal && <Pemberitahuan masalah judul="Sudah dibatalkan">Alasannya: {t.alasanBatal}</Pemberitahuan>}
      <JejakDokumen
        langkah={[
          ...(pesanan.penawaran ? [{ nama: "Penawaran", isi: [{ nomor: pesanan.penawaran.nomor, alamat: `/penawaran/${pesanan.penawaran.id}` }] }] : []),
          { nama: "Pesanan", isi: [{ nomor: pesanan.nomor, alamat: `/pesanan/${pesanan.id}` }] },
          { nama: "Surat jalan", isi: [{ nomor: suratJalan.nomor, alamat: `/surat-jalan/${suratJalan.id}` }] },
          { nama: "Tagihan", isi: [{ nomor: t.nomor }], sekarang: true },
        ]}
      />
      <Keterangan
        isi={[
          { nama: "Tanggal", nilai: formatTanggal(t.tanggal) },
          { nama: "Jatuh tempo", nilai: formatTanggalKalender(t.jatuhTempo) },
          { nama: "Kontak", nilai: `${pelanggan.kontak}, ${pelanggan.telepon}` },
          { nama: "Dibuat oleh", nilai: t.dibuatOleh.nama },
        ]}
      />
      <TabelItem item={suratJalan.item} uang={t} dibayar={t.dibayar} />
      {pembayaran.length > 0 && (
        <section aria-labelledby="judul-pembayaran" className="mt-10">
          <h2 id="judul-pembayaran" className="mb-3 text-lg font-semibold">Pembayaran masuk</h2>
          <Tabel
            keterangan="Pembayaran masuk"
            baris={pembayaran}
            kolom={[
              { judul: "Nomor", isi: (b) => <>{b.nomor}<Rincian hanyaHp>{formatTanggal(b.tanggal)}, {b.metode === "TUNAI" ? "tunai" : "transfer"}</Rincian></> },
              { judul: "Tanggal", tampil: "lebar", isi: (b) => formatTanggal(b.tanggal) },
              { judul: "Cara bayar", tampil: "lebar", isi: (b) => (b.metode === "TUNAI" ? "Tunai" : "Transfer") },
              { judul: "Dicatat oleh", tampil: "lebar", isi: (b) => b.dibuatOleh.nama },
              { judul: "Jumlah", angka: true, isi: (b) => formatRupiah(b.jumlah) },
            ]}
          />
        </section>
      )}
    </main>
  );
}
