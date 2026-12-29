import { describe, expect, it } from "vitest";
import type { Peran } from "@/generated/prisma/enums";
import { dekripsi, enkripsi } from "@/server/enkripsi";
import { boleh, SEMUA_IZIN, type Izin } from "@/server/hak-akses";

// Ditulis ulang dari permintaan, bukan disalin dari kode, supaya perubahan tak sengaja ketahuan.
const DIHARAPKAN: Record<Exclude<Peran, "PEMILIK">, Izin[]> = {
  GUDANG: ["pembelian:lihat", "stok:lihat", "stok:catat", "penerimaan:catat", "opname:isi"],
  PENJUALAN: ["stok:lihat", "penjualan:lihat", "penjualan:buat", "surat-jalan:buat"],
  KEUANGAN: ["stok:lihat", "harga-beli:lihat", "pembelian:lihat", "pembelian:buat", "penjualan:lihat", "tagihan:lihat", "tagihan:kelola", "pembayaran:catat", "kas:kelola"],
};

describe("hak akses", () => {
  it("Pemilik boleh semuanya", () => {
    expect(SEMUA_IZIN.filter((i) => !boleh("PEMILIK", i))).toEqual([]);
  });
  it.each(Object.entries(DIHARAPKAN) as [Peran, Izin[]][])("%s hanya punya izin yang ditentukan", (peran, izin) => {
    expect(SEMUA_IZIN.filter((i) => boleh(peran, i)).sort()).toEqual([...izin].sort());
  });
});

describe("enkripsi data pribadi", () => {
  it("bisa dibaca kembali dan hasilnya berbeda setiap kali", () => {
    const [a, b] = [enkripsi("0800-0000-0201"), enkripsi("0800-0000-0201")];
    expect(a).not.toBe(b);
    expect(a).not.toContain("0800");
    expect(dekripsi(a)).toBe("0800-0000-0201");
  });
  it("menolak data yang diubah", () => {
    const bagian = enkripsi("rahasia").split(".");
    bagian[3] = Buffer.from("diganti").toString("base64url");
    expect(() => dekripsi(bagian.join("."))).toThrow();
  });
});
