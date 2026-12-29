import type { Peran } from "@/generated/prisma/enums";

const IZIN = {
  "stok:lihat": ["PEMILIK", "GUDANG", "PENJUALAN", "KEUANGAN"],
  "stok:catat": ["PEMILIK", "GUDANG"],
  "barang:kelola": ["PEMILIK"],
  "harga-beli:lihat": ["PEMILIK", "KEUANGAN"],
  "laba:lihat": ["PEMILIK"],
  "pembelian:lihat": ["PEMILIK", "KEUANGAN", "GUDANG"],
  "pembelian:buat": ["PEMILIK", "KEUANGAN"],
  "pembelian:setujui": ["PEMILIK"],
  "penerimaan:catat": ["PEMILIK", "GUDANG"],
  "penjualan:lihat": ["PEMILIK", "PENJUALAN", "KEUANGAN"],
  "penjualan:buat": ["PEMILIK", "PENJUALAN"],
  "surat-jalan:buat": ["PEMILIK", "PENJUALAN"],
  "tagihan:lihat": ["PEMILIK", "KEUANGAN"],
  "tagihan:kelola": ["PEMILIK", "KEUANGAN"],
  "pembayaran:catat": ["PEMILIK", "KEUANGAN"],
  "kas:kelola": ["PEMILIK", "KEUANGAN"],
  "opname:isi": ["PEMILIK", "GUDANG"],
  "opname:setujui": ["PEMILIK"],
  "pengaturan:ubah": ["PEMILIK"],
  "log:lihat": ["PEMILIK"],
  "sampah:kelola": ["PEMILIK"],
  "demo:kembalikan": ["PEMILIK"],
} as const satisfies Record<string, readonly Peran[]>;

export type Izin = keyof typeof IZIN;

export const SEMUA_IZIN = Object.keys(IZIN) as Izin[];

export function boleh(peran: Peran, izin: Izin): boolean {
  return (IZIN[izin] as readonly Peran[]).includes(peran);
}
