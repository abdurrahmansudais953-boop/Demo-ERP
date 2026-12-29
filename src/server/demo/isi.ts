import "server-only";
import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Transaksi } from "../db";
import { enkripsi } from "../enkripsi";
import { hashSandi } from "../sandi";
import { AKUN_CONTOH, GUDANG_CONTOH, PELANGGAN_CONTOH, PEMASOK_CONTOH, PENGATURAN_CONTOH } from "./daftar";
import { buatDataContoh } from "./simulasi";

const UKURAN_KELOMPOK = 1000;

// Pengguna, sesi, dan log aktivitas sengaja tidak dikosongkan.
const TABEL_DIKOSONGKAN = [
  "notifikasi", "kas", "pembayaran", "tagihan", "utang",
  "item_surat_jalan", "surat_jalan", "item_pesanan_jual", "pesanan_jual", "item_penawaran", "penawaran",
  "item_penerimaan", "penerimaan", "item_pesanan_beli", "pesanan_beli",
  "item_opname", "stok_opname", "pergerakan_stok", "saldo_stok",
  "barang", "gudang", "pemasok", "pelanggan", "nomor_dokumen", "pengaturan",
];

async function simpanBertahap<T>(baris: T[], simpan: (kelompok: T[]) => Promise<unknown>) {
  for (let i = 0; i < baris.length; i += UKURAN_KELOMPOK) await simpan(baris.slice(i, i + UKURAN_KELOMPOK));
}

function amankan<T extends { kontak: string; telepon: string; alamat: string }>(mitra: T): T {
  return { ...mitra, kontak: enkripsi(mitra.kontak), telepon: enkripsi(mitra.telepon), alamat: enkripsi(mitra.alamat) };
}

function sandiAkunContoh(): string {
  const sandi = process.env.SANDI_DEMO;
  if (!sandi) return randomBytes(24).toString("base64url");
  if (sandi.length < 8) throw new Error("SANDI_DEMO minimal 8 karakter.");
  return sandi;
}

/** Mengosongkan data usaha lalu mengisinya dengan data contoh, dalam satu transaksi. */
export async function isiDataContoh(prisma: PrismaClient, sekarang = new Date()): Promise<void> {
  if (process.env.DEMO_MODE !== "true") {
    throw new Error("Data contoh hanya boleh diisi bila DEMO_MODE=true, karena data yang ada akan dihapus.");
  }
  const data = buatDataContoh(sekarang);
  const sandiHash = await hashSandi(sandiAkunContoh());
  await prisma.$transaction((tx) => tulis(tx, data, sandiHash), { timeout: 60_000, maxWait: 10_000 });
}

async function tulis(tx: Transaksi, data: ReturnType<typeof buatDataContoh>, sandiHash: string) {
  // Dua pengisian bersamaan harus antre, bukan saling menimpa
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(7340021)`;
  const { _max } = await tx.logAktivitas.aggregate({ _max: { putaran: true } });
  const putaran = (_max.putaran ?? 0) + 1;

  await tx.$executeRawUnsafe(`TRUNCATE ${TABEL_DIKOSONGKAN.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY`);
  await tx.pengaturan.create({ data: { ...PENGATURAN_CONTOH, putaran } });
  for (const akun of AKUN_CONTOH) {
    await tx.pengguna.upsert({
      where: { id: akun.id },
      create: { ...akun, sandiHash, dibuatPada: data.dibuatPada },
      update: { ...akun, sandiHash, aktif: true },
    });
  }
  await tx.gudang.createMany({ data: GUDANG_CONTOH.map((g) => ({ ...g })) });
  await tx.pemasok.createMany({ data: PEMASOK_CONTOH.map((p) => ({ ...amankan(p), dibuatPada: data.dibuatPada })) });
  await tx.pelanggan.createMany({ data: PELANGGAN_CONTOH.map((p) => ({ ...amankan(p), dibuatPada: data.dibuatPada })) });
  await tx.barang.createMany({ data: data.barang });
  await tx.saldoStok.createMany({ data: data.saldo });
  await tx.nomorDokumen.createMany({ data: data.nomorDokumen });

  await tx.pesananBeli.createMany({ data: data.pesananBeli });
  await simpanBertahap(data.itemPesananBeli, (d) => tx.itemPesananBeli.createMany({ data: d }));
  await tx.penerimaan.createMany({ data: data.penerimaan });
  await simpanBertahap(data.itemPenerimaan, (d) => tx.itemPenerimaan.createMany({ data: d }));
  await tx.utang.createMany({ data: data.utang });

  await tx.penawaran.createMany({ data: data.penawaran });
  await simpanBertahap(data.itemPenawaran, (d) => tx.itemPenawaran.createMany({ data: d }));
  await simpanBertahap(data.pesananJual, (d) => tx.pesananJual.createMany({ data: d }));
  await simpanBertahap(data.itemPesananJual, (d) => tx.itemPesananJual.createMany({ data: d }));
  await simpanBertahap(data.suratJalan, (d) => tx.suratJalan.createMany({ data: d }));
  await simpanBertahap(data.itemSuratJalan, (d) => tx.itemSuratJalan.createMany({ data: d }));
  await simpanBertahap(data.tagihan, (d) => tx.tagihan.createMany({ data: d }));
  await simpanBertahap(data.pembayaran, (d) => tx.pembayaran.createMany({ data: d }));
  await simpanBertahap(data.kas, (d) => tx.kas.createMany({ data: d }));

  await tx.stokOpname.createMany({ data: data.opname });
  await tx.itemOpname.createMany({ data: data.itemOpname });
  await simpanBertahap(data.pergerakan, (d) => tx.pergerakanStok.createMany({ data: d }));
  await simpanBertahap(data.log, (d) => tx.logAktivitas.createMany({ data: d.map((l) => ({ ...l, putaran })) }));
  await tx.notifikasi.createMany({ data: data.notifikasi });
}
