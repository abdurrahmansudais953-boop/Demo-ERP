import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { JejakDokumen, Keterangan, PihakDanStatus, Pemberitahuan, TabelItem } from "@/components/dokumen/rincian";
import { KepalaHalaman } from "@/components/halaman";
import { TombolAksi } from "@/components/tombol-aksi";
import { STATUS_PESANAN } from "@/lib/label";
import { formatWaktu } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { ambilPesanan } from "@/server/penjualan";
import { wajibIzin } from "@/server/sesi";
import { kirimPeriksaStok, kirimTutupPesanan } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Rincian pesanan" };

export default async function HalamanRincianPesanan({ params }: PageProps<"/pesanan/[id]">) {
  const { peran } = await wajibIzin("penjualan:lihat");
  const p = await ambilPesanan((await params).id);
  if (!p) notFound();
  const terbuka = ["DITAHAN", "DISETUJUI", "DIKIRIM_SEBAGIAN"].includes(p.status);
  const sebagian = p.status === "DIKIRIM_SEBAGIAN";
  const lihatTagihan = boleh(peran, "tagihan:lihat");
  const tagihan = p.suratJalan.flatMap((s) => s.tagihan);
  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`Pesanan ${p.nomor}`}
        keterangan={<PihakDanStatus pihak={p.pelanggan} status={STATUS_PESANAN[p.status]} />}
        kembali={{ alamat: "/pesanan", nama: "pesanan" }}
        aksi={
          boleh(peran, "penjualan:buat") && terbuka && (
            <>
              {p.status === "DITAHAN" ? (
                <TombolAksi aksi={kirimPeriksaStok} id={p.id} teks="Periksa stok lagi" menunggu="Memeriksa..." />
              ) : (
                <Link href={`/pesanan/${p.id}/kirim`} className="tombol-utama">Buat surat jalan</Link>
              )}
              <DialogAlasan
                aksi={kirimTutupPesanan}
                kunci={{ nama: "id", nilai: p.id }}
                tombol={sebagian ? "Tutup sisanya" : "Batalkan pesanan"}
                judul={sebagian ? `Tutup sisa ${p.nomor}?` : `Batalkan ${p.nomor}?`}
                keterangan={sebagian ? "Barang yang belum dikirim tidak jadi dikirim, dan stoknya bebas dipakai pesanan lain." : "Stok yang disisihkan untuk pesanan ini bebas dipakai pesanan lain."}
                label={sebagian ? "Alasan ditutup" : "Alasan pembatalan"}
                menunggu={sebagian ? "Menutup..." : "Membatalkan..."}
              />
            </>
          )
        }
      />
      {p.alasanDitahan && <Pemberitahuan masalah judul="Pesanan ditahan">{p.alasanDitahan} Tekan Periksa stok lagi setelah barangnya datang.</Pemberitahuan>}
      {p.alasanBatal && <Pemberitahuan judul={p.status === "DIBATALKAN" ? "Pesanan dibatalkan" : "Sisa pesanan ditutup"}>{p.alasanBatal}</Pemberitahuan>}
      <JejakDokumen
        langkah={[
          ...(p.penawaran ? [{ nama: "Penawaran", isi: [{ nomor: p.penawaran.nomor, alamat: `/penawaran/${p.penawaran.id}` }] }] : []),
          { nama: "Pesanan", isi: [{ nomor: p.nomor }], sekarang: true },
          { nama: "Surat jalan", isi: p.suratJalan.map((s) => ({ nomor: s.nomor, alamat: `/surat-jalan/${s.id}`, keterangan: s.status === "DIBATALKAN" ? "Dibatalkan" : undefined })) },
          { nama: "Tagihan", isi: tagihan.map((t) => ({ nomor: t.nomor, alamat: lihatTagihan ? `/tagihan/${t.id}` : undefined })) },
        ]}
      />
      <Keterangan
        isi={[
          { nama: "Dibuat", nilai: formatWaktu(p.tanggal) },
          { nama: "Dibuat oleh", nilai: p.dibuatOleh.nama },
          { nama: "Dikirim dari", nilai: p.gudang.nama },
          { nama: "Catatan", nilai: p.catatan },
        ]}
      />
      <TabelItem item={p.item} uang={p} terpenuhi={{ judul: "Terkirim", nilai: (i) => i.dikirim }} />
    </main>
  );
}
