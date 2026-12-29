import "server-only";
import { z } from "zod";
import type { JenisPergerakan } from "@/generated/prisma/enums";
import { formatAngka } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { db, type Transaksi } from "./db";
import { barangKeluar, barangMasuk, hargaPokok } from "./hitung/persediaan";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";
import { nomorBerikutnya } from "./nomor";

export const SUMBER_MANUAL = ["MANUAL_MASUK", "MANUAL_KELUAR", "PINDAH_GUDANG"];

/**
 * Mengunci baris barang sampai transaksi selesai. Semua perubahan stok dan stok dipesan
 * wajib lewat sini lebih dulu, sehingga dua orang yang mengambil barang sama akan antre.
 * Urutan id dibuat tetap supaya dua transaksi tidak saling menunggu.
 */
export async function kunciBarang(tx: Transaksi, id: string[]): Promise<void> {
  const unik = [...new Set(id)].sort();
  const baris = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "barang" WHERE "id" = ANY(${unik}) ORDER BY "id" FOR UPDATE`;
  if (baris.length !== unik.length) throw new GalatPengguna("Barang tidak ditemukan. Muat ulang halaman, lalu pilih lagi.");
}

type Gerakan = {
  barangId: string;
  gudangId: string;
  jenis: JenisPergerakan;
  /** Positif menambah, negatif mengurangi. */
  jumlah: number;
  /** Nilai barang masuk. Bila kosong, dipakai harga pokok yang berlaku. */
  nilaiMasuk?: bigint;
  /** Nilai asli barang yang dikeluarkan kembali saat penerimaan dibatalkan. */
  nilaiKeluar?: bigint;
  sumber: { jenis: string; id?: string; nomor: string };
  catatan?: string;
  pembalik?: boolean;
  olehId: string;
};

/**
 * Satu-satunya tempat yang mengubah jumlah stok. Barang harus sudah dikunci
 * dengan kunciBarang di transaksi yang sama.
 */
export async function catatGerakan(tx: Transaksi, g: Gerakan) {
  const barang = await tx.barang.findUniqueOrThrow({
    where: { id: g.barangId },
    include: { saldo: { include: { gudang: { select: { nama: true } } } } },
  });
  const saldo = barang.saldo.find((s) => s.gudangId === g.gudangId);
  const isi = { jumlah: barang.saldo.reduce((n, s) => n + s.jumlah, 0), nilai: barang.nilaiPersediaan };
  const sisaGudang = (saldo?.jumlah ?? 0) + g.jumlah;

  let sesudah: { jumlah: number; nilai: bigint };
  let nilai: bigint;
  if (g.jumlah > 0) {
    const harga = isi.jumlah > 0 ? hargaPokok(isi) : barang.hargaBeliTerakhir;
    nilai = g.nilaiMasuk ?? harga * BigInt(g.jumlah);
    sesudah = barangMasuk(isi, g.jumlah, nilai);
  } else {
    if (sisaGudang < 0) {
      throw new GalatPengguna(`Stok ${barang.nama} di ${saldo?.gudang.nama ?? "gudang ini"} tinggal ${formatAngka(saldo?.jumlah ?? 0)} ${barang.satuan}.`);
    }
    const { nilaiKeluar, ...sisa } = barangKeluar(isi, -g.jumlah, g.nilaiKeluar);
    nilai = -nilaiKeluar;
    sesudah = sisa;
  }

  await tx.saldoStok.upsert({
    where: { barangId_gudangId: { barangId: g.barangId, gudangId: g.gudangId } },
    create: { barangId: g.barangId, gudangId: g.gudangId, jumlah: sisaGudang },
    update: { jumlah: sisaGudang },
  });
  await tx.barang.update({ where: { id: g.barangId }, data: { nilaiPersediaan: sesudah.nilai } });
  await tx.pergerakanStok.create({
    data: {
      barangId: g.barangId,
      gudangId: g.gudangId,
      jenis: g.jenis,
      jumlah: g.jumlah,
      catatan: g.catatan,
      pembalik: g.pembalik,
      tanggal: new Date(),
      sisaGudang,
      sisaTotal: sesudah.jumlah,
      nilai,
      sumberJenis: g.sumber.jenis,
      sumberId: g.sumber.id,
      sumberNomor: g.sumber.nomor,
      dicatatOlehId: g.olehId,
    },
  });
  return { nama: barang.nama, satuan: barang.satuan, sisaGudang, sisaTotal: sesudah.jumlah, nilai };
}

type BarisStok = { barangId: string; jumlah: number };

/** Barang yang stok bebasnya tidak cukup di gudang itu. Barang harus sudah dikunci. */
export async function cekKekurangan(tx: Transaksi, gudangId: string, baris: BarisStok[]): Promise<string[]> {
  const barang = await tx.barang.findMany({
    where: { id: { in: baris.map((b) => b.barangId) } },
    select: { id: true, nama: true, satuan: true, saldo: { where: { gudangId } } },
  });
  return baris.flatMap(({ barangId, jumlah }) => {
    const b = barang.find((x) => x.id === barangId);
    const saldo = b?.saldo[0];
    const bebas = Math.max((saldo?.jumlah ?? 0) - (saldo?.dipesan ?? 0), 0);
    if (!b || jumlah <= bebas) return [];
    return [`${b.nama} kurang ${formatAngka(jumlah - bebas)} ${b.satuan} (diminta ${formatAngka(jumlah)}, tersedia ${formatAngka(bebas)})`];
  });
}

/** Menahan stok untuk pesanan, atau melepasnya bila arahnya -1. Barang harus sudah dikunci. */
export async function ubahDipesan(tx: Transaksi, gudangId: string, baris: BarisStok[], arah: 1 | -1): Promise<void> {
  for (const { barangId, jumlah } of baris) {
    if (jumlah > 0) {
      await tx.saldoStok.update({ where: { barangId_gudangId: { barangId, gudangId } }, data: { dipesan: { increment: jumlah * arah } } });
    }
  }
}

/** Stok yang sudah dipesan pelanggan tidak boleh diambil lewat pencatatan manual. */
async function pastikanTersedia(tx: Transaksi, barangId: string, gudangId: string, jumlah: number) {
  const saldo = await tx.saldoStok.findUnique({
    where: { barangId_gudangId: { barangId, gudangId } },
    include: { barang: { select: { satuan: true } }, gudang: { select: { nama: true } } },
  });
  const tersedia = (saldo?.jumlah ?? 0) - (saldo?.dipesan ?? 0);
  if (jumlah <= tersedia) return;
  const satuan = saldo?.barang.satuan ?? "";
  const dipesan = saldo?.dipesan ? `, karena ${formatAngka(saldo.dipesan)} ${satuan} sudah dipesan pelanggan` : "";
  const pesan = `Yang bisa diambil dari ${saldo?.gudang.nama ?? "gudang ini"} hanya ${formatAngka(Math.max(tersedia, 0))} ${satuan}${dipesan}.`;
  throw new GalatPengguna(pesan, { jumlah: pesan });
}

const skemaPergerakan = z
  .object({
    jenis: z.enum(["MASUK", "KELUAR", "PINDAH"], "Pilih jenis pergerakan."),
    barangId: z.string("Pilih barang.").min(1, "Pilih barang."),
    gudangId: z.string("Pilih gudang.").min(1, "Pilih gudang."),
    gudangTujuanId: z.string().optional(),
    jumlah: z.coerce.number("Isi jumlah dengan angka.").int("Isi bilangan bulat.").min(1, "Jumlah minimal 1.").max(1_000_000, "Jumlah maksimal 1.000.000."),
    catatan: z.string("Tulis alasannya.").trim().min(3, "Tulis alasannya, minimal 3 huruf.").max(200, "Maksimal 200 huruf."),
  })
  .refine((d) => d.jenis !== "PINDAH" || (d.gudangTujuanId && d.gudangTujuanId !== d.gudangId), {
    path: ["gudangTujuanId"],
    message: "Pilih gudang tujuan yang berbeda.",
  });

export function catatPergerakanManual(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "stok:catat", skemaPergerakan, masukan, async (tx, d, oleh) => {
    const idGudang = [d.gudangId, ...(d.jenis === "PINDAH" && d.gudangTujuanId ? [d.gudangTujuanId] : [])];
    const gudang = await tx.gudang.findMany({ where: { id: { in: idGudang }, dihapusPada: null } });
    if (gudang.length !== idGudang.length) throw new GalatPengguna("Gudang tidak ditemukan. Muat ulang halaman, lalu pilih lagi.");
    const namaGudang = (id: string | undefined) => gudang.find((g) => g.id === id)?.nama ?? "";

    await kunciBarang(tx, [d.barangId]);
    const barang = await tx.barang.findUniqueOrThrow({ where: { id: d.barangId } });
    if (barang.dihapusPada) throw new GalatPengguna("Barang ini sudah dihapus.", { barangId: "Pilih barang lain." });
    if (d.jenis !== "MASUK") await pastikanTersedia(tx, d.barangId, d.gudangId, d.jumlah);

    const umum = { barangId: d.barangId, olehId: oleh.id };
    let nomor: string;
    let keterangan: string;
    if (d.jenis === "PINDAH") {
      nomor = await nomorBerikutnya(tx, "PG");
      const sumber = { jenis: "PINDAH_GUDANG", nomor };
      const tujuanId = d.gudangTujuanId as string;
      const { nilai } = await catatGerakan(tx, { ...umum, jenis: "PINDAH_KELUAR", gudangId: d.gudangId, jumlah: -d.jumlah, sumber, catatan: `Ke ${namaGudang(tujuanId)}. ${d.catatan}` });
      await catatGerakan(tx, { ...umum, jenis: "PINDAH_MASUK", gudangId: tujuanId, jumlah: d.jumlah, nilaiMasuk: -nilai, sumber, catatan: `Dari ${namaGudang(d.gudangId)}. ${d.catatan}` });
      keterangan = `${formatAngka(d.jumlah)} ${barang.satuan} dipindah dari ${namaGudang(d.gudangId)} ke ${namaGudang(tujuanId)}`;
    } else {
      const masuk = d.jenis === "MASUK";
      nomor = await nomorBerikutnya(tx, masuk ? "MS" : "KL");
      const { sisaGudang } = await catatGerakan(tx, {
        ...umum,
        jenis: d.jenis,
        gudangId: d.gudangId,
        jumlah: masuk ? d.jumlah : -d.jumlah,
        sumber: { jenis: masuk ? "MANUAL_MASUK" : "MANUAL_KELUAR", nomor },
        catatan: d.catatan,
      });
      keterangan = `${masuk ? "Masuk" : "Keluar"} ${formatAngka(d.jumlah)} ${barang.satuan} di ${namaGudang(d.gudangId)}, sisa ${formatAngka(sisaGudang)}`;
    }
    await catatLog(tx, oleh, {
      aksi: { MASUK: "Mencatat barang masuk", KELUAR: "Mencatat barang keluar", PINDAH: "Memindahkan stok" }[d.jenis],
      jenisData: "Pergerakan stok",
      dataId: nomor,
      dataLabel: `${nomor} (${barang.nama})`,
      rincian: { keterangan, alasan: d.catatan },
    });
    return { pesan: `${nomor} tercatat. ${keterangan}.`, tujuan: `/barang/${d.barangId}?baru=${nomor}` };
  });
}

const skemaPembatalan = z.object({
  nomor: z.string().min(1).max(30),
  alasan: z.string("Tulis alasannya.").trim().min(3, "Tulis alasannya, minimal 3 huruf.").max(200, "Maksimal 200 huruf."),
});

/** Catatan lama tidak diubah. Pembatalan menambah catatan pembalik dengan nomor yang sama. */
export function batalkanPergerakan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "stok:catat", skemaPembatalan, masukan, async (tx, { nomor, alasan }, oleh) => {
    const asal = await tx.pergerakanStok.findMany({
      where: { sumberNomor: nomor, pembalik: false, sumberJenis: { in: SUMBER_MANUAL } },
      include: { barang: { select: { nama: true } } },
      // Yang dulu masuk ditarik lebih dulu, supaya stok tidak pernah tampak lebih banyak dari sebenarnya
      orderBy: { jumlah: "desc" },
    });
    const pertama = asal[0];
    if (!pertama) throw new GalatPengguna("Catatan ini tidak bisa dibatalkan dari sini.");
    await kunciBarang(tx, asal.map((a) => a.barangId));
    if (await tx.pergerakanStok.count({ where: { sumberNomor: nomor, pembalik: true } })) {
      throw new GalatPengguna(`${nomor} sudah dibatalkan sebelumnya.`);
    }

    let nilaiPindah: bigint | undefined;
    for (const a of asal) {
      if (a.jumlah > 0) await pastikanTersedia(tx, a.barangId, a.gudangId, a.jumlah);
      const { nilai } = await catatGerakan(tx, {
        barangId: a.barangId,
        gudangId: a.gudangId,
        jenis: { MASUK: "KELUAR", KELUAR: "MASUK", PINDAH_MASUK: "PINDAH_KELUAR", PINDAH_KELUAR: "PINDAH_MASUK", PENYESUAIAN: "PENYESUAIAN" }[a.jenis] as JenisPergerakan,
        jumlah: -a.jumlah,
        nilaiMasuk: a.jumlah < 0 ? (nilaiPindah ?? -a.nilai) : undefined,
        sumber: { jenis: a.sumberJenis, nomor },
        catatan: `Pembatalan. ${alasan}`,
        pembalik: true,
        olehId: oleh.id,
      });
      if (a.jumlah > 0) nilaiPindah = -nilai;
    }
    await catatLog(tx, oleh, {
      aksi: "Membatalkan pergerakan stok",
      jenisData: "Pergerakan stok",
      dataId: nomor,
      dataLabel: `${nomor} (${pertama.barang.nama})`,
      rincian: { alasan },
    });
    return `${nomor} dibatalkan. Stok sudah dikembalikan seperti sebelum dicatat.`;
  });
}

/** Jumlah fisik di satu gudang, untuk memperlihatkan akibat sebuah dokumen sebelum disahkan. */
export async function saldoDiGudang(gudangId: string, barangId: string[]): Promise<Record<string, number>> {
  const saldo = await db().saldoStok.findMany({ where: { gudangId, barangId: { in: barangId } }, select: { barangId: true, jumlah: true } });
  return Object.fromEntries(saldo.map((s) => [s.barangId, s.jumlah]));
}
