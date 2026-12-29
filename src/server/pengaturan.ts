import "server-only";
import { z } from "zod";
import { formatPersen, formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { db } from "./db";
import { jalankan } from "./jalankan";
import { catatLog } from "./log";
import type { PenggunaMasuk } from "./sesi";

const skemaPengaturan = z.object({
  namaUsaha: z.string().trim().min(3, "Nama usaha minimal 3 huruf.").max(80, "Nama usaha maksimal 80 huruf."),
  alamatUsaha: z.string().trim().min(5, "Alamat minimal 5 huruf.").max(200, "Alamat maksimal 200 huruf."),
  teleponUsaha: z.string().trim().regex(/^[0-9+][0-9 -]{7,19}$/, "Isi nomor telepon dengan angka, contoh 0800-0000-0001."),
  pajakAktif: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  pajakPersen: z
    .string()
    .trim()
    .regex(/^\d{1,3}([.,]\d{1,2})?$/, "Isi angka, contoh 11 atau 11,5.")
    .transform((v) => Math.round(Number(v.replace(",", ".")) * 100))
    .refine((v) => v <= 10_000, "Pajak maksimal 100 persen."),
  batasPersetujuanBeli: z
    .string()
    .trim()
    .regex(/^(\d{1,15}|\d{1,3}(\.\d{3}){1,4})$/, "Isi angka rupiah, contoh 10.000.000.")
    .transform((v) => BigInt(v.replaceAll(".", ""))),
  jatuhTempoHari: z.coerce.number("Isi jumlah hari.").int("Isi bilangan bulat.").min(0, "Minimal 0 hari.").max(180, "Maksimal 180 hari."),
});

export function simpanPengaturan(pelaku: PenggunaMasuk | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "pengaturan:ubah", skemaPengaturan, masukan, async (tx, data, oleh) => {
    const { pajakPersen, ...isi } = data;
    const lama = await tx.pengaturan.findUniqueOrThrow({ where: { id: 1 } });
    const baru = await tx.pengaturan.update({ where: { id: 1 }, data: { ...isi, pajakBasisPoin: pajakPersen } });

    const ringkas = (p: typeof lama): Record<string, string> => ({
      "Nama usaha": p.namaUsaha,
      Alamat: p.alamatUsaha,
      Telepon: p.teleponUsaha,
      Pajak: p.pajakAktif ? `${formatPersen(p.pajakBasisPoin)}%` : `Tidak dipakai (${formatPersen(p.pajakBasisPoin)}%)`,
      "Batas persetujuan pembelian": formatRupiah(p.batasPersetujuanBeli),
      "Jatuh tempo": `${p.jatuhTempoHari} hari`,
    });
    const [sebelum, sesudah] = [ringkas(lama), ringkas(baru)];
    const berubah = Object.keys(sebelum).filter((k) => sebelum[k] !== sesudah[k]);
    if (berubah.length === 0) return "Tidak ada yang berubah.";

    await catatLog(tx, oleh, {
      aksi: "Mengubah pengaturan",
      jenisData: "Pengaturan",
      dataId: "1",
      dataLabel: berubah.join(", "),
      rincian: Object.fromEntries(berubah.map((k) => [k, { sebelum: sebelum[k] ?? "", sesudah: sesudah[k] ?? "" }])),
    });
    return "Pengaturan disimpan.";
  });
}

export const ambilPengaturan = () => db().pengaturan.findUniqueOrThrow({ where: { id: 1 } });
