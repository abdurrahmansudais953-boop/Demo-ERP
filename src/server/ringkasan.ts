import "server-only";
import type { Peran } from "@/generated/prisma/enums";
import { awalBulanWib, tanggalWib } from "@/lib/tanggal";
import { db } from "./db";
import { boleh } from "./hak-akses";

/** Data yang tidak boleh dilihat peran tersebut tidak diambil sama sekali. */
export async function ambilRingkasan(peran: Peran, sekarang = new Date()) {
  const [stokMenipis, pembelianMenunggu, opnameMenunggu, tagihanLewat, penjualan] = await Promise.all([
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
          where: { status: "DISAHKAN", tanggal: { gte: awalBulanWib(sekarang) } },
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
  ]);

  return {
    stokMenipis,
    pembelianMenunggu,
    opnameMenunggu,
    tagihanLewat: tagihanLewat?.map(({ total, dibayar, ...t }) => ({ ...t, sisa: total - dibayar })) ?? null,
    penjualan:
      penjualan?.map(({ item, pesananJual, ...s }) => ({
        ...s,
        pelanggan: pesananJual.pelanggan.nama,
        nilai: item.reduce((n, i) => n + BigInt(i.jumlah) * i.harga, 0n),
      })) ?? null,
  };
}
