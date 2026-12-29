import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { JejakDokumen, Keterangan, PihakDanStatus, TabelItem } from "@/components/dokumen/rincian";
import { KepalaHalaman } from "@/components/halaman";
import { formatAngka, formatRupiah } from "@/lib/format";
import { statusPenawaran } from "@/lib/label";
import { formatTanggal, formatTanggalKalender, tanggalWib } from "@/lib/tanggal";
import { tautanWhatsapp } from "@/lib/whatsapp";
import { boleh } from "@/server/hak-akses";
import { ambilPenawaran } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { namaUsaha } from "@/server/usaha";
import { kirimBatalPenawaran } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Rincian penawaran" };

export default async function HalamanRincianPenawaran({ params }: PageProps<"/penawaran/[id]">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const [p, usaha] = await Promise.all([ambilPenawaran((await params).id), namaUsaha()]);
  if (!p) notFound();
  const bolehUbah = boleh(peran, "penjualan:buat");
  const terbuka = p.status === "DRAF" || p.status === "TERKIRIM";
  const pesanWa = [
    `Halo ${p.pelanggan.kontak}, berikut penawaran ${p.nomor} dari ${usaha}:`,
    ...p.item.map((i) => `- ${i.barang.nama}, ${formatAngka(i.jumlah)} ${i.barang.satuan} x ${formatRupiah(i.harga)}`),
    `Total ${formatRupiah(p.total)}${p.pajakBasisPoin > 0 ? " termasuk pajak" : ""}, berlaku sampai ${formatTanggalKalender(p.berlakuSampai)}.`,
  ].join("\n");
  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`Penawaran ${p.nomor}`}
        keterangan={<PihakDanStatus pihak={p.pelanggan} status={statusPenawaran(p, tanggalWib(new Date()))} />}
        kembali={{ alamat: "/penawaran", nama: "penawaran" }}
        aksi={
          bolehUbah && terbuka && (
            <>
              {p.status === "TERKIRIM" ? (
                <>
                  <Link href={`/pesanan/baru?penawaran=${p.id}`} className="tombol-utama">Jadikan pesanan</Link>
                  <a href={tautanWhatsapp(p.pelanggan.telepon, pesanWa)} target="_blank" rel="noopener noreferrer" className="tombol-biasa">Buka di WhatsApp</a>
                </>
              ) : (
                <Link href={`/penawaran/${p.id}/ubah`} className="tombol-utama">Lanjutkan draf</Link>
              )}
              <DialogAlasan aksi={kirimBatalPenawaran} kunci={{ nama: "id", nilai: p.id }} tombol="Batalkan penawaran" judul={`Batalkan ${p.nomor}?`} keterangan="Penawaran yang dibatalkan tetap tersimpan, tetapi tidak bisa dijadikan pesanan." label="Alasan pembatalan" menunggu="Membatalkan..." />
            </>
          )
        }
      />
      <JejakDokumen
        langkah={[
          { nama: "Penawaran", isi: [{ nomor: p.nomor }], sekarang: true },
          { nama: "Pesanan", isi: p.pesananJual ? [{ nomor: p.pesananJual.nomor, alamat: `/pesanan/${p.pesananJual.id}` }] : [] },
        ]}
      />
      <Keterangan
        isi={[
          { nama: "Tanggal", nilai: formatTanggal(p.tanggal) },
          { nama: "Berlaku sampai", nilai: formatTanggalKalender(p.berlakuSampai) },
          { nama: "Kontak", nilai: `${p.pelanggan.kontak}, ${p.pelanggan.telepon}` },
          { nama: "Dibuat oleh", nilai: p.dibuatOleh.nama },
          { nama: "Catatan", nilai: p.catatan },
        ]}
      />
      <TabelItem item={p.item} uang={p} />
    </main>
  );
}
