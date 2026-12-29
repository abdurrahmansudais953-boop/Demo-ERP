import "server-only";
import { z } from "zod";
import { tanggalWib } from "@/lib/tanggal";
import type { Transaksi } from "./db";
import { GalatPengguna } from "./jalankan";

export const rupiah = (kosong: string) =>
  z
    .string(kosong)
    .trim()
    .min(1, kosong)
    .regex(/^(\d{1,10}|\d{1,3}(\.\d{3}){1,3})$/, "Isi angka rupiah, contoh 125.000.")
    .transform((v) => BigInt(v.replaceAll(".", "")));

export const skemaId = z.string().min(1).max(60);
export const skemaCatatan = z.string().trim().max(300, "Maksimal 300 huruf.").optional().transform((v) => v || null);
export const skemaAlasan = z.object({
  id: skemaId,
  alasan: z.string("Tulis alasannya.").trim().min(3, "Tulis alasannya, minimal 3 huruf.").max(200, "Maksimal 200 huruf."),
});

const MAKS_BARIS = 50;

export const skemaItem = z
  .array(
    z.object({
      barangId: z.string("Pilih barang.").min(1, "Pilih barang."),
      jumlah: z.coerce.number("Isi jumlah.").int("Isi bilangan bulat.").min(1, "Minimal 1.").max(100_000, "Maksimal 100.000."),
      harga: rupiah("Isi harga."),
    }),
    "Isi minimal satu barang.",
  )
  .min(1, "Isi minimal satu barang.")
  .max(MAKS_BARIS, `Maksimal ${MAKS_BARIS} barang.`)
  .superRefine((item, ctx) => {
    const pertama = new Map<string, number>();
    item.forEach(({ barangId }, i) => {
      const ada = pertama.get(barangId);
      if (ada === undefined) pertama.set(barangId, i);
      else if (barangId) ctx.addIssue({ code: "custom", path: [i, "barangId"], message: `Barang ini sudah ada di baris ${ada + 1}.` });
    });
  });

/** Isian jumlah per baris pesanan saat mengirim atau menerima. Baris yang dikosongkan dilewati. */
export const skemaPemenuhan = z.object({
  id: skemaId,
  catatan: skemaCatatan,
  item: z
    .array(z.object({ id: skemaId, jumlah: z.coerce.number("Isi angka.").int("Isi bilangan bulat.").min(0, "Tidak boleh minus.").max(100_000, "Terlalu besar.") }))
    .max(MAKS_BARIS)
    .refine((item) => item.some((i) => i.jumlah > 0), "Isi jumlah minimal satu barang."),
});

const TABEL = { pesananBeli: "pesanan_beli", penawaran: "penawaran", pesananJual: "pesanan_jual", suratJalan: "surat_jalan", tagihan: "tagihan" } as const;

/**
 * Mengunci satu dokumen sampai transaksi selesai, sehingga dua orang yang menekan
 * tombol sama tidak memprosesnya dua kali. Urutannya selalu dokumen dulu, baru barang.
 */
export async function kunciDokumen(tx: Transaksi, jenis: keyof typeof TABEL, id: string): Promise<void> {
  const baris = await tx.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM "${TABEL[jenis]}" WHERE "id" = $1 FOR UPDATE`, id);
  if (baris.length === 0) throw new GalatPengguna("Dokumen tidak ditemukan. Muat ulang halaman, lalu coba lagi.");
}

export async function pajakBerlaku(tx: Transaksi): Promise<number> {
  const p = await tx.pengaturan.findUniqueOrThrow({ where: { id: 1 } });
  return p.pajakAktif ? p.pajakBasisPoin : 0;
}

export async function pastikanBarangAda(tx: Transaksi, item: { barangId: string }[]): Promise<void> {
  const ada = await tx.barang.findMany({ where: { id: { in: item.map((i) => i.barangId) }, dihapusPada: null }, select: { id: true } });
  const hilang = item.findIndex((i) => !ada.some((a) => a.id === i.barangId));
  if (hilang >= 0) throw new GalatPengguna("Ada barang yang tidak ditemukan.", { [`item.${hilang}.barangId`]: "Barang ini sudah tidak ada. Pilih yang lain." });
}

/** Mencocokkan isian jumlah dengan baris pesanan, lalu menolak yang melebihi sisanya. */
export function cocokkanItem<T extends { id: string; jumlah: number }>(
  pesanan: T[],
  isian: { id: string; jumlah: number }[],
  terpenuhi: (item: T) => number,
): { asal: T; jumlah: number }[] {
  const terpilih = new Set<string>();
  return isian.flatMap(({ id, jumlah }, i) => {
    const asal = pesanan.find((p) => p.id === id);
    if (!asal || terpilih.has(id)) throw new GalatPengguna("Isi pesanan sudah berubah. Muat ulang halaman, lalu coba lagi.");
    terpilih.add(id);
    const sisa = asal.jumlah - terpenuhi(asal);
    if (jumlah > sisa) throw new GalatPengguna("Ada jumlah yang melebihi sisa pesanan.", { [`item.${i}.jumlah`]: `Maksimal ${sisa}.` });
    return jumlah > 0 ? [{ asal, jumlah }] : [];
  });
}

/** Tanggal kalender dari isian bertipe date. */
export const skemaTanggalMendatang = z
  .string("Isi tanggal.")
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Isi tanggal.")
  .transform((v) => new Date(`${v}T00:00:00Z`))
  .refine((d) => !Number.isNaN(d.getTime()) && d.getUTCFullYear() < 2200, "Tanggal tidak dikenal.")
  .refine((d) => d >= tanggalWib(new Date()), "Tanggal sudah lewat.");
