import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DialogAlasan } from "@/components/dialog-alasan";
import { Keterangan, PihakDanStatus, Pemberitahuan, TabelItem } from "@/components/dokumen/rincian";
import { KepalaHalaman } from "@/components/halaman";
import { Status } from "@/components/status";
import { TombolAksi } from "@/components/tombol-aksi";
import { formatAngka, formatRupiah } from "@/lib/format";
import { STATUS_PEMBELIAN, statusBayarLabel } from "@/lib/label";
import { formatTanggalKalender, formatWaktu, tanggalWib } from "@/lib/tanggal";
import { boleh } from "@/server/hak-akses";
import { ambilPembelian } from "@/server/pembelian";
import { ambilPengaturan } from "@/server/pengaturan";
import { wajibIzin } from "@/server/sesi";
import { kirimBatalPenerimaan, kirimSetuju, kirimTolak, kirimTutupPembelian } from "../../aksi-dagang";

export const metadata: Metadata = { title: "Rincian pembelian" };

export default async function HalamanRincianPembelian({ params }: PageProps<"/pembelian/[id]">) {
  const { peran } = await wajibIzin("pembelian:lihat");
  const p = await ambilPembelian((await params).id, peran);
  if (!p) notFound();
  const { status, uang } = p;
  const bisa = { buat: boleh(peran, "pembelian:buat"), setujui: boleh(peran, "pembelian:setujui"), terima: boleh(peran, "penerimaan:catat") };
  const menunggu = status === "MENUNGGU_PERSETUJUAN";
  const ditunggu = status === "DISETUJUI" || status === "DITERIMA_SEBAGIAN";
  const sebagian = status === "DITERIMA_SEBAGIAN";
  const batas = menunggu && uang ? (await ambilPengaturan()).batasPersetujuanBeli : null;
  const hariIni = tanggalWib(new Date());
  const id = { nama: "id", nilai: p.id };
  return (
    <main className="halaman">
      <KepalaHalaman
        judul={`Pembelian ${p.nomor}`}
        keterangan={<PihakDanStatus pihak={p.pemasok} status={STATUS_PEMBELIAN[status]} />}
        kembali={{ alamat: "/pembelian", nama: "pembelian" }}
        aksi={
          <>
            {menunggu && bisa.setujui && (
              <>
                <TombolAksi aksi={kirimSetuju} id={p.id} teks="Setujui pesanan" menunggu="Menyetujui..." />
                <DialogAlasan aksi={kirimTolak} kunci={id} tombol="Tolak pesanan" judul={`Tolak ${p.nomor}?`} keterangan="Pesanan yang ditolak tidak bisa diterima barangnya. Alasannya terlihat oleh pembuatnya." label="Alasan ditolak" menunggu="Menolak..." />
              </>
            )}
            {status === "DRAF" && bisa.buat && <Link href={`/pembelian/${p.id}/ubah`} className="tombol-utama">Lanjutkan draf</Link>}
            {ditunggu && bisa.terima && <Link href={`/pembelian/${p.id}/terima`} className="tombol-utama">Terima barang</Link>}
            {bisa.buat && (ditunggu || status === "DRAF" || (menunggu && !bisa.setujui)) && (
              <DialogAlasan
                aksi={kirimTutupPembelian}
                kunci={id}
                tombol={sebagian ? "Tutup sisanya" : "Batalkan pesanan"}
                judul={sebagian ? `Tutup sisa ${p.nomor}?` : `Batalkan ${p.nomor}?`}
                keterangan={sebagian ? "Barang yang belum datang tidak ditunggu lagi. Yang sudah diterima tidak berubah." : "Pesanan yang dibatalkan tetap tersimpan, tetapi barangnya tidak bisa diterima."}
                label={sebagian ? "Alasan ditutup" : "Alasan pembatalan"}
                menunggu={sebagian ? "Menutup..." : "Membatalkan..."}
              />
            )}
          </>
        }
      />
      {batas !== null && uang && (
        <Pemberitahuan judul="Menunggu persetujuan Pemilik">Nilainya {formatRupiah(uang.total)}, di atas batas {formatRupiah(batas)} yang diatur di Pengaturan.</Pemberitahuan>
      )}
      {p.alasanTutup && <Pemberitahuan masalah={status === "DITOLAK"} judul={status === "DITOLAK" ? "Pesanan ditolak" : status === "DIBATALKAN" ? "Pesanan dibatalkan" : "Sisa pesanan ditutup"}>{p.alasanTutup}</Pemberitahuan>}
      <Keterangan
        isi={[
          { nama: "Dibuat", nilai: formatWaktu(p.tanggal) },
          { nama: "Dibuat oleh", nilai: p.dibuatOleh.nama },
          { nama: "Dikirim ke", nilai: p.gudang.nama },
          { nama: "Disetujui", nilai: p.disetujuiOleh && p.disetujuiPada && `${p.disetujuiOleh.nama}, ${formatWaktu(p.disetujuiPada)}` },
          { nama: "Catatan", nilai: p.catatan },
        ]}
      />
      <TabelItem item={p.item} uang={uang} terpenuhi={{ judul: "Diterima", nilai: (i) => i.diterima }} />

      {(p.penerimaan.length > 0 || ditunggu) && (
        <section aria-labelledby="judul-penerimaan" className="mt-10">
          <h2 id="judul-penerimaan" className="mb-3 text-lg font-semibold">Penerimaan barang</h2>
          <ul className="kotak divide-y divide-garis">
            {p.penerimaan.length === 0 && <li className="px-4 py-6 text-redup">Belum ada barang yang diterima.{bisa.terima && " Tekan Terima barang setelah barangnya datang."}</li>}
            {p.penerimaan.map((t) => (
              <li key={t.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p><Link href={`/pergerakan/${t.nomor}`} className="tautan">{t.nomor}</Link></p>
                  <p className="mt-0.5 text-sm text-redup">{t.oleh}, {formatWaktu(t.tanggal)}</p>
                  <p className="mt-1.5">{t.isi.map((i) => `${formatAngka(i.jumlah)} ${i.satuan} ${i.nama}`).join(", ")}</p>
                  {t.catatan && <p className="mt-0.5 text-sm text-redup">{t.catatan}</p>}
                  {t.alasanBatal && <p className="mt-1 text-merah">Dibatalkan. {t.alasanBatal}</p>}
                </div>
                {t.utang && t.status === "DISAHKAN" && (
                  <div className="tabular-nums sm:text-right">
                    <p>Utang {formatRupiah(t.utang.total)}</p>
                    <p className="mt-0.5 mb-1.5 text-sm text-redup">Jatuh tempo {formatTanggalKalender(t.utang.jatuhTempo)}</p>
                    <Status {...statusBayarLabel(t.utang, hariIni)} />
                  </div>
                )}
                {bisa.terima && t.status === "DISAHKAN" && (!t.utang || t.utang.dibayar === 0n) && (
                  <DialogAlasan aksi={kirimBatalPenerimaan} kunci={{ nama: "id", nilai: t.id }} tombol="Batalkan penerimaan" judul={`Batalkan ${t.nomor}?`} keterangan="Stok dikurangi lagi lewat catatan pembalik, dan utangnya ikut dibatalkan." label="Alasan pembatalan" menunggu="Membatalkan..." />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
