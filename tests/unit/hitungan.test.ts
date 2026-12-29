import { describe, expect, it } from "vitest";
import { formatAngka, formatPersen, formatRupiah } from "@/lib/format";
import { awalBulanWib, formatTanggal, formatWaktu, selisihHari, tanggalWib } from "@/lib/tanggal";
import { hitungTotal, statusBayar } from "@/server/hitung/dokumen";
import { barangKeluar, barangMasuk, hargaPokok } from "@/server/hitung/persediaan";

describe("harga pokok rata-rata bergerak", () => {
  it("menghitung rata-rata dari dua harga beli", () => {
    const awal = barangMasuk({ jumlah: 0, nilai: 0n }, 10, 100_000n);
    const kedua = barangMasuk(awal, 10, 140_000n);
    expect(hargaPokok(kedua)).toBe(12_000n);
  });

  it("tidak mengubah harga pokok saat barang keluar", () => {
    const { nilaiKeluar, ...sisa } = barangKeluar({ jumlah: 20, nilai: 240_000n }, 5);
    expect(nilaiKeluar).toBe(60_000n);
    expect(hargaPokok(sisa)).toBe(12_000n);
  });

  it("nilai persediaan tepat nol saat stok habis walau harga tidak bulat", () => {
    let isi = { jumlah: 3, nilai: 100n };
    let keluar = 0n;
    for (let i = 0; i < 3; i++) {
      const { nilaiKeluar, ...sisa } = barangKeluar(isi, 1);
      keluar += nilaiKeluar;
      isi = sisa;
    }
    expect(isi).toEqual({ jumlah: 0, nilai: 0n });
    expect(keluar).toBe(100n);
  });

  it("menolak pengeluaran melebihi stok dan jumlah yang tidak wajar", () => {
    expect(() => barangKeluar({ jumlah: 2, nilai: 10n }, 3)).toThrow("Stok tidak cukup");
    expect(() => barangKeluar({ jumlah: 2, nilai: 10n }, 0)).toThrow();
    expect(() => barangMasuk({ jumlah: 0, nilai: 0n }, 1.5, 10n)).toThrow();
  });
});

describe("total dokumen", () => {
  const baris = [
    { jumlah: 3, harga: 33_333n },
    { jumlah: 1, harga: 500n },
  ];
  it("memakai tarif yang diberikan dan membulatkan ke rupiah", () => {
    expect(hitungTotal(baris, 1100)).toEqual({ subtotal: 100_499n, pajak: 11_055n, total: 111_554n });
  });
  it("tanpa pajak bila tarif nol", () => {
    expect(hitungTotal(baris, 0)).toEqual({ subtotal: 100_499n, pajak: 0n, total: 100_499n });
  });
  it("tetap tepat untuk nilai yang sangat besar", () => {
    expect(hitungTotal([{ jumlah: 1_000_000, harga: 9_007_199_254_741n }], 0).total).toBe(9_007_199_254_741_000_000n);
  });
  it("menentukan status bayar", () => {
    expect([statusBayar(100n, 0n), statusBayar(100n, 1n), statusBayar(100n, 100n)]).toEqual(["BELUM_DIBAYAR", "DIBAYAR_SEBAGIAN", "LUNAS"]);
  });
});

describe("format Indonesia", () => {
  it("menulis rupiah, angka, dan persen", () => {
    expect(formatRupiah(1_250_000n)).toBe("Rp1.250.000");
    expect(formatRupiah(-500n)).toBe("-Rp500");
    expect(formatRupiah(0n)).toBe("Rp0");
    expect(formatAngka(-12_345)).toBe("-12.345");
    expect(formatPersen(1150)).toBe("11,5");
  });
  it("memakai tanggal WIB walau di UTC masih kemarin", () => {
    const saat = new Date("2026-12-27T17:05:00Z");
    expect(formatTanggal(saat)).toBe("28 Des 2026");
    expect(formatWaktu(saat)).toBe("28 Des 2026, 00.05 WIB");
  });
  it("menghitung awal bulan dan selisih hari menurut WIB", () => {
    expect(awalBulanWib(new Date("2026-11-30T18:00:00Z")).toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(selisihHari(tanggalWib(new Date("2026-12-01T00:00:00Z")), tanggalWib(new Date("2026-12-31T00:00:00Z")))).toBe(30);
  });
});
