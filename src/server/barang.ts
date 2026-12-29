import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { JenisPergerakan, Peran } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { awalHariWib, HARI_MS, tanggalWib } from "@/lib/tanggal";
import { db } from "./db";
import { boleh } from "./hak-akses";
import { hargaPokok } from "./hitung/persediaan";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";

export const PER_HALAMAN = 20;

export type SaringanBarang = { q?: string; kategori?: string; hampirHabis?: boolean; gudangId?: string; halaman: number };

const polaCari = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function daftarBarang(s: SaringanBarang) {
  const syarat = Prisma.join(
    [
      Prisma.sql`b."dihapusPada" IS NULL`,
      ...(s.q ? [Prisma.sql`(b."nama" ILIKE ${polaCari(s.q)} OR b."kode" ILIKE ${polaCari(s.q)})`] : []),
      ...(s.kategori ? [Prisma.sql`b."kategori" = ${s.kategori}`] : []),
    ],
    " AND ",
  );
  const punya = Prisma.join(
    [
      Prisma.sql`TRUE`,
      ...(s.hampirHabis ? [Prisma.sql`COALESCE(SUM(s."jumlah"), 0) < b."stokMinimum"`] : []),
      ...(s.gudangId ? [Prisma.sql`COALESCE(SUM(s."jumlah") FILTER (WHERE s."gudangId" = ${s.gudangId}), 0) > 0`] : []),
    ],
    " AND ",
  );
  const terpilih = Prisma.sql`
    SELECT b."id", b."kode", b."nama", b."kategori", b."satuan", b."stokMinimum", b."hargaJual", COALESCE(SUM(s."jumlah"), 0)::int AS "jumlah"
    FROM "barang" b LEFT JOIN "saldo_stok" s ON s."barangId" = b."id"
    WHERE ${syarat} GROUP BY b."id" HAVING ${punya}`;
  type Baris = { id: string; kode: string; nama: string; kategori: string; satuan: string; stokMinimum: number; hargaJual: bigint; jumlah: number };
  const [hitung] = await db().$queryRaw<{ banyak: number }[]>`SELECT COUNT(*)::int AS "banyak" FROM (${terpilih}) t`;
  const banyak = hitung?.banyak ?? 0;
  const halaman = Math.min(s.halaman, Math.max(1, Math.ceil(banyak / PER_HALAMAN)));
  const baris = await db().$queryRaw<Baris[]>`${terpilih} ORDER BY b."nama" LIMIT ${PER_HALAMAN} OFFSET ${(halaman - 1) * PER_HALAMAN}`;
  const saldo = await db().saldoStok.findMany({ where: { barangId: { in: baris.map((b) => b.id) } } });
  return {
    banyak,
    halaman,
    baris: baris.map((b) => ({
      ...b,
      perGudang: Object.fromEntries(saldo.filter((x) => x.barangId === b.id).map((x) => [x.gudangId, x.jumlah])) as Record<string, number | undefined>,
    })),
  };
}

export async function pilihanSaringan() {
  const [kategori, gudang] = await Promise.all([
    db().barang.findMany({ where: { dihapusPada: null }, distinct: ["kategori"], select: { kategori: true }, orderBy: { kategori: "asc" } }),
    db().gudang.findMany({ where: { dihapusPada: null }, select: { id: true, kode: true, nama: true }, orderBy: { kode: "desc" } }),
  ]);
  return { kategori: kategori.map((k) => k.kategori), gudang };
}

/** Harga beli dan nilai persediaan hanya disertakan untuk peran yang boleh melihatnya. */
export async function ambilBarang(id: string, peran: Peran) {
  const b = await db().barang.findFirst({
    where: { id, dihapusPada: null },
    include: { saldo: { include: { gudang: { select: { nama: true, kode: true } } } } },
  });
  if (!b) return null;
  const jumlah = b.saldo.reduce((n, s) => n + s.jumlah, 0);
  return {
    id: b.id,
    kode: b.kode,
    nama: b.nama,
    kategori: b.kategori,
    satuan: b.satuan,
    stokMinimum: b.stokMinimum,
    hargaJual: b.hargaJual,
    jumlah,
    dipesan: b.saldo.reduce((n, s) => n + s.dipesan, 0),
    saldo: b.saldo
      .map((s) => ({ id: s.gudangId, kode: s.gudang.kode, nama: s.gudang.nama, jumlah: s.jumlah, dipesan: s.dipesan }))
      .sort((x, y) => (x.kode < y.kode ? 1 : -1)),
    modal: boleh(peran, "harga-beli:lihat")
      ? { hargaPokok: hargaPokok({ jumlah, nilai: b.nilaiPersediaan }), nilai: b.nilaiPersediaan, hargaBeliTerakhir: b.hargaBeliTerakhir }
      : null,
  };
}

export async function kartuStok(barangId: string, gudangId: string | undefined, halamanDiminta: number) {
  const where = { barangId, ...(gudangId ? { gudangId } : {}) };
  const banyak = await db().pergerakanStok.count({ where });
  const halaman = Math.min(halamanDiminta, Math.max(1, Math.ceil(banyak / PER_HALAMAN)));
  const baris = await db().pergerakanStok.findMany({
    where,
    select: {
      id: true, tanggal: true, jenis: true, jumlah: true, sisaGudang: true, sisaTotal: true, sumberJenis: true, sumberNomor: true, pembalik: true, catatan: true,
      gudang: { select: { nama: true } },
      dicatatOleh: { select: { nama: true, peran: true } },
    },
    orderBy: { urutan: "desc" },
    skip: (halaman - 1) * PER_HALAMAN,
    take: PER_HALAMAN,
  });
  return { banyak, halaman, baris: baris.map(({ sisaGudang, sisaTotal, ...b }) => ({ ...b, sisa: gudangId ? sisaGudang : sisaTotal })) };
}

const HARI_GRAFIK = 90;

/** Sisa stok pada akhir setiap hari, 90 hari terakhir sampai hari ini. */
export async function riwayatSisa(barangId: string, gudangId: string | undefined, sekarang = new Date()) {
  const gerak = await db().pergerakanStok.findMany({
    where: { barangId, ...(gudangId ? { gudangId } : {}) },
    select: { tanggal: true, sisaGudang: true, sisaTotal: true },
    orderBy: { urutan: "asc" },
  });
  const awal = awalHariWib(sekarang).getTime() - (HARI_GRAFIK - 1) * HARI_MS;
  let i = 0;
  let sisa = 0;
  return Array.from({ length: HARI_GRAFIK }, (_, hari) => {
    const akhirHari = awal + (hari + 1) * HARI_MS;
    for (let g = gerak[i]; g && g.tanggal.getTime() < akhirHari; g = gerak[++i]) sisa = gudangId ? g.sisaGudang : g.sisaTotal;
    return { tanggal: tanggalWib(new Date(awal + hari * HARI_MS)), sisa };
  });
}

export async function daftarPergerakan(s: { q?: string; jenis?: JenisPergerakan[]; gudangId?: string; halaman: number }, ambil = PER_HALAMAN) {
  const cocok = s.q ? { contains: s.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.PergerakanStokWhereInput = {
    ...(s.jenis ? { jenis: { in: s.jenis } } : {}),
    ...(s.gudangId ? { gudangId: s.gudangId } : {}),
    ...(cocok ? { OR: [{ sumberNomor: cocok }, { barang: { nama: cocok } }, { barang: { kode: cocok } }, { dicatatOleh: { nama: cocok } }] } : {}),
  };
  const banyak = await db().pergerakanStok.count({ where });
  const halaman = Math.min(s.halaman, Math.max(1, Math.ceil(banyak / ambil)));
  const baris = await db().pergerakanStok.findMany({
    where,
    select: {
      id: true, tanggal: true, jenis: true, jumlah: true, sumberJenis: true, sumberNomor: true, pembalik: true, catatan: true,
      barang: { select: { id: true, nama: true, satuan: true } },
      gudang: { select: { nama: true } },
      dicatatOleh: { select: { nama: true, peran: true } },
    },
    orderBy: { urutan: "desc" },
    skip: (halaman - 1) * ambil,
    take: ambil,
  });
  return { banyak, halaman, baris };
}

export async function ambilPergerakan(nomor: string) {
  const baris = await db().pergerakanStok.findMany({
    where: { sumberNomor: nomor },
    select: {
      id: true, tanggal: true, jenis: true, jumlah: true, sisaGudang: true, sumberJenis: true, pembalik: true, catatan: true,
      barang: { select: { id: true, nama: true, kode: true, satuan: true } },
      gudang: { select: { nama: true } },
      dicatatOleh: { select: { nama: true, peran: true } },
    },
    orderBy: { urutan: "asc" },
  });
  return baris.length ? baris : null;
}

const rupiah = (kosong: string) =>
  z
    .string(kosong)
    .trim()
    .min(1, kosong)
    .regex(/^(\d{1,12}|\d{1,3}(\.\d{3}){1,3})$/, "Isi angka rupiah, contoh 125.000.")
    .transform((v) => BigInt(v.replaceAll(".", "")));

const skemaBarang = z.object({
  id: z.string().optional(),
  kode: z.string("Isi kode barang.").trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, "Pakai 2 sampai 20 huruf, angka, atau tanda hubung. Contoh PKT-013."),
  nama: z.string("Isi nama barang.").trim().min(3, "Nama minimal 3 huruf.").max(100, "Nama maksimal 100 huruf."),
  kategori: z.string("Isi kategori.").trim().min(2, "Isi kategori.").max(50, "Kategori maksimal 50 huruf."),
  satuan: z.string("Isi satuan.").trim().min(1, "Isi satuan, contoh pcs.").max(15, "Satuan maksimal 15 huruf."),
  stokMinimum: z.string("Isi stok minimum.").trim().regex(/^\d{1,7}$/, "Isi angka, contoh 10.").transform(Number),
  hargaJual: rupiah("Isi harga jual."),
  hargaBeli: rupiah("Isi harga beli.").optional(),
});

export function simpanBarang(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "barang:kelola", skemaBarang, masukan, async (tx, { id, hargaBeli, ...isi }, oleh) => {
    const kembar = await tx.barang.findUnique({ where: { kode: isi.kode } });
    if (kembar && kembar.id !== id) {
      throw new GalatPengguna("Kode ini sudah dipakai.", { kode: `${isi.kode} sudah dipakai ${kembar.nama}. Pakai kode lain.` });
    }
    if (!id) {
      if (hargaBeli === undefined) throw new GalatPengguna("Ada isian yang perlu diperbaiki.", { hargaBeli: "Isi harga beli." });
      const baru = await tx.barang.create({ data: { ...isi, hargaBeliTerakhir: hargaBeli } });
      await catatLog(tx, oleh, { aksi: "Menambah barang", jenisData: "Barang", dataId: baru.id, dataLabel: `${baru.kode} ${baru.nama}` });
      return { pesan: `${baru.nama} ditambahkan.`, tujuan: `/barang/${baru.id}` };
    }

    const lama = await tx.barang.findFirst({ where: { id, dihapusPada: null } });
    if (!lama) throw new GalatPengguna("Barang tidak ditemukan. Mungkin sudah dihapus orang lain.");
    if (isi.satuan !== lama.satuan && (await tx.pergerakanStok.count({ where: { barangId: id } }))) {
      throw new GalatPengguna("Satuan tidak bisa diubah.", { satuan: `Barang ini sudah punya catatan stok dalam ${lama.satuan}. Buat barang baru untuk satuan lain.` });
    }
    const ringkas = (b: typeof isi): Record<string, string> => ({
      Kode: b.kode, Nama: b.nama, Kategori: b.kategori, Satuan: b.satuan, "Stok minimum": String(b.stokMinimum), "Harga jual": formatRupiah(b.hargaJual),
    });
    const [sebelum, sesudah] = [ringkas(lama), ringkas(isi)];
    const berubah = Object.keys(sebelum).filter((k) => sebelum[k] !== sesudah[k]);
    if (berubah.length > 0) {
      await tx.barang.update({ where: { id }, data: isi });
      await catatLog(tx, oleh, {
        aksi: "Mengubah barang",
        jenisData: "Barang",
        dataId: id,
        dataLabel: `${isi.kode} ${isi.nama}`,
        rincian: Object.fromEntries(berubah.map((k) => [k, { sebelum: sebelum[k] ?? "", sesudah: sesudah[k] ?? "" }])),
      });
    }
    return { pesan: "Perubahan disimpan.", tujuan: `/barang/${id}` };
  });
}

export async function pilihanBarangBaru() {
  const [{ kategori }, satuan] = await Promise.all([
    pilihanSaringan(),
    db().barang.findMany({ distinct: ["satuan"], select: { satuan: true }, orderBy: { satuan: "asc" } }),
  ]);
  return { kategori, satuan: satuan.map((s) => s.satuan) };
}

/** Data untuk formulir pergerakan: stok yang masih bebas diambil di tiap gudang. */
export async function barangUntukPergerakan() {
  const barang = await db().barang.findMany({
    where: { dihapusPada: null },
    select: { id: true, kode: true, nama: true, kategori: true, satuan: true, saldo: { select: { gudangId: true, jumlah: true, dipesan: true } } },
    orderBy: [{ kategori: "asc" }, { nama: "asc" }],
  });
  return barang;
}
