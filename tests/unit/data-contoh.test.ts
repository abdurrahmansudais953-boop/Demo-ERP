import { describe, expect, it } from "vitest";
import { selisihHari, tanggalWib } from "@/lib/tanggal";
import { buatDataContoh } from "@/server/demo/simulasi";

type Data = ReturnType<typeof buatDataContoh>;

function periksa(d: Data, sekarang: Date) {
  const hariIni = tanggalWib(sekarang);
  const total = new Map<string, number>();
  const nilai = new Map<string, bigint>();
  const perGudang = new Map<string, number>();
  for (const g of d.pergerakan) {
    total.set(g.barangId, (total.get(g.barangId) ?? 0) + g.jumlah);
    nilai.set(g.barangId, (nilai.get(g.barangId) ?? 0n) + BigInt(g.nilai));
    const kunci = `${g.barangId}/${g.gudangId}`;
    perGudang.set(kunci, (perGudang.get(kunci) ?? 0) + g.jumlah);
    expect(g.sisaTotal).toBe(total.get(g.barangId));
    expect(g.sisaGudang).toBe(perGudang.get(kunci));
    expect(g.sisaGudang).toBeGreaterThanOrEqual(0);
  }
  for (const b of d.barang) expect(b.nilaiPersediaan).toBe(nilai.get(b.id));
  const dipesan = new Map<string, number>();
  const pesanan = new Map(d.pesananJual.map((p) => [p.id, p]));
  for (const i of d.itemPesananJual) {
    const p = pesanan.get(i.pesananJualId);
    if (!p || p.status === "DITAHAN") continue;
    const kunci = `${i.barangId}/${p.gudangId}`;
    dipesan.set(kunci, (dipesan.get(kunci) ?? 0) + i.jumlah - (i.dikirim ?? 0));
  }
  for (const s of d.saldo) {
    const kunci = `${s.barangId}/${s.gudangId}`;
    expect(s.jumlah).toBe(perGudang.get(kunci));
    expect(s.dipesan).toBe(dipesan.get(kunci) ?? 0);
    expect(s.dipesan).toBeLessThanOrEqual(s.jumlah);
  }

  expect(d.barang).toHaveLength(80);
  expect(d.barang.filter((b) => (total.get(b.id) ?? 0) < b.stokMinimum)).toHaveLength(6);
  expect(d.barang.every((b) => b.stokMinimum > 0)).toBe(true);

  const lewat = d.tagihan.filter((t) => t.jatuhTempo < hariIni && t.status !== "LUNAS");
  expect(lewat).toHaveLength(5);
  const umur = lewat.map((t) => selisihHari(t.jatuhTempo, hariIni));
  expect(umur.some((u) => u > 60)).toBe(true);
  expect(umur.some((u) => u > 30 && u <= 60)).toBe(true);
  expect(umur.some((u) => u <= 30)).toBe(true);
  expect([...d.tagihan, ...d.utang].every((t) => t.dibayar >= 0n && t.dibayar <= t.total)).toBe(true);

  const opname = d.opname.filter((o) => o.status === "MENUNGGU_PERSETUJUAN");
  expect(opname).toHaveLength(1);
  expect(d.itemOpname.filter((i) => i.opnameId === opname[0]?.id && i.jumlahHitung !== i.jumlahSistem)).toHaveLength(3);
  expect(d.pesananJual.filter((p) => p.status === "DITAHAN")).toHaveLength(1);
  expect(d.pesananJual.filter((p) => p.status === "DISETUJUI").length).toBeGreaterThanOrEqual(2);

  let kas = 0n;
  for (const k of d.kas) {
    kas += k.arah === "MASUK" ? BigInt(k.jumlah) : -BigInt(k.jumlah);
    expect(kas).toBeGreaterThanOrEqual(0n);
  }
  const semuaWaktu = [...d.pergerakan, ...d.pesananJual, ...d.suratJalan, ...d.tagihan, ...d.pembayaran, ...d.kas].map((x) => new Date(x.tanggal));
  expect(semuaWaktu.every((w) => w <= sekarang)).toBe(true);
  for (const daftar of [d.pesananJual, d.suratJalan, d.tagihan, d.pembayaran, d.pesananBeli, d.penerimaan]) {
    expect(new Set(daftar.map((x) => x.nomor)).size).toBe(daftar.length);
  }
}

describe("data contoh", () => {
  // Hari dalam minggu dan tanggal mempengaruhi hasil, jadi diuji di banyak tanggal.
  const tanggal = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 28 + i * 3, (i * 5) % 24, 7)));
  it.each(tanggal.map((t) => [t.toISOString(), t] as const))("memenuhi semua syarat pada %s", (_, t) => {
    periksa(buatDataContoh(t), t);
  });
  it("memenuhi syarat beberapa detik setelah tengah malam WIB", () => {
    const t = new Date("2026-12-31T17:00:05Z");
    periksa(buatDataContoh(t), t);
  });
  it("selalu sama untuk waktu yang sama", () => {
    const t = new Date("2026-12-28T04:00:00Z");
    expect(buatDataContoh(t)).toEqual(buatDataContoh(t));
  });
});
