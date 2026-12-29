import "server-only";
import type { Peran } from "@/generated/prisma/enums";
import { awalBulanWib, awalHariWib, HARI_MS, tanggalWib } from "@/lib/tanggal";
import { daftarPergerakan } from "./barang";
import { db } from "./db";
import { boleh } from "./hak-akses";
import { banyakBelumDitagih } from "./tagihan";

const HARI_GRAFIK = 30;
const BANYAK_PERGERAKAN = 6;

/** Data yang tidak boleh dilihat peran tersebut tidak diambil sama sekali. */
export async function ambilRingkasan(peran: Peran, sekarang = new Date()) {
  const awalBulan = awalBulanWib(sekarang);
  const awalGrafik = new Date(awalHariWib(sekarang).getTime() - (HARI_GRAFIK - 1) * HARI_MS);
  const [stokMenipis, pembelianMenunggu, opnameMenunggu, tagihanLewat, pengiriman, pergerakan] = await Promise.all([
    db().$queryRaw<{ id: string; kode: string; nama: string; satuan: string; stokMinimum: number; jumlah: number }[]>`
      SELECT b."id", b."kode", b."nama", b."satuan", b."stokMinimum", COALESCE(SUM(s."jumlah"), 0)::int AS "jumlah"
      FROM "barang" b LEFT JOIN "saldo_stok" s ON s."barangId" = b."id"
      WHERE b."dihapusPada" IS NULL
      GROUP BY b."id"
      HAVING COALESCE(SUM(s."jumlah"), 0) < b."stokMinimum"
      ORDER BY COALESCE(SUM(s."jumlah"), 0)::float / b."stokMinimum", b."kode"`,
    boleh(peran, "pembelian:setujui")
      ? db().pesananBeli.findMany({
          where: { status: "MENUNGGU_PERSETUJUAN", dihapusPada: null },
          select: { id: true, nomor: true, tanggal: true, total: true, pemasok: { select: { nama: true } } },
          orderBy: { tanggal: "asc" },
        })
      : null,
    boleh(peran, "opname:setujui")
      ? db().stokOpname.findMany({
          where: { status: "MENUNGGU_PERSETUJUAN" },
          select: { id: true, nomor: true, tanggal: true, gudang: { select: { nama: true } }, dibuatOleh: { select: { nama: true } } },
          orderBy: { tanggal: "asc" },
        })
      : null,
    boleh(peran, "tagihan:lihat")
      ? db().tagihan.findMany({
          where: { status: { in: ["BELUM_DIBAYAR", "DIBAYAR_SEBAGIAN"] }, jatuhTempo: { lt: tanggalWib(sekarang) } },
          select: { id: true, nomor: true, jatuhTempo: true, total: true, dibayar: true, pelanggan: { select: { nama: true } } },
          orderBy: { jatuhTempo: "asc" },
        })
      : null,
    boleh(peran, "penjualan:lihat")
      ? db().suratJalan.findMany({
          where: { status: "DISAHKAN", tanggal: { gte: awalBulan < awalGrafik ? awalBulan : awalGrafik } },
          select: {
            id: true,
            nomor: true,
            tanggal: true,
            pesananJual: { select: { pelanggan: { select: { nama: true } } } },
            item: { select: { jumlah: true, harga: true } },
          },
          orderBy: { tanggal: "desc" },
        })
      : null,
    daftarPergerakan({ halaman: 1 }, BANYAK_PERGERAKAN),
  ]);

  const terkirim =
    pengiriman?.map(({ item, pesananJual, ...s }) => ({
      ...s,
      pelanggan: pesananJual.pelanggan.nama,
      nilai: item.reduce((n, i) => n + BigInt(i.jumlah) * i.harga, 0n),
    })) ?? null;

  // Pekerjaan yang menunggu peran ini, di luar yang sudah punya angkanya sendiri
  const tugas: { tujuan: string; label: string; jumlah: number; masalah?: boolean }[] = [];
  if (peran === "PENJUALAN") {
    const [ditahan, siap] = await Promise.all([
      db().pesananJual.count({ where: { status: "DITAHAN", dihapusPada: null } }),
      db().pesananJual.count({ where: { status: { in: ["DISETUJUI", "DIKIRIM_SEBAGIAN"] }, dihapusPada: null } }),
    ]);
    tugas.push({ tujuan: "/pesanan?status=ditahan", label: "Pesanan ditahan", jumlah: ditahan, masalah: true }, { tujuan: "/pesanan?status=dikirim", label: "Pesanan perlu dikirim", jumlah: siap });
  }
  if (peran === "GUDANG") {
    const ditunggu = await db().pesananBeli.count({ where: { status: { in: ["DISETUJUI", "DITERIMA_SEBAGIAN"] }, dihapusPada: null } });
    tugas.push({ tujuan: "/pembelian?status=ditunggu", label: "Pembelian menunggu barang", jumlah: ditunggu });
  }
  if (peran === "KEUANGAN") tugas.push({ tujuan: "/surat-jalan?tampil=belum-ditagih", label: "Surat jalan belum ditagih", jumlah: await banyakBelumDitagih() });

  return {
    stokMenipis,
    tugas,
    pembelianMenunggu,
    opnameMenunggu,
    tagihanLewat: tagihanLewat?.map(({ total, dibayar, ...t }) => ({ ...t, sisa: total - dibayar })) ?? null,
    pergerakanTerakhir: pergerakan.baris,
    penjualan: terkirim?.filter((t) => t.tanggal >= awalBulan) ?? null,
    penjualanHarian:
      terkirim &&
      Array.from({ length: HARI_GRAFIK }, (_, i) => {
        const awal = awalGrafik.getTime() + i * HARI_MS;
        const hariItu = terkirim.filter((t) => t.tanggal.getTime() >= awal && t.tanggal.getTime() < awal + HARI_MS);
        return { tanggal: new Date(awal), nilai: hariItu.reduce((n, t) => n + t.nilai, 0n) };
      }),
  };
}
