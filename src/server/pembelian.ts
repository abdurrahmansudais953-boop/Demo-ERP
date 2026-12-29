import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Peran, StatusPesananBeli } from "@/generated/prisma/enums";
import { batasiHalaman, PER_HALAMAN } from "@/lib/alamat";
import { formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { tambahHari, tanggalWib } from "@/lib/tanggal";
import { db } from "./db";
import { cocokkanItem, kunciDokumen, pajakBerlaku, pastikanBarangAda, skemaAlasan, skemaCatatan, skemaId, skemaItem, skemaPemenuhan } from "./dokumen";
import { boleh } from "./hak-akses";
import { hitungTotal, kemajuan } from "./hitung/dokumen";
import { GalatPengguna, jalankan, type Pelaku } from "./jalankan";
import { catatLog } from "./log";
import { nomorBerikutnya } from "./nomor";
import { catatGerakan, kunciBarang } from "./stok";

const JENIS = "Pesanan pembelian";
const SUDAH_DISETUJUI: StatusPesananBeli[] = ["DISETUJUI", "DITERIMA_SEBAGIAN", "SELESAI"];

function statusBeli(item: { jumlah: number; diterima: number }[], ditutup: boolean): StatusPesananBeli {
  const maju = kemajuan(item.map((i) => ({ jumlah: i.jumlah, terpenuhi: i.diterima })));
  if (maju === "PENUH") return "SELESAI";
  if (maju === "SEBAGIAN") return ditutup ? "SELESAI" : "DITERIMA_SEBAGIAN";
  return ditutup ? "DIBATALKAN" : "DISETUJUI";
}

/** Gudang hanya melihat pesanan yang sudah disetujui, tanpa harga. */
export async function daftarPembelian(peran: Peran, s: { q?: string; status?: StatusPesananBeli[]; halaman: number }) {
  const cocok = { contains: s.q, mode: "insensitive" as const };
  const lihatHarga = boleh(peran, "harga-beli:lihat");
  const where: Prisma.PesananBeliWhereInput = {
    dihapusPada: null,
    AND: [s.status ? { status: { in: s.status } } : {}, lihatHarga ? {} : { status: { in: SUDAH_DISETUJUI } }],
    ...(s.q ? { OR: [{ nomor: cocok }, { pemasok: { nama: cocok } }] } : {}),
  };
  const banyak = await db().pesananBeli.count({ where });
  const halaman = batasiHalaman(s.halaman, banyak);
  const baris = await db().pesananBeli.findMany({
    where,
    select: { id: true, nomor: true, tanggal: true, status: true, total: true, pemasok: { select: { nama: true } }, gudang: { select: { nama: true } } },
    orderBy: [{ tanggal: "desc" }, { nomor: "desc" }],
    skip: (halaman - 1) * PER_HALAMAN,
    take: PER_HALAMAN,
  });
  return { banyak, halaman, baris: baris.map((b) => ({ ...b, total: lihatHarga ? b.total : null })) };
}

export async function ambilPembelian(id: string, peran: Peran) {
  const p = await db().pesananBeli.findFirst({
    where: { id, dihapusPada: null, ...(boleh(peran, "harga-beli:lihat") ? {} : { status: { in: SUDAH_DISETUJUI } }) },
    include: {
      pemasok: { select: { id: true, nama: true, kota: true } },
      gudang: { select: { id: true, nama: true } },
      dibuatOleh: { select: { nama: true, peran: true } },
      disetujuiOleh: { select: { nama: true } },
      item: { include: { barang: { select: { nama: true, kode: true, satuan: true } } }, orderBy: { id: "asc" } },
      penerimaan: {
        include: { dibuatOleh: { select: { nama: true } }, item: { select: { jumlah: true, barang: { select: { nama: true, satuan: true } } } }, utang: true },
        orderBy: { tanggal: "asc" },
      },
    },
  });
  if (!p) return null;
  const { item, penerimaan, subtotal, pajak, total, pajakBasisPoin, ...umum } = p;
  const lihatHarga = boleh(peran, "harga-beli:lihat");
  return {
    ...umum,
    uang: lihatHarga ? { subtotal, pajak, total, pajakBasisPoin } : null,
    item: item.map((i) => ({ id: i.id, barangId: i.barangId, barang: i.barang, jumlah: i.jumlah, diterima: i.diterima, harga: lihatHarga ? i.harga : null })),
    penerimaan: penerimaan.map(({ utang, item: isi, ...t }) => ({
      id: t.id, nomor: t.nomor, tanggal: t.tanggal, status: t.status, alasanBatal: t.alasanBatal, catatan: t.catatan, oleh: t.dibuatOleh.nama,
      isi: isi.map((i) => ({ nama: i.barang.nama, satuan: i.barang.satuan, jumlah: i.jumlah })),
      utang: lihatHarga && utang ? { total: utang.total, dibayar: utang.dibayar, jatuhTempo: utang.jatuhTempo, status: utang.status } : null,
    })),
  };
}

const skemaPesanan = z.object({
  id: skemaId.optional(),
  pemasokId: z.string("Pilih pemasok.").min(1, "Pilih pemasok."),
  gudangId: z.string("Pilih gudang.").min(1, "Pilih gudang."),
  catatan: skemaCatatan,
  item: skemaItem,
  tindakan: z.enum(["draf", "ajukan"]),
});

export function simpanPesananBeli(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "pembelian:buat", skemaPesanan, masukan, async (tx, { id, item, tindakan, ...isi }, oleh) => {
    if (id) {
      await kunciDokumen(tx, "pesananBeli", id);
      const lama = await tx.pesananBeli.findUniqueOrThrow({ where: { id } });
      if (lama.status !== "DRAF" || lama.dihapusPada) throw new GalatPengguna(`${lama.nomor} sudah diajukan, jadi tidak bisa diubah lagi.`);
    }
    if (!(await tx.pemasok.count({ where: { id: isi.pemasokId, dihapusPada: null } }))) throw new GalatPengguna("Pemasok tidak ditemukan.", { pemasokId: "Pilih pemasok lain." });
    if (!(await tx.gudang.count({ where: { id: isi.gudangId, dihapusPada: null } }))) throw new GalatPengguna("Gudang tidak ditemukan.", { gudangId: "Pilih gudang lain." });
    await pastikanBarangAda(tx, item);

    const { batasPersetujuanBeli } = await tx.pengaturan.findUniqueOrThrow({ where: { id: 1 } });
    const pajakBasisPoin = await pajakBerlaku(tx);
    const uang = hitungTotal(item, pajakBasisPoin);
    const lewatBatas = uang.total > batasPersetujuanBeli;
    const langsungSetuju = boleh(oleh.peran, "pembelian:setujui");
    const status: StatusPesananBeli = tindakan === "draf" ? "DRAF" : lewatBatas && !langsungSetuju ? "MENUNGGU_PERSETUJUAN" : "DISETUJUI";
    const waktu = new Date();
    const data = {
      ...isi, ...uang, pajakBasisPoin, status, tanggal: waktu,
      ...(status === "DISETUJUI" && lewatBatas ? { disetujuiOlehId: oleh.id, disetujuiPada: waktu } : {}),
      item: { create: item },
    };
    if (id) await tx.itemPesananBeli.deleteMany({ where: { pesananBeliId: id } });
    const pesanan = id
      ? await tx.pesananBeli.update({ where: { id }, data })
      : await tx.pesananBeli.create({ data: { ...data, nomor: await nomorBerikutnya(tx, "PB"), dibuatOlehId: oleh.id } });

    await catatLog(tx, oleh, {
      aksi: status === "DRAF" ? (id ? "Mengubah draf pembelian" : "Membuat draf pembelian") : "Mengajukan pesanan pembelian",
      jenisData: JENIS, dataId: pesanan.id, dataLabel: pesanan.nomor, rincian: { total: formatRupiah(uang.total) },
    });
    if (status === "MENUNGGU_PERSETUJUAN") {
      await tx.notifikasi.create({
        data: { peran: "PEMILIK", judul: "Pesanan pembelian menunggu persetujuan", isi: `${pesanan.nomor} senilai ${formatRupiah(uang.total)} melewati batas persetujuan.`, tautan: `/pembelian/${pesanan.id}` },
      });
    }
    const kabar = { DRAF: "disimpan sebagai draf.", MENUNGGU_PERSETUJUAN: "diajukan dan menunggu persetujuan Pemilik.", DISETUJUI: "disetujui dan siap diterima." }[status as "DRAF"];
    return { pesan: `${pesanan.nomor} ${kabar}`, tujuan: `/pembelian/${pesanan.id}` };
  });
}

async function putuskan(pelaku: Pelaku | null, skema: z.ZodType<{ id: string; alasan?: string }>, masukan: unknown, setuju: boolean): Promise<HasilAksi> {
  return jalankan(pelaku, "pembelian:setujui", skema, masukan, async (tx, { id, alasan }, oleh) => {
    await kunciDokumen(tx, "pesananBeli", id);
    const p = await tx.pesananBeli.findUniqueOrThrow({ where: { id } });
    if (p.status !== "MENUNGGU_PERSETUJUAN") throw new GalatPengguna(`${p.nomor} sudah diputuskan sebelumnya.`);
    await tx.pesananBeli.update({
      where: { id },
      data: setuju ? { status: "DISETUJUI", disetujuiOlehId: oleh.id, disetujuiPada: new Date() } : { status: "DITOLAK", alasanTutup: alasan },
    });
    await catatLog(tx, oleh, {
      aksi: setuju ? "Menyetujui pesanan pembelian" : "Menolak pesanan pembelian",
      jenisData: JENIS, dataId: id, dataLabel: p.nomor, rincian: { total: formatRupiah(p.total), ...(alasan ? { alasan } : {}) },
    });
    return setuju ? `${p.nomor} disetujui. Gudang bisa menerima barangnya.` : `${p.nomor} ditolak.`;
  });
}

export const setujuiPesananBeli = (pelaku: Pelaku | null, masukan: unknown) => putuskan(pelaku, z.object({ id: skemaId }), masukan, true);
export const tolakPesananBeli = (pelaku: Pelaku | null, masukan: unknown) => putuskan(pelaku, skemaAlasan, masukan, false);

/** Pesanan yang belum diterima dibatalkan. Yang sudah diterima sebagian ditutup sisanya. */
export function tutupPesananBeli(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "pembelian:buat", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    await kunciDokumen(tx, "pesananBeli", id);
    const p = await tx.pesananBeli.findUniqueOrThrow({ where: { id }, include: { item: true } });
    if (!["DRAF", "MENUNGGU_PERSETUJUAN", "DISETUJUI", "DITERIMA_SEBAGIAN"].includes(p.status)) throw new GalatPengguna(`${p.nomor} sudah selesai atau dibatalkan.`);
    const status = statusBeli(p.item, true);
    await tx.pesananBeli.update({ where: { id }, data: { status, alasanTutup: alasan } });
    const batal = status === "DIBATALKAN";
    await catatLog(tx, oleh, { aksi: batal ? "Membatalkan pesanan pembelian" : "Menutup sisa pesanan pembelian", jenisData: JENIS, dataId: id, dataLabel: p.nomor, rincian: { alasan } });
    return batal ? `${p.nomor} dibatalkan.` : `Sisa ${p.nomor} ditutup.`;
  });
}

/** Barang masuk, harga pokok, utang, dan status pesanan berubah bersama dalam satu transaksi. */
export function terimaBarang(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penerimaan:catat", skemaPemenuhan, masukan, async (tx, { id, catatan, item: isian }, oleh) => {
    await kunciDokumen(tx, "pesananBeli", id);
    const p = await tx.pesananBeli.findUniqueOrThrow({ where: { id }, include: { item: true } });
    if (p.status !== "DISETUJUI" && p.status !== "DITERIMA_SEBAGIAN") throw new GalatPengguna(`${p.nomor} tidak sedang menunggu barang.`);
    const diterima = cocokkanItem(p.item, isian, (i) => i.diterima);
    await kunciBarang(tx, diterima.map((d) => d.asal.barangId));

    const waktu = new Date();
    const nomor = await nomorBerikutnya(tx, "TB", waktu);
    const penerimaan = await tx.penerimaan.create({
      data: {
        nomor, tanggal: waktu, pesananBeliId: id, gudangId: p.gudangId, catatan, dibuatOlehId: oleh.id,
        item: { create: diterima.map(({ asal, jumlah }) => ({ itemPesananBeliId: asal.id, barangId: asal.barangId, jumlah, harga: asal.harga })) },
      },
    });
    for (const { asal, jumlah } of diterima) {
      await catatGerakan(tx, {
        barangId: asal.barangId, gudangId: p.gudangId, jenis: "MASUK", jumlah, nilaiMasuk: asal.harga * BigInt(jumlah),
        sumber: { jenis: "PENERIMAAN", id: penerimaan.id, nomor }, olehId: oleh.id,
      });
      await tx.barang.update({ where: { id: asal.barangId }, data: { hargaBeliTerakhir: asal.harga } });
      await tx.itemPesananBeli.update({ where: { id: asal.id }, data: { diterima: { increment: jumlah } } });
      asal.diterima += jumlah;
    }
    const status = statusBeli(p.item, false);
    await tx.pesananBeli.update({ where: { id }, data: { status } });

    const { total } = hitungTotal(diterima.map(({ asal, jumlah }) => ({ jumlah, harga: asal.harga })), p.pajakBasisPoin);
    const { jatuhTempoHari } = await tx.pengaturan.findUniqueOrThrow({ where: { id: 1 } });
    await tx.utang.create({ data: { penerimaanId: penerimaan.id, pemasokId: p.pemasokId, tanggal: waktu, jatuhTempo: tambahHari(tanggalWib(waktu), jatuhTempoHari), total } });
    await catatLog(tx, oleh, { aksi: "Menerima barang", jenisData: "Penerimaan", dataId: penerimaan.id, dataLabel: nomor, rincian: { pesanan: p.nomor } });
    return { pesan: `${nomor} tercatat. Stok sudah bertambah${status === "SELESAI" ? "." : ", sisanya masih ditunggu."}`, tujuan: `/pembelian/${id}` };
  });
}

export function batalkanPenerimaan(pelaku: Pelaku | null, masukan: unknown): Promise<HasilAksi> {
  return jalankan(pelaku, "penerimaan:catat", skemaAlasan, masukan, async (tx, { id, alasan }, oleh) => {
    const awal = await tx.penerimaan.findUnique({ where: { id }, select: { pesananBeliId: true } });
    if (!awal) throw new GalatPengguna("Penerimaan tidak ditemukan.");
    await kunciDokumen(tx, "pesananBeli", awal.pesananBeliId);
    const t = await tx.penerimaan.findUniqueOrThrow({ where: { id }, include: { item: { include: { barang: true } }, utang: true, pesananBeli: { include: { item: true } } } });
    if (t.status === "DIBATALKAN") throw new GalatPengguna(`${t.nomor} sudah dibatalkan sebelumnya.`);
    if (t.utang && t.utang.dibayar > 0n) throw new GalatPengguna(`Utang dari ${t.nomor} sudah dibayar, jadi penerimaannya tidak bisa dibatalkan.`);
    await kunciBarang(tx, t.item.map((i) => i.barangId));

    for (const i of t.item) {
      const saldo = await tx.saldoStok.findUnique({ where: { barangId_gudangId: { barangId: i.barangId, gudangId: t.gudangId } } });
      const bebas = (saldo?.jumlah ?? 0) - (saldo?.dipesan ?? 0);
      if (bebas < i.jumlah) throw new GalatPengguna(`${i.barang.nama} dari ${t.nomor} sudah terpakai atau dipesan pelanggan. Yang bebas tinggal ${Math.max(bebas, 0)} ${i.barang.satuan}.`);
      await catatGerakan(tx, {
        barangId: i.barangId, gudangId: t.gudangId, jenis: "KELUAR", jumlah: -i.jumlah, nilaiKeluar: i.harga * BigInt(i.jumlah),
        sumber: { jenis: "PENERIMAAN", id, nomor: t.nomor }, catatan: `Pembatalan. ${alasan}`, pembalik: true, olehId: oleh.id,
      });
      await tx.itemPesananBeli.update({ where: { id: i.itemPesananBeliId }, data: { diterima: { decrement: i.jumlah } } });
      const asal = t.pesananBeli.item.find((x) => x.id === i.itemPesananBeliId);
      if (asal) asal.diterima -= i.jumlah;
    }
    await tx.penerimaan.update({ where: { id }, data: { status: "DIBATALKAN", alasanBatal: alasan } });
    if (t.utang) await tx.utang.update({ where: { id: t.utang.id }, data: { status: "DIBATALKAN" } });
    await tx.pesananBeli.update({ where: { id: t.pesananBeliId }, data: { status: statusBeli(t.pesananBeli.item, t.pesananBeli.alasanTutup !== null) } });
    await catatLog(tx, oleh, { aksi: "Membatalkan penerimaan", jenisData: "Penerimaan", dataId: id, dataLabel: t.nomor, rincian: { alasan } });
    return `${t.nomor} dibatalkan. Stok dan utangnya sudah dikembalikan.`;
  });
}
