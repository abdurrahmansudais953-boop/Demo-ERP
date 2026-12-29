import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { StatusPenawaran, StatusPesananJual } from "@/generated/prisma/enums";
import { batasiHalaman, PER_HALAMAN } from "@/lib/alamat";
import { formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { awalBulanWib } from "@/lib/tanggal";
import { db, type Transaksi } from "./db";
import { cocokkanItem, kunciDokumen, pajakBerlaku, pastikanBarangAda, skemaAlasan, skemaCatatan, skemaId, skemaItem, skemaPemenuhan, skemaTanggalMendatang } from "./dokumen";
import { dekripsi } from "./enkripsi";
import { hitungTotal, kemajuan } from "./hitung/dokumen";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";
import { nomorBerikutnya } from "./nomor";
import { catatGerakan, cekKekurangan, kunciBarang, ubahDipesan } from "./stok";

const JENIS = "Pesanan penjualan";
const urutTerbaru = [{ tanggal: "desc" as const }, { nomor: "desc" as const }];
const isiBarang = { include: { barang: { select: { nama: true, kode: true, satuan: true } } }, orderBy: { id: "asc" as const } };

const cariDokumen = (q?: string) => {
  const cocok = { contains: q, mode: "insensitive" as const };
  return q ? { OR: [{ nomor: cocok }, { pelanggan: { nama: cocok } }] } : {};
};

async function pastikanPelanggan(tx: Transaksi, id: string) {
  if (!(await tx.pelanggan.count({ where: { id, dihapusPada: null } }))) throw new GalatPengguna("Pelanggan tidak ditemukan.", { pelangganId: "Pilih pelanggan lain." });
}

// ---- Penawaran

export async function daftarPenawaran(s: { q?: string; status?: StatusPenawaran[]; halaman: number }) {
  const where: Prisma.PenawaranWhereInput = { dihapusPada: null, ...(s.status ? { status: { in: s.status } } : {}), ...cariDokumen(s.q) };
  const banyak = await db().penawaran.count({ where });
  const halaman = batasiHalaman(s.halaman, banyak);
  const baris = await db().penawaran.findMany({
    where,
    select: { id: true, nomor: true, tanggal: true, berlakuSampai: true, status: true, total: true, pelanggan: { select: { nama: true } } },
    orderBy: urutTerbaru, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN,
  });
  return { banyak, halaman, baris };
}

export async function ambilPenawaran(id: string) {
  const p = await db().penawaran.findFirst({
    where: { id, dihapusPada: null },
    include: { pelanggan: true, dibuatOleh: { select: { nama: true, peran: true } }, item: isiBarang, pesananJual: { select: { id: true, nomor: true } } },
  });
  return p && { ...p, pelanggan: { id: p.pelanggan.id, nama: p.pelanggan.nama, kota: p.pelanggan.kota, kontak: dekripsi(p.pelanggan.kontak), telepon: dekripsi(p.pelanggan.telepon) } };
}

const skemaPenawaran = z.object({
  id: skemaId.optional(),
  pelangganId: z.string("Pilih pelanggan.").min(1, "Pilih pelanggan."),
  berlakuSampai: skemaTanggalMendatang,
  catatan: skemaCatatan,
  item: skemaItem,
  tindakan: z.enum(["draf", "ajukan"]),
});

export function simpanPenawaran(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penjualan:buat", skemaPenawaran, masukan, async (tx, { id, item, tindakan, ...isi }, oleh) => {
    if (id) {
      await kunciDokumen(tx, "penawaran", id);
      const lama = await tx.penawaran.findUniqueOrThrow({ where: { id } });
      if (lama.status !== "DRAF" || lama.dihapusPada) throw new GalatPengguna(`${lama.nomor} bukan draf lagi, jadi tidak bisa diubah.`);
    }
    await pastikanPelanggan(tx, isi.pelangganId);
    await pastikanBarangAda(tx, item);
    const pajakBasisPoin = await pajakBerlaku(tx);
    const uang = hitungTotal(item, pajakBasisPoin);
    const status: StatusPenawaran = tindakan === "draf" ? "DRAF" : "TERKIRIM";
    const data = { ...isi, ...uang, pajakBasisPoin, status, tanggal: new Date(), item: { create: item } };
    if (id) await tx.itemPenawaran.deleteMany({ where: { penawaranId: id } });
    const p = id
      ? await tx.penawaran.update({ where: { id }, data })
      : await tx.penawaran.create({ data: { ...data, nomor: await nomorBerikutnya(tx, "PW"), dibuatOlehId: oleh.id } });
    await catatLog(tx, oleh, { aksi: id ? "Mengubah penawaran" : "Membuat penawaran", jenisData: "Penawaran", dataId: p.id, dataLabel: p.nomor, rincian: { total: formatRupiah(uang.total) } });
    return { pesan: `${p.nomor} ${status === "DRAF" ? "disimpan sebagai draf." : "siap dikirim ke pelanggan."}`, tujuan: `/penawaran/${p.id}` };
  });
}

export function batalkanPenawaran(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penjualan:buat", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    await kunciDokumen(tx, "penawaran", id);
    const p = await tx.penawaran.findUniqueOrThrow({ where: { id } });
    if (p.status !== "DRAF" && p.status !== "TERKIRIM") throw new GalatPengguna(`${p.nomor} sudah menjadi pesanan atau dibatalkan.`);
    await tx.penawaran.update({ where: { id }, data: { status: "DIBATALKAN" } });
    await catatLog(tx, oleh, { aksi: "Membatalkan penawaran", jenisData: "Penawaran", dataId: id, dataLabel: p.nomor, rincian: { alasan } });
    return `${p.nomor} dibatalkan.`;
  });
}

// ---- Pesanan

export async function daftarPesanan(s: { q?: string; status?: StatusPesananJual[]; halaman: number }) {
  const where: Prisma.PesananJualWhereInput = { dihapusPada: null, ...(s.status ? { status: { in: s.status } } : {}), ...cariDokumen(s.q) };
  const banyak = await db().pesananJual.count({ where });
  const halaman = batasiHalaman(s.halaman, banyak);
  const baris = await db().pesananJual.findMany({
    where,
    select: { id: true, nomor: true, tanggal: true, status: true, total: true, pelanggan: { select: { nama: true } }, gudang: { select: { nama: true } } },
    orderBy: urutTerbaru, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN,
  });
  return { banyak, halaman, baris };
}

export async function ambilPesanan(id: string) {
  return db().pesananJual.findFirst({
    where: { id, dihapusPada: null },
    include: {
      pelanggan: { select: { id: true, nama: true, kota: true } },
      gudang: { select: { id: true, nama: true } },
      dibuatOleh: { select: { nama: true, peran: true } },
      penawaran: { select: { id: true, nomor: true } },
      item: isiBarang,
      suratJalan: {
        select: { id: true, nomor: true, tanggal: true, status: true, tagihan: { where: { status: { not: "DIBATALKAN" } }, select: { id: true, nomor: true, status: true } } },
        orderBy: { tanggal: "asc" },
      },
    },
  });
}

function statusJual(item: { jumlah: number; dikirim: number }[], ditutup: boolean): StatusPesananJual {
  const maju = kemajuan(item.map((i) => ({ jumlah: i.jumlah, terpenuhi: i.dikirim })));
  if (maju === "PENUH") return "SELESAI";
  if (maju === "SEBAGIAN") return ditutup ? "SELESAI" : "DIKIRIM_SEBAGIAN";
  return ditutup ? "DIBATALKAN" : "DISETUJUI";
}

/** Stok cukup: langsung ditahan untuk pesanan ini. Stok kurang: pesanan menunggu dengan alasannya. */
async function tahanStok(tx: Transaksi, gudang: { id: string; nama: string }, item: { barangId: string; jumlah: number }[]) {
  const kurang = await cekKekurangan(tx, gudang.id, item);
  if (kurang.length > 0) return { status: "DITAHAN" as const, alasanDitahan: `Stok di ${gudang.nama} belum cukup: ${kurang.join("; ")}.` };
  await ubahDipesan(tx, gudang.id, item, 1);
  return { status: "DISETUJUI" as const, alasanDitahan: null };
}

const skemaPesanan = z.object({
  penawaranId: skemaId.optional(),
  pelangganId: z.string("Pilih pelanggan.").min(1, "Pilih pelanggan."),
  gudangId: z.string("Pilih gudang.").min(1, "Pilih gudang."),
  catatan: skemaCatatan,
  item: skemaItem,
});

export function buatPesanan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penjualan:buat", skemaPesanan, masukan, async (tx, { item, ...isi }, oleh) => {
    if (isi.penawaranId) {
      await kunciDokumen(tx, "penawaran", isi.penawaranId);
      const p = await tx.penawaran.findUniqueOrThrow({ where: { id: isi.penawaranId } });
      if (p.status !== "TERKIRIM" || p.dihapusPada) throw new GalatPengguna(`${p.nomor} tidak bisa dijadikan pesanan lagi.`);
      if (p.pelangganId !== isi.pelangganId) throw new GalatPengguna("Pelanggan harus sama dengan penawarannya.", { pelangganId: "Pelanggan harus sama dengan penawarannya." });
      await tx.penawaran.update({ where: { id: p.id }, data: { status: "JADI_PESANAN" } });
    }
    await pastikanPelanggan(tx, isi.pelangganId);
    const gudang = await tx.gudang.findFirst({ where: { id: isi.gudangId, dihapusPada: null } });
    if (!gudang) throw new GalatPengguna("Gudang tidak ditemukan.", { gudangId: "Pilih gudang lain." });
    await pastikanBarangAda(tx, item);
    await kunciBarang(tx, item.map((i) => i.barangId));

    const pajakBasisPoin = await pajakBerlaku(tx);
    const uang = hitungTotal(item, pajakBasisPoin);
    const stok = await tahanStok(tx, gudang, item);
    const p = await tx.pesananJual.create({
      data: { ...isi, ...uang, ...stok, pajakBasisPoin, nomor: await nomorBerikutnya(tx, "PJ"), tanggal: new Date(), dibuatOlehId: oleh.id, item: { create: item } },
    });
    await catatLog(tx, oleh, {
      aksi: "Membuat pesanan penjualan", jenisData: JENIS, dataId: p.id, dataLabel: p.nomor,
      rincian: { total: formatRupiah(uang.total), ...(stok.alasanDitahan ? { ditahan: stok.alasanDitahan } : {}) },
    });
    return { pesan: stok.status === "DITAHAN" ? `${p.nomor} tersimpan, tetapi ditahan karena stok kurang.` : `${p.nomor} tersimpan. Stoknya sudah disisihkan.`, tujuan: `/pesanan/${p.id}` };
  });
}

export function periksaStokPesanan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penjualan:buat", z.object({ id: skemaId }), masukan, async (tx, { id }, oleh) => {
    await kunciDokumen(tx, "pesananJual", id);
    const p = await tx.pesananJual.findUniqueOrThrow({ where: { id }, include: { item: true, gudang: true } });
    if (p.status !== "DITAHAN") throw new GalatPengguna(`${p.nomor} tidak sedang ditahan.`);
    await kunciBarang(tx, p.item.map((i) => i.barangId));
    const stok = await tahanStok(tx, p.gudang, p.item);
    await tx.pesananJual.update({ where: { id }, data: stok });
    if (stok.status === "DITAHAN") return "Stok masih belum cukup. Pesanan tetap ditahan.";
    await catatLog(tx, oleh, { aksi: "Melepas pesanan yang ditahan", jenisData: JENIS, dataId: id, dataLabel: p.nomor });
    return `Stok sudah cukup. ${p.nomor} siap dikirim.`;
  });
}

/** Pesanan yang belum dikirim dibatalkan. Yang sudah dikirim sebagian ditutup sisanya. */
export function tutupPesanan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penjualan:buat", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    await kunciDokumen(tx, "pesananJual", id);
    const p = await tx.pesananJual.findUniqueOrThrow({ where: { id }, include: { item: true } });
    if (!["DITAHAN", "DISETUJUI", "DIKIRIM_SEBAGIAN"].includes(p.status)) throw new GalatPengguna(`${p.nomor} sudah selesai atau dibatalkan.`);
    if (p.status !== "DITAHAN") {
      await kunciBarang(tx, p.item.map((i) => i.barangId));
      await ubahDipesan(tx, p.gudangId, p.item.map((i) => ({ barangId: i.barangId, jumlah: i.jumlah - i.dikirim })), -1);
    }
    const status = statusJual(p.item, true);
    await tx.pesananJual.update({ where: { id }, data: { status, alasanBatal: alasan, alasanDitahan: null } });
    const batal = status === "DIBATALKAN";
    await catatLog(tx, oleh, { aksi: batal ? "Membatalkan pesanan penjualan" : "Menutup sisa pesanan penjualan", jenisData: JENIS, dataId: id, dataLabel: p.nomor, rincian: { alasan } });
    return batal ? `${p.nomor} dibatalkan. Stoknya bebas lagi.` : `Sisa ${p.nomor} ditutup. Stoknya bebas lagi.`;
  });
}

// ---- Surat jalan

export async function daftarSuratJalan(s: { q?: string; bulanIni?: boolean; belumDitagih?: boolean; halaman: number }) {
  const cocok = { contains: s.q, mode: "insensitive" as const };
  const where: Prisma.SuratJalanWhereInput = {
    ...(s.bulanIni ? { status: "DISAHKAN", tanggal: { gte: awalBulanWib(new Date()) } } : {}),
    ...(s.belumDitagih ? { status: "DISAHKAN", tagihan: { none: { status: { not: "DIBATALKAN" } } } } : {}),
    ...(s.q ? { OR: [{ nomor: cocok }, { pesananJual: { pelanggan: { nama: cocok } } }] } : {}),
  };
  const semua = await db().suratJalan.findMany({ where, select: { status: true, item: { select: { jumlah: true, harga: true } } } });
  const halaman = batasiHalaman(s.halaman, semua.length);
  const baris = await db().suratJalan.findMany({
    where,
    select: {
      id: true, nomor: true, tanggal: true, status: true,
      gudang: { select: { nama: true } },
      pesananJual: { select: { pelanggan: { select: { nama: true } } } },
      item: { select: { jumlah: true, harga: true } },
      tagihan: { where: { status: { not: "DIBATALKAN" } }, select: { nomor: true } },
    },
    orderBy: urutTerbaru, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN,
  });
  const nilai = (item: { jumlah: number; harga: bigint }[]) => item.reduce((n, i) => n + BigInt(i.jumlah) * i.harga, 0n);
  return {
    banyak: semua.length,
    halaman,
    nilaiSemua: semua.reduce((n, x) => (x.status === "DISAHKAN" ? n + nilai(x.item) : n), 0n),
    baris: baris.map(({ item, pesananJual, tagihan, ...b }) => ({ ...b, pelanggan: pesananJual.pelanggan.nama, nilai: nilai(item), tagihan: tagihan[0]?.nomor ?? null })),
  };
}

export async function ambilSuratJalan(id: string) {
  const s = await db().suratJalan.findUnique({
    where: { id },
    include: {
      gudang: { select: { nama: true } },
      dibuatOleh: { select: { nama: true, peran: true } },
      pesananJual: { include: { pelanggan: true, penawaran: { select: { id: true, nomor: true } } } },
      // Nilai pokok tidak diambil supaya laba tidak ikut terkirim ke layar
      item: { select: { id: true, barangId: true, jumlah: true, harga: true, barang: { select: { nama: true, kode: true, satuan: true } } }, orderBy: { id: "asc" } },
      tagihan: { where: { status: { not: "DIBATALKAN" } }, select: { id: true, nomor: true, status: true } },
    },
  });
  if (!s) return null;
  const { pelanggan: m, ...pesanan } = s.pesananJual;
  return { ...s, pesananJual: pesanan, pelanggan: { id: m.id, nama: m.nama, kota: m.kota, kontak: dekripsi(m.kontak), telepon: dekripsi(m.telepon), alamat: dekripsi(m.alamat) } };
}

/** Di sinilah stok benar-benar berkurang, bersama surat jalan dan status pesanannya. */
export function sahkanSuratJalan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "surat-jalan:buat", skemaPemenuhan, masukan, async (tx, { id, catatan, item: isian }, oleh) => {
    await kunciDokumen(tx, "pesananJual", id);
    const p = await tx.pesananJual.findUniqueOrThrow({ where: { id }, include: { item: true } });
    if (p.status !== "DISETUJUI" && p.status !== "DIKIRIM_SEBAGIAN") throw new GalatPengguna(`${p.nomor} tidak sedang menunggu pengiriman.`);
    const dikirim = cocokkanItem(p.item, isian, (i) => i.dikirim);
    await kunciBarang(tx, dikirim.map((d) => d.asal.barangId));
    await ubahDipesan(tx, p.gudangId, dikirim.map(({ asal, jumlah }) => ({ barangId: asal.barangId, jumlah })), -1);

    const nomor = await nomorBerikutnya(tx, "SJ");
    const sj = await tx.suratJalan.create({ data: { nomor, tanggal: new Date(), pesananJualId: id, gudangId: p.gudangId, catatan, dibuatOlehId: oleh.id } });
    for (const { asal, jumlah } of dikirim) {
      const { nilai } = await catatGerakan(tx, { barangId: asal.barangId, gudangId: p.gudangId, jenis: "KELUAR", jumlah: -jumlah, sumber: { jenis: "SURAT_JALAN", id: sj.id, nomor }, olehId: oleh.id });
      await tx.itemSuratJalan.create({ data: { suratJalanId: sj.id, itemPesananJualId: asal.id, barangId: asal.barangId, jumlah, harga: asal.harga, nilaiPokok: -nilai } });
      await tx.itemPesananJual.update({ where: { id: asal.id }, data: { dikirim: { increment: jumlah } } });
      asal.dikirim += jumlah;
    }
    await tx.pesananJual.update({ where: { id }, data: { status: statusJual(p.item, false) } });
    await catatLog(tx, oleh, { aksi: "Mengesahkan surat jalan", jenisData: "Surat jalan", dataId: sj.id, dataLabel: nomor, rincian: { pesanan: p.nomor } });
    return { pesan: `${nomor} disahkan. Stok sudah berkurang.`, tujuan: `/surat-jalan/${sj.id}` };
  });
}

export function batalkanSuratJalan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "surat-jalan:buat", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    const awal = await tx.suratJalan.findUnique({ where: { id }, select: { pesananJualId: true } });
    if (!awal) throw new GalatPengguna("Surat jalan tidak ditemukan.");
    await kunciDokumen(tx, "pesananJual", awal.pesananJualId);
    await kunciDokumen(tx, "suratJalan", id);
    const s = await tx.suratJalan.findUniqueOrThrow({
      where: { id },
      include: { item: true, tagihan: { where: { status: { not: "DIBATALKAN" } } }, pesananJual: { include: { item: true } } },
    });
    if (s.status === "DIBATALKAN") throw new GalatPengguna(`${s.nomor} sudah dibatalkan sebelumnya.`);
    if (s.tagihan[0]) throw new GalatPengguna(`${s.nomor} sudah ditagih lewat ${s.tagihan[0].nomor}. Batalkan tagihannya dulu.`);
    await kunciBarang(tx, s.item.map((i) => i.barangId));

    const pesanan = s.pesananJual;
    const ditutup = pesanan.alasanBatal !== null;
    for (const i of s.item) {
      await catatGerakan(tx, {
        barangId: i.barangId, gudangId: s.gudangId, jenis: "MASUK", jumlah: i.jumlah, nilaiMasuk: i.nilaiPokok,
        sumber: { jenis: "SURAT_JALAN", id, nomor: s.nomor }, catatan: `Pembatalan. ${alasan}`, pembalik: true, olehId: oleh.id,
      });
      await tx.itemPesananJual.update({ where: { id: i.itemPesananJualId }, data: { dikirim: { decrement: i.jumlah } } });
      const asal = pesanan.item.find((x) => x.id === i.itemPesananJualId);
      if (asal) asal.dikirim -= i.jumlah;
    }
    // Pesanan yang masih berjalan tetap berhak atas barangnya
    if (!ditutup) await ubahDipesan(tx, s.gudangId, s.item, 1);
    await tx.suratJalan.update({ where: { id }, data: { status: "DIBATALKAN", alasanBatal: alasan } });
    await tx.pesananJual.update({ where: { id: pesanan.id }, data: { status: statusJual(pesanan.item, ditutup) } });
    await catatLog(tx, oleh, { aksi: "Membatalkan surat jalan", jenisData: "Surat jalan", dataId: id, dataLabel: s.nomor, rincian: { alasan } });
    return `${s.nomor} dibatalkan. Stok sudah dikembalikan.`;
  });
}

// ---- Bahan formulir

/** Barang, harga jual, dan stok bebas tiap gudang. Harga beli sengaja tidak ikut. */
export async function bahanPenjualan() {
  const [barang, pelanggan, gudang, pajakBasisPoin] = await Promise.all([
    db().barang.findMany({
      where: { dihapusPada: null },
      select: { id: true, kode: true, nama: true, kategori: true, satuan: true, hargaJual: true, saldo: true },
      orderBy: [{ kategori: "asc" }, { nama: "asc" }],
    }),
    db().pelanggan.findMany({ where: { dihapusPada: null }, select: { id: true, nama: true, kota: true }, orderBy: { nama: "asc" } }),
    db().gudang.findMany({ where: { dihapusPada: null }, select: { id: true, nama: true }, orderBy: { kode: "desc" } }),
    db().$transaction(pajakBerlaku),
  ]);
  return {
    pelanggan, gudang, pajakBasisPoin,
    barang: barang.map(({ saldo, hargaJual, ...b }) => ({ ...b, harga: hargaJual, tersedia: Object.fromEntries(saldo.map((s) => [s.gudangId, s.jumlah - s.dipesan])) })),
  };
}

export async function bahanPembelian() {
  const [barang, pemasok, gudang, pajakBasisPoin] = await Promise.all([
    db().barang.findMany({
      where: { dihapusPada: null },
      select: { id: true, kode: true, nama: true, kategori: true, satuan: true, hargaBeliTerakhir: true },
      orderBy: [{ kategori: "asc" }, { nama: "asc" }],
    }),
    db().pemasok.findMany({ where: { dihapusPada: null }, select: { id: true, nama: true, kota: true }, orderBy: { nama: "asc" } }),
    db().gudang.findMany({ where: { dihapusPada: null }, select: { id: true, nama: true }, orderBy: { kode: "desc" } }),
    db().$transaction(pajakBerlaku),
  ]);
  return { pemasok, gudang, pajakBasisPoin, barang: barang.map(({ hargaBeliTerakhir, ...b }) => ({ ...b, harga: hargaBeliTerakhir, tersedia: {} })) };
}
