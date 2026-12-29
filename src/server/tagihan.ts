import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { batasiHalaman, PER_HALAMAN } from "@/lib/alamat";
import { formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { tambahHari, tanggalWib } from "@/lib/tanggal";
import { db } from "./db";
import { kunciDokumen, skemaAlasan, skemaId } from "./dokumen";
import { dekripsi } from "./enkripsi";
import { hitungTotal } from "./hitung/dokumen";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";
import { nomorBerikutnya } from "./nomor";

const BELUM_LUNAS = ["BELUM_DIBAYAR", "DIBAYAR_SEBAGIAN"] as const;

export type SaringanTagihan = "belum-lunas" | "lewat" | "lunas" | "dibatalkan";

export async function daftarTagihan(s: { q?: string; status?: SaringanTagihan; halaman: number }) {
  const cocok = { contains: s.q, mode: "insensitive" as const };
  const status: Record<SaringanTagihan, Prisma.TagihanWhereInput> = {
    "belum-lunas": { status: { in: [...BELUM_LUNAS] } },
    lewat: { status: { in: [...BELUM_LUNAS] }, jatuhTempo: { lt: tanggalWib(new Date()) } },
    lunas: { status: "LUNAS" },
    dibatalkan: { status: "DIBATALKAN" },
  };
  const where: Prisma.TagihanWhereInput = {
    ...(s.status ? status[s.status] : {}),
    ...(s.q ? { OR: [{ nomor: cocok }, { pelanggan: { nama: cocok } }] } : {}),
  };
  const [banyak, jumlah] = await Promise.all([
    db().tagihan.count({ where }),
    db().tagihan.aggregate({ where: { AND: [where, { status: { in: [...BELUM_LUNAS] } }] }, _sum: { total: true, dibayar: true } }),
  ]);
  const halaman = batasiHalaman(s.halaman, banyak);
  const baris = await db().tagihan.findMany({
    where,
    select: { id: true, nomor: true, tanggal: true, jatuhTempo: true, total: true, dibayar: true, status: true, pelanggan: { select: { nama: true } } },
    orderBy: s.status === "lewat" || s.status === "belum-lunas" ? [{ jatuhTempo: "asc" }, { nomor: "asc" }] : [{ tanggal: "desc" }, { nomor: "desc" }],
    skip: (halaman - 1) * PER_HALAMAN,
    take: PER_HALAMAN,
  });
  return { banyak, halaman, sisaSemua: (jumlah._sum.total ?? 0n) - (jumlah._sum.dibayar ?? 0n), baris };
}

export const banyakBelumDitagih = () => db().suratJalan.count({ where: { status: "DISAHKAN", tagihan: { none: { status: { not: "DIBATALKAN" } } } } });

export async function ambilTagihan(id: string) {
  const t = await db().tagihan.findUnique({
    where: { id },
    include: {
      pelanggan: true,
      dibuatOleh: { select: { nama: true, peran: true } },
      suratJalan: {
        select: {
          id: true, nomor: true,
          pesananJual: { select: { id: true, nomor: true, penawaran: { select: { id: true, nomor: true } } } },
          item: { select: { id: true, barangId: true, jumlah: true, harga: true, barang: { select: { nama: true, kode: true, satuan: true } } }, orderBy: { id: "asc" } },
        },
      },
      pembayaran: { select: { id: true, nomor: true, tanggal: true, jumlah: true, metode: true, status: true, dibuatOleh: { select: { nama: true } } }, orderBy: { tanggal: "asc" } },
    },
  });
  if (!t) return null;
  const { pelanggan: m, ...sisa } = t;
  return { ...sisa, pelanggan: { id: m.id, nama: m.nama, kota: m.kota, kontak: dekripsi(m.kontak), telepon: dekripsi(m.telepon) } };
}

export function buatTagihan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "tagihan:kelola", z.object({ id: skemaId }), masukan, async (tx, { id }, oleh) => {
    await kunciDokumen(tx, "suratJalan", id);
    const s = await tx.suratJalan.findUniqueOrThrow({
      where: { id },
      include: { item: true, tagihan: { where: { status: { not: "DIBATALKAN" } } }, pesananJual: { include: { pelanggan: true } } },
    });
    if (s.status !== "DISAHKAN") throw new GalatPengguna(`${s.nomor} sudah dibatalkan, jadi tidak bisa ditagih.`);
    if (s.tagihan[0]) throw new GalatPengguna(`${s.nomor} sudah ditagih lewat ${s.tagihan[0].nomor}.`);
    const { pajakBasisPoin, pelanggan } = s.pesananJual;
    const uang = hitungTotal(s.item, pajakBasisPoin);
    const waktu = new Date();
    const t = await tx.tagihan.create({
      data: {
        ...uang, pajakBasisPoin, nomor: await nomorBerikutnya(tx, "TG", waktu), tanggal: waktu,
        jatuhTempo: tambahHari(tanggalWib(waktu), pelanggan.jatuhTempoHari), pelangganId: pelanggan.id, suratJalanId: id, dibuatOlehId: oleh.id,
      },
    });
    await catatLog(tx, oleh, { aksi: "Membuat tagihan", jenisData: "Tagihan", dataId: t.id, dataLabel: t.nomor, rincian: { total: formatRupiah(uang.total), suratJalan: s.nomor } });
    return { pesan: `${t.nomor} dibuat untuk ${pelanggan.nama}.`, tujuan: `/tagihan/${t.id}` };
  });
}

export function batalkanTagihan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "tagihan:kelola", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    await kunciDokumen(tx, "tagihan", id);
    const t = await tx.tagihan.findUniqueOrThrow({ where: { id } });
    if (t.status === "DIBATALKAN") throw new GalatPengguna(`${t.nomor} sudah dibatalkan sebelumnya.`);
    if (t.dibayar > 0n) throw new GalatPengguna(`${t.nomor} sudah dibayar, jadi tidak bisa dibatalkan.`);
    await tx.tagihan.update({ where: { id }, data: { status: "DIBATALKAN", alasanBatal: alasan } });
    await catatLog(tx, oleh, { aksi: "Membatalkan tagihan", jenisData: "Tagihan", dataId: id, dataLabel: t.nomor, rincian: { alasan } });
    return `${t.nomor} dibatalkan. Surat jalannya bisa ditagih lagi.`;
  });
}
