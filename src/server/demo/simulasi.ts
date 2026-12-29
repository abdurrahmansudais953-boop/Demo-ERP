import type { Prisma } from "@/generated/prisma/client";
import type { JenisPergerakan, Peran } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { awalHariWib, HARI_MS, selisihHari, tambahHari, tanggalWib } from "@/lib/tanggal";
import { hitungTotal, statusBayar } from "../hitung/dokumen";
import { bagiBulat, barangKeluar, barangMasuk, hargaPokok, type Persediaan } from "../hitung/persediaan";
import { periodeNomor, susunNomor } from "../nomor-format";
import { buatAcak } from "./acak";
import {
  AKUN_CONTOH,
  BARANG_CONTOH,
  GUDANG_CONTOH,
  KODE_TIDAK_BERGERAK,
  PELANGGAN_CONTOH,
  PEMASOK_CONTOH,
  PENGATURAN_CONTOH,
} from "./daftar";

const BENIH = 20_240_817;
const HARI_AWAL = -95;
const HARI_TRANSAKSI = -90;
/** Seberapa jauh stok minimum di atas sisa stok, dari yang paling kritis. Enam barang. */
const JARAK_DARI_MINIMUM = [1.6, 0.9, 0.55, 0.35, 0.2, 0.1];
/** Umur tunggakan (hari) untuk 5 tagihan yang lewat jatuh tempo. */
const RENTANG_TUNGGAKAN: [number, number][] = [
  [61, 90],
  [31, 60],
  [15, 30],
  [6, 14],
  [1, 5],
];

const [UTAMA, TIMUR] = GUDANG_CONTOH;
type IdGudang = (typeof GUDANG_CONTOH)[number]["id"];
type BarangContoh = (typeof BARANG_CONTOH)[number];
type Tempat = { barang: BarangContoh; isi: Persediaan; saldo: Record<IdGudang, number>; dipesan: Record<IdGudang, number>; hargaBeliTerakhir: bigint };
type Baris = { barang: BarangContoh; jumlah: number; harga: bigint };

function akun(peran: Peran) {
  const ada = AKUN_CONTOH.find((a) => a.peran === peran);
  if (!ada) throw new Error(`Akun ${peran} tidak ada`);
  return ada;
}
const PEMILIK = akun("PEMILIK");
const GUDANG = akun("GUDANG");
const PENJUALAN = akun("PENJUALAN");
const KEUANGAN = akun("KEUANGAN");

function hargaJual(b: BarangContoh): bigint {
  const persen = 122 + (b.indeksKategori % 4) * 5;
  return BigInt(Math.ceil((b.hargaBeli * persen) / 100 / 500) * 500);
}

/**
 * Menjalankan 90 hari usaha di memori lalu mengembalikan baris siap simpan.
 * Tidak menyentuh database, dan hasilnya sama untuk tanggal yang sama.
 */
export function buatDataContoh(sekarang: Date) {
  const acak = buatAcak(BENIH);
  const hariIni = tanggalWib(sekarang);
  const awalHariIni = awalHariWib(sekarang).getTime();

  const hasil = {
    pergerakan: [] as Prisma.PergerakanStokCreateManyInput[],
    pesananBeli: [] as Prisma.PesananBeliCreateManyInput[],
    itemPesananBeli: [] as Prisma.ItemPesananBeliCreateManyInput[],
    penerimaan: [] as Prisma.PenerimaanCreateManyInput[],
    itemPenerimaan: [] as Prisma.ItemPenerimaanCreateManyInput[],
    utang: [] as (Prisma.UtangCreateManyInput & { total: bigint; dibayar: bigint; tanggal: Date; jatuhTempo: Date; id: string })[],
    penawaran: [] as Prisma.PenawaranCreateManyInput[],
    itemPenawaran: [] as Prisma.ItemPenawaranCreateManyInput[],
    pesananJual: [] as Prisma.PesananJualCreateManyInput[],
    itemPesananJual: [] as Prisma.ItemPesananJualCreateManyInput[],
    suratJalan: [] as Prisma.SuratJalanCreateManyInput[],
    itemSuratJalan: [] as Prisma.ItemSuratJalanCreateManyInput[],
    tagihan: [] as (Prisma.TagihanCreateManyInput & { total: bigint; dibayar: bigint; tanggal: Date; jatuhTempo: Date; id: string })[],
    pembayaran: [] as Prisma.PembayaranCreateManyInput[],
    kas: [] as Prisma.KasCreateManyInput[],
    opname: [] as Prisma.StokOpnameCreateManyInput[],
    itemOpname: [] as Prisma.ItemOpnameCreateManyInput[],
    log: [] as (Omit<Prisma.LogAktivitasCreateManyInput, "putaran"> & { waktu: Date })[],
    notifikasi: [] as Prisma.NotifikasiCreateManyInput[],
  };

  // ---- Alat bantu waktu, nomor, dan log

  /** Jam kerja pada hari ke-n. Untuk hari ini, jamnya dimampatkan supaya tidak pernah di masa depan. */
  function waktu(hari: number, jam: number, menit = 0): Date {
    const awal = awalHariIni + hari * HARI_MS;
    if (hari < 0) return new Date(awal + (jam * 60 + menit) * 60_000);
    const bagian = (jam * 60 + menit) / (24 * 60);
    return new Date(awal + Math.floor(bagian * (sekarang.getTime() - awal)));
  }
  const hariMinggu = (hari: number) => tambahHari(hariIni, hari).getUTCDay() === 0;
  const hariKerja = (hari: number) => (hari < 0 && hariMinggu(hari) ? hari + 1 : hari);

  const penghitung = new Map<string, { jenis: string; periode: string; terakhir: number }>();
  function nomor(jenis: string, saat: Date): string {
    const periode = periodeNomor(saat);
    const kunci = `${jenis}-${periode}`;
    const ada = penghitung.get(kunci) ?? { jenis, periode, terakhir: 0 };
    ada.terakhir += 1;
    penghitung.set(kunci, ada);
    return susunNomor(jenis, periode, ada.terakhir);
  }

  function log(saat: Date, siapa: (typeof AKUN_CONTOH)[number], aksi: string, jenisData: string, dataId: string, dataLabel: string, rincian?: Prisma.InputJsonObject) {
    hasil.log.push({ waktu: saat, penggunaId: siapa.id, namaPengguna: siapa.nama, peran: siapa.peran, aksi, jenisData, dataId, dataLabel, rincian });
  }

  // ---- Antrean kejadian: selalu dijalankan menurut waktu, yang di masa depan tidak dijalankan

  const antrean: { saat: Date; urut: number; jalan: () => void }[] = [];
  let urut = 0;
  const jadwalkan = (saat: Date, jalan: () => void) => antrean.push({ saat, urut: urut++, jalan });
  function jalankanAntrean() {
    for (;;) {
      antrean.sort((a, b) => a.saat.getTime() - b.saat.getTime() || a.urut - b.urut);
      const berikut = antrean[0];
      if (!berikut || berikut.saat > sekarang) return;
      antrean.shift();
      berikut.jalan();
    }
  }

  // ---- Stok

  const tempat = new Map<string, Tempat>(
    BARANG_CONTOH.map((barang) => [
      barang.id,
      {
        barang,
        isi: { jumlah: 0, nilai: 0n },
        saldo: { [UTAMA.id]: 0, [TIMUR.id]: 0 } as Record<IdGudang, number>,
        dipesan: { [UTAMA.id]: 0, [TIMUR.id]: 0 } as Record<IdGudang, number>,
        hargaBeliTerakhir: BigInt(barang.hargaBeli),
      },
    ]),
  );
  const ambil = (id: string): Tempat => {
    const t = tempat.get(id);
    if (!t) throw new Error(`Barang ${id} tidak ada`);
    return t;
  };
  const tersedia = (t: Tempat, g: IdGudang) => t.saldo[g] - t.dipesan[g];

  function gerakkan(p: {
    saat: Date;
    jenis: JenisPergerakan;
    barangId: string;
    gudangId: IdGudang;
    jumlah: number;
    nilaiMasuk?: bigint;
    sumber: { jenis: string; id?: string; nomor: string };
    oleh: string;
    catatan?: string;
  }): bigint {
    const t = ambil(p.barangId);
    let nilai: bigint;
    if (p.jumlah > 0) {
      nilai = p.nilaiMasuk ?? hargaPokok(t.isi) * BigInt(p.jumlah);
      t.isi = barangMasuk(t.isi, p.jumlah, nilai);
    } else {
      const { nilaiKeluar, ...sisa } = barangKeluar(t.isi, -p.jumlah);
      nilai = -nilaiKeluar;
      t.isi = sisa;
    }
    t.saldo[p.gudangId] += p.jumlah;
    if (t.saldo[p.gudangId] < 0) throw new Error(`Stok ${p.barangId} minus`);
    hasil.pergerakan.push({
      tanggal: p.saat,
      jenis: p.jenis,
      barangId: p.barangId,
      gudangId: p.gudangId,
      jumlah: p.jumlah,
      sisaGudang: t.saldo[p.gudangId],
      sisaTotal: t.isi.jumlah,
      nilai,
      sumberJenis: p.sumber.jenis,
      sumberId: p.sumber.id,
      sumberNomor: p.sumber.nomor,
      dicatatOlehId: p.oleh,
      catatan: p.catatan,
    });
    return nilai;
  }

  // ---- Saldo awal

  {
    const saat = waktu(HARI_AWAL, 8);
    const no = nomor("SA", saat);
    for (const b of BARANG_CONTOH) {
      const bagian: [IdGudang, number][] = [
        [UTAMA.id, Math.ceil(b.stokMinimum * 2.2)],
        [TIMUR.id, Math.ceil(b.stokMinimum * 1.1)],
      ];
      for (const [gudangId, jumlah] of bagian) {
        gerakkan({
          saat, jenis: "MASUK", barangId: b.id, gudangId, jumlah,
          nilaiMasuk: BigInt(b.hargaBeli) * BigInt(jumlah),
          sumber: { jenis: "SALDO_AWAL", nomor: no }, oleh: GUDANG.id, catatan: "Saldo awal",
        });
      }
    }
    log(saat, GUDANG, "Mencatat saldo awal stok", "Pergerakan stok", no, no);
  }

  // ---- Pembelian

  let urutPB = 0;
  function buatPesananBeli(saat: Date, pemasokId: string, gudangId: IdGudang, baris: Baris[], teruskan: boolean) {
    const id = `pesanan-beli-${++urutPB}`;
    const no = nomor("PB", saat);
    const uang = hitungTotal(baris, PENGATURAN_CONTOH.pajakBasisPoin);
    const perluSetuju = uang.total > PENGATURAN_CONTOH.batasPersetujuanBeli;
    const po: Prisma.PesananBeliCreateManyInput = {
      id, nomor: no, tanggal: saat, pemasokId, gudangId,
      status: perluSetuju ? "MENUNGGU_PERSETUJUAN" : "DISETUJUI",
      ...uang, pajakBasisPoin: PENGATURAN_CONTOH.pajakBasisPoin, dibuatOlehId: KEUANGAN.id,
    };
    hasil.pesananBeli.push(po);
    const item = baris.map((b, i) => ({ id: `${id}-${i + 1}`, pesananBeliId: id, barangId: b.barang.id, jumlah: b.jumlah, harga: b.harga, diterima: 0 }));
    hasil.itemPesananBeli.push(...item);
    log(saat, KEUANGAN, "Membuat pesanan pembelian", "Pesanan pembelian", id, no, { total: formatRupiah(uang.total) });
    if (!teruskan) return;

    const hariPO = selisihHari(hariIni, tanggalWib(saat));
    const jeda = acak.bulat(3, 6);
    const sebagian = acak.peluang(0.25);
    const terima = (porsi: number) => (terimaSaat: Date) => {
      const idTerima = `${id}-terima-${hasil.penerimaan.length + 1}`;
      const noTerima = nomor("TB", terimaSaat);
      const diterima: Baris[] = [];
      for (const it of item) {
        const jumlah = porsi === 1 ? it.jumlah - it.diterima : Math.floor(it.jumlah * porsi);
        if (jumlah <= 0) continue;
        it.diterima += jumlah;
        const { barang } = ambil(it.barangId);
        diterima.push({ barang, jumlah, harga: it.harga });
        ambil(it.barangId).hargaBeliTerakhir = it.harga;
        hasil.itemPenerimaan.push({ id: `${idTerima}-${it.id}`, penerimaanId: idTerima, itemPesananBeliId: it.id, barangId: it.barangId, jumlah, harga: it.harga });
        gerakkan({
          saat: terimaSaat, jenis: "MASUK", barangId: it.barangId, gudangId, jumlah,
          nilaiMasuk: it.harga * BigInt(jumlah),
          sumber: { jenis: "PENERIMAAN", id: idTerima, nomor: noTerima }, oleh: GUDANG.id,
        });
      }
      hasil.penerimaan.push({ id: idTerima, nomor: noTerima, tanggal: terimaSaat, pesananBeliId: id, gudangId, dibuatOlehId: GUDANG.id });
      hasil.utang.push({
        id: `utang-${hasil.utang.length + 1}`, penerimaanId: idTerima, pemasokId, tanggal: terimaSaat,
        jatuhTempo: tambahHari(tanggalWib(terimaSaat), 30),
        total: hitungTotal(diterima, PENGATURAN_CONTOH.pajakBasisPoin).total, dibayar: 0n,
      });
      po.status = item.every((it) => it.diterima === it.jumlah) ? "SELESAI" : "DITERIMA_SEBAGIAN";
      log(terimaSaat, GUDANG, "Menerima barang", "Penerimaan", idTerima, noTerima, { pesanan: no });
    };
    const jadwalTerima = () => {
      const pertama = waktu(hariKerja(hariPO + jeda), 9, acak.bulat(0, 50));
      const awal = terima(sebagian ? 0.6 : 1);
      jadwalkan(pertama, () => awal(pertama));
      if (sebagian) {
        const kedua = waktu(hariKerja(hariPO + jeda + 4), 9, 55);
        const akhir = terima(1);
        jadwalkan(kedua, () => akhir(kedua));
      }
    };
    if (!perluSetuju) {
      jadwalTerima();
      return;
    }
    const setujuSaat = waktu(hariKerja(hariPO + 1), 8, 30);
    jadwalkan(setujuSaat, () => {
      Object.assign(po, { status: "DISETUJUI", disetujuiOlehId: PEMILIK.id, disetujuiPada: setujuSaat });
      log(setujuSaat, PEMILIK, "Menyetujui pesanan pembelian", "Pesanan pembelian", id, no, { total: formatRupiah(uang.total) });
      jadwalTerima();
    });
  }

  const bergerak = BARANG_CONTOH.filter((b) => !KODE_TIDAK_BERGERAK.includes(b.kode));

  function belanjaUlang(saat: Date) {
    const perPemasok = new Map<string, Baris[]>();
    for (const b of bergerak) {
      const t = ambil(b.id);
      const akanDatang = hasil.itemPesananBeli.reduce((n, it) => (it.barangId === b.id ? n + it.jumlah - (it.diterima ?? 0) : n), 0);
      if (t.isi.jumlah + akanDatang >= b.stokMinimum * 1.8) continue;
      const pemasok = PEMASOK_CONTOH[b.indeksKategori];
      if (!pemasok) throw new Error("Pemasok tidak ada");
      const harga = bagiBulat(BigInt(b.hargaBeli) * BigInt(acak.bulat(96, 106)), 10_000n) * 100n;
      const daftar = perPemasok.get(pemasok.id) ?? [];
      daftar.push({ barang: b, jumlah: b.stokMinimum * 2, harga });
      perPemasok.set(pemasok.id, daftar);
    }
    for (const [pemasokId, baris] of perPemasok) {
      buatPesananBeli(saat, pemasokId, acak.peluang(0.65) ? UTAMA.id : TIMUR.id, baris, true);
    }
  }

  // ---- Penjualan

  const tempoPelanggan = new Map(PELANGGAN_CONTOH.map((p) => [p.id, p.jatuhTempoHari]));

  function simpanPenawaran(saat: Date, pelangganId: string, status: "DRAF" | "TERKIRIM" | "JADI_PESANAN", baris: Baris[]): string {
    const id = `penawaran-${hasil.penawaran.length + 1}`;
    const no = nomor("PW", saat);
    const uang = hitungTotal(baris, PENGATURAN_CONTOH.pajakBasisPoin);
    hasil.penawaran.push({
      id, nomor: no, tanggal: saat, berlakuSampai: tambahHari(tanggalWib(saat), 14), pelangganId, status,
      ...uang, pajakBasisPoin: PENGATURAN_CONTOH.pajakBasisPoin, dibuatOlehId: PENJUALAN.id,
    });
    baris.forEach((b, i) => hasil.itemPenawaran.push({ id: `${id}-${i + 1}`, penawaranId: id, barangId: b.barang.id, jumlah: b.jumlah, harga: b.harga }));
    log(saat, PENJUALAN, "Membuat penawaran", "Penawaran", id, no, { total: formatRupiah(uang.total) });
    return id;
  }

  function simpanPesananJual(saat: Date, pelangganId: string, gudangId: IdGudang, baris: Baris[], tambahan: { status: "DISETUJUI" | "DITAHAN"; alasanDitahan?: string; penawaranId?: string }) {
    const id = `pesanan-jual-${hasil.pesananJual.length + 1}`;
    const no = nomor("PJ", saat);
    const uang = hitungTotal(baris, PENGATURAN_CONTOH.pajakBasisPoin);
    const so: Prisma.PesananJualCreateManyInput = {
      id, nomor: no, tanggal: saat, pelangganId, gudangId, ...tambahan,
      ...uang, pajakBasisPoin: PENGATURAN_CONTOH.pajakBasisPoin, dibuatOlehId: PENJUALAN.id,
    };
    hasil.pesananJual.push(so);
    const item = baris.map((b, i) => ({ id: `${id}-${i + 1}`, pesananJualId: id, barangId: b.barang.id, jumlah: b.jumlah, harga: b.harga, dikirim: 0 }));
    hasil.itemPesananJual.push(...item);
    log(saat, PENJUALAN, "Membuat pesanan penjualan", "Pesanan penjualan", id, no, { total: formatRupiah(uang.total) });
    return { so, item };
  }

  function kirim(saat: Date, { so, item }: ReturnType<typeof simpanPesananJual>, sebagian: boolean) {
    const gudangId = so.gudangId as IdGudang;
    const id = `surat-jalan-${hasil.suratJalan.length + 1}`;
    const no = nomor("SJ", saat);
    hasil.suratJalan.push({ id, nomor: no, tanggal: saat, pesananJualId: so.id as string, gudangId, dibuatOlehId: PENJUALAN.id });
    const terkirim: Baris[] = [];
    for (const it of item) {
      const jumlah = sebagian ? Math.ceil((it.jumlah - it.dikirim) / 2) : it.jumlah - it.dikirim;
      if (jumlah <= 0) continue;
      it.dikirim += jumlah;
      const t = ambil(it.barangId);
      t.dipesan[gudangId] -= jumlah;
      const nilai = gerakkan({
        saat, jenis: "KELUAR", barangId: it.barangId, gudangId, jumlah: -jumlah,
        sumber: { jenis: "SURAT_JALAN", id, nomor: no }, oleh: PENJUALAN.id,
      });
      hasil.itemSuratJalan.push({ id: `${id}-${it.id}`, suratJalanId: id, itemPesananJualId: it.id, barangId: it.barangId, jumlah, harga: it.harga, nilaiPokok: -nilai });
      terkirim.push({ barang: t.barang, jumlah, harga: it.harga });
    }
    so.status = item.every((it) => it.dikirim === it.jumlah) ? "SELESAI" : "DIKIRIM_SEBAGIAN";
    log(saat, PENJUALAN, "Mengesahkan surat jalan", "Surat jalan", id, no, { pesanan: so.nomor });

    const tagihSaat = new Date(Math.min(saat.getTime() + 20 * 60_000, sekarang.getTime()));
    jadwalkan(tagihSaat, () => {
      const idTagihan = `tagihan-${hasil.tagihan.length + 1}`;
      const noTagihan = nomor("TG", tagihSaat);
      const uang = hitungTotal(terkirim, PENGATURAN_CONTOH.pajakBasisPoin);
      hasil.tagihan.push({
        id: idTagihan, nomor: noTagihan, tanggal: tagihSaat, pelangganId: so.pelangganId, suratJalanId: id,
        jatuhTempo: tambahHari(tanggalWib(tagihSaat), tempoPelanggan.get(so.pelangganId) ?? PENGATURAN_CONTOH.jatuhTempoHari),
        ...uang, pajakBasisPoin: PENGATURAN_CONTOH.pajakBasisPoin, dibayar: 0n, dibuatOlehId: KEUANGAN.id,
      });
      log(tagihSaat, KEUANGAN, "Membuat tagihan", "Tagihan", idTagihan, noTagihan, { total: formatRupiah(uang.total) });
    });
  }

  function pesananBaru(hari: number, saat: Date) {
    const pelanggan = acak.pilih(PELANGGAN_CONTOH);
    const gudangId = acak.peluang(0.7) ? UTAMA.id : TIMUR.id;
    const baris: Baris[] = [];
    for (let i = acak.bulat(1, 4); i > 0; i--) {
      const barang = acak.pilih(bergerak);
      const jumlah = acak.bulat(1, Math.max(2, Math.ceil(barang.stokMinimum / 3)));
      const t = ambil(barang.id);
      // Sisakan stok supaya tidak ada barang yang benar-benar kosong pada akhir simulasi
      if (baris.some((b) => b.barang.id === barang.id) || tersedia(t, gudangId) < jumlah + 1) continue;
      baris.push({ barang, jumlah, harga: hargaJual(barang) });
    }
    if (baris.length === 0) return;
    for (const b of baris) ambil(b.barang.id).dipesan[gudangId] += b.jumlah;
    const penawaranId = acak.peluang(0.12) ? simpanPenawaran(new Date(saat.getTime() - 60_000), pelanggan.id, "JADI_PESANAN", baris) : undefined;
    const pesanan = simpanPesananJual(saat, pelanggan.id, gudangId, baris, { status: "DISETUJUI", penawaranId });
    const kirimHari = acak.peluang(0.75) ? hari : hariKerja(hari + 1);
    const kirimSaat = waktu(kirimHari, kirimHari === hari ? 15 : 8, acak.bulat(0, 40));
    const sebagian = acak.peluang(0.07);
    jadwalkan(kirimSaat, () => kirim(kirimSaat, pesanan, sebagian));
    if (sebagian) {
      const susulan = waktu(hariKerja(kirimHari + 3), 9, acak.bulat(0, 50));
      jadwalkan(susulan, () => {
        if (pesanan.so.status !== "SELESAI") kirim(susulan, pesanan, false);
      });
    }
  }

  // ---- Pindah gudang dan opname

  function pindahGudang(saat: Date) {
    const calon = bergerak.filter((b) => tersedia(ambil(b.id), UTAMA.id) >= b.stokMinimum && ambil(b.id).saldo[TIMUR.id] < b.stokMinimum);
    if (calon.length === 0) return;
    const barang = acak.pilih(calon);
    const jumlah = Math.ceil(barang.stokMinimum / 3);
    const no = nomor("PG", saat);
    const umum = { saat, barangId: barang.id, sumber: { jenis: "PINDAH_GUDANG", nomor: no }, oleh: GUDANG.id };
    const nilai = gerakkan({ ...umum, jenis: "PINDAH_KELUAR", gudangId: UTAMA.id, jumlah: -jumlah, catatan: `Ke ${TIMUR.nama}` });
    gerakkan({ ...umum, jenis: "PINDAH_MASUK", gudangId: TIMUR.id, jumlah, nilaiMasuk: -nilai, catatan: `Dari ${UTAMA.nama}` });
    log(saat, GUDANG, "Memindahkan stok", "Pergerakan stok", no, `${no} (${barang.nama})`, { jumlah });
  }

  function simpanOpname(saat: Date, selisih: number[], disetujui: boolean) {
    const id = `opname-${hasil.opname.length + 1}`;
    const no = nomor("SO", saat);
    const baris = BARANG_CONTOH.filter((b) => ambil(b.id).saldo[UTAMA.id] >= 6 && tersedia(ambil(b.id), UTAMA.id) >= 6).slice(
      disetujui ? 0 : 8,
      (disetujui ? 0 : 8) + selisih.length,
    );
    const setujuSaat = new Date(saat.getTime() + 45 * 60_000);
    hasil.opname.push({
      id, nomor: no, tanggal: saat, gudangId: UTAMA.id, status: disetujui ? "DISETUJUI" : "MENUNGGU_PERSETUJUAN",
      dibuatOlehId: GUDANG.id, ...(disetujui ? { disetujuiOlehId: PEMILIK.id, disetujuiPada: setujuSaat } : {}),
    });
    log(saat, GUDANG, "Mengajukan stok opname", "Stok opname", id, no, { barangBerselisih: selisih.filter((s) => s !== 0).length });
    baris.forEach((b, i) => {
      const jumlahSistem = ambil(b.id).saldo[UTAMA.id];
      const beda = selisih[i] ?? 0;
      hasil.itemOpname.push({ id: `${id}-${i + 1}`, opnameId: id, barangId: b.id, jumlahSistem, jumlahHitung: jumlahSistem + beda });
      if (disetujui && beda !== 0) {
        gerakkan({ saat: setujuSaat, jenis: "PENYESUAIAN", barangId: b.id, gudangId: UTAMA.id, jumlah: beda, sumber: { jenis: "OPNAME", id, nomor: no }, oleh: PEMILIK.id, catatan: "Selisih stok opname" });
      }
    });
    if (disetujui) log(setujuSaat, PEMILIK, "Menyetujui stok opname", "Stok opname", id, no);
    else
      hasil.notifikasi.push({ peran: "PEMILIK", judul: "Stok opname menunggu persetujuan", isi: `${no} dari ${GUDANG.nama} berisi selisih yang perlu diperiksa.`, dibuatPada: saat });
  }

  // ---- Jadwal harian

  for (let hari = HARI_TRANSAKSI; hari <= 0; hari++) {
    if (hari < 0 && hariMinggu(hari)) continue;
    for (let i = acak.bulat(2, 4); i > 0; i--) {
      const saat = waktu(hari, acak.bulat(9, 14), acak.bulat(2, 58));
      jadwalkan(saat, () => pesananBaru(hari, saat));
    }
    if (hari < 0) {
      const saat = waktu(hari, 16, 30);
      jadwalkan(saat, () => belanjaUlang(saat));
    }
    if (hari % 9 === 0 && hari < 0) {
      const saat = waktu(hari, 16);
      jadwalkan(saat, () => pindahGudang(saat));
    }
  }
  const opnameLama = waktu(hariKerja(-30), 7, 5);
  jadwalkan(opnameLama, () => simpanOpname(opnameLama, [0, -2, 0, 1, 0, 0], true));
  jalankanAntrean();

  // ---- Keadaan yang sengaja disiapkan untuk demo

  const urutKritis = bergerak
    .map((b) => ({ b, t: ambil(b.id) }))
    .filter(({ t }) => t.isi.jumlah >= 4)
    .sort((x, y) => x.t.isi.jumlah / x.b.stokMinimum - y.t.isi.jumlah / y.b.stokMinimum || (x.b.kode < y.b.kode ? -1 : 1));
  const kritis = new Map(urutKritis.slice(0, JARAK_DARI_MINIMUM.length).map(({ b }, i) => [b.id, JARAK_DARI_MINIMUM[i] ?? 0]));
  const stokMinimum = new Map(
    BARANG_CONTOH.map((b) => {
      const { jumlah } = ambil(b.id).isi;
      const jarak = kritis.get(b.id);
      if (jarak !== undefined) {
        const minimum = Math.max(b.stokMinimum, jumlah + Math.ceil(jumlah * jarak));
        return [b.id, minimum < 20 ? minimum : Math.ceil(minimum / 5) * 5];
      }
      return [b.id, jumlah < b.stokMinimum ? Math.floor(jumlah * 0.8) : b.stokMinimum];
    }),
  );

  const kurang = urutKritis[0];
  if (kurang) {
    const saat = waktu(0, 20);
    const ada = tersedia(kurang.t, UTAMA.id);
    const minta = ada + 5;
    simpanPesananJual(saat, "pelanggan-08", UTAMA.id, [{ barang: kurang.b, jumlah: minta, harga: hargaJual(kurang.b) }], {
      status: "DITAHAN",
      alasanDitahan: `${kurang.b.nama} di ${UTAMA.nama} kurang ${minta - ada} ${kurang.b.satuan} (diminta ${minta}, tersedia ${ada}).`,
    });
  }

  const cariBarang = (kode: string) => {
    const b = BARANG_CONTOH.find((x) => x.kode === kode);
    if (!b) throw new Error(`Barang ${kode} tidak ada`);
    return b;
  };
  const barisBeli = (kode: string, jumlah: number): Baris => ({ barang: cariBarang(kode), jumlah, harga: BigInt(cariBarang(kode).hargaBeli) });
  const barisJual = (kode: string, jumlah: number): Baris => ({ barang: cariBarang(kode), jumlah, harga: hargaJual(cariBarang(kode)) });
  const siapKirim: [string, Baris[]][] = [
    ["pelanggan-04", [barisJual("KSM-003", 6), barisJual("KSM-005", 4)]],
    ["pelanggan-18", [barisJual("PKT-008", 2), barisJual("LST-008", 25)]],
  ];
  siapKirim.forEach(([pelangganId, baris], i) => {
    const gudangId = GUDANG_CONTOH.find((g) => baris.every((b) => tersedia(ambil(b.barang.id), g.id) >= b.jumlah))?.id;
    if (!gudangId) return;
    for (const b of baris) ambil(b.barang.id).dipesan[gudangId] += b.jumlah;
    simpanPesananJual(waktu(0, 20, 5 + i), pelangganId, gudangId, baris, { status: "DISETUJUI" });
  });
  buatPesananBeli(waktu(0, 20, 20), "pemasok-02", UTAMA.id, [barisBeli("PKL-002", 12), barisBeli("PKL-005", 4)], false);
  buatPesananBeli(waktu(0, 20, 30), "pemasok-06", TIMUR.id, [barisBeli("LST-010", 6)], false);
  simpanPenawaran(waktu(0, 20, 40), "pelanggan-14", "TERKIRIM", [barisJual("PNM-006", 2), barisJual("PNM-003", 20)]);
  simpanPenawaran(waktu(0, 20, 50), "pelanggan-22", "DRAF", [barisJual("LST-001", 3), barisJual("LST-005", 12)]);
  simpanOpname(waktu(0, 21), [0, -3, 0, 2, 0, 0, -1, 0], false);

  for (const po of hasil.pesananBeli) {
    if (po.status !== "MENUNGGU_PERSETUJUAN") continue;
    hasil.notifikasi.push({ peran: "PEMILIK", judul: "Pesanan pembelian menunggu persetujuan", isi: `${po.nomor} senilai ${formatRupiah(BigInt(po.total))} melewati batas persetujuan.`, dibuatPada: po.tanggal as Date });
  }

  // ---- Pembayaran dan kas

  const menunggak = new Map<string, number>();
  RENTANG_TUNGGAKAN.forEach(([min, maks], i) => {
    const calon = hasil.tagihan.filter((t) => {
      const umur = selisihHari(t.jatuhTempo, hariIni);
      return umur >= min && umur <= maks && !menunggak.has(t.id);
    });
    menunggak.set(acak.pilih(calon).id, i);
  });

  type Bayar = { saat: Date; arah: "MASUK" | "KELUAR"; dokumen: { id: string; total: bigint; dibayar: bigint; status?: string }; label: string; jumlah: bigint };
  const bayar: Bayar[] = [];
  const waktuBayar = (dokumen: { tanggal: Date }, setelahHari: number) => {
    const hari = Math.min(selisihHari(hariIni, tanggalWib(dokumen.tanggal)) + setelahHari, 0);
    const saat = waktu(hari, acak.bulat(9, 15), acak.bulat(0, 59));
    return saat > dokumen.tanggal ? saat : new Date(Math.min(dokumen.tanggal.getTime() + 60_000, sekarang.getTime()));
  };
  for (const t of hasil.tagihan) {
    const umum = { arah: "MASUK" as const, dokumen: t, label: `Pembayaran ${t.nomor}` };
    const urutan = menunggak.get(t.id);
    if (urutan !== undefined) {
      if (urutan % 2 === 1) bayar.push({ ...umum, saat: waktuBayar(t, 5), jumlah: bagiBulat(t.total, 2n) });
      continue;
    }
    const tempo = selisihHari(tanggalWib(t.tanggal), t.jatuhTempo);
    if (t.jatuhTempo < hariIni) {
      if (acak.peluang(0.15)) {
        const muka = bagiBulat(t.total * 2n, 5n);
        bayar.push({ ...umum, saat: waktuBayar(t, 2), jumlah: muka }, { ...umum, saat: waktuBayar(t, tempo), jumlah: t.total - muka });
      } else bayar.push({ ...umum, saat: waktuBayar(t, acak.bulat(4, tempo)), jumlah: t.total });
    } else if (acak.peluang(0.4)) {
      bayar.push({ ...umum, saat: waktuBayar(t, acak.bulat(1, 10)), jumlah: acak.peluang(0.75) ? t.total : bagiBulat(t.total, 3n) });
    }
  }
  for (const u of hasil.utang) {
    const umum = { arah: "KELUAR" as const, dokumen: u, label: `Pembayaran utang ${hasil.penerimaan.find((p) => p.id === u.penerimaanId)?.nomor}` };
    if (u.jatuhTempo <= hariIni) bayar.push({ ...umum, saat: waktuBayar(u, acak.bulat(22, 29)), jumlah: u.total });
    else if (acak.peluang(0.2)) bayar.push({ ...umum, saat: waktuBayar(u, acak.bulat(1, 8)), jumlah: bagiBulat(u.total, 2n) });
  }

  type BarisKas = { saat: Date; arah: "MASUK" | "KELUAR"; jumlah: bigint; kategori: string; keterangan: string; bayar?: Bayar };
  const kas: BarisKas[] = bayar.map((b) => ({ saat: b.saat, arah: b.arah, jumlah: b.jumlah, kategori: b.arah === "MASUK" ? "Pembayaran pelanggan" : "Pembayaran pemasok", keterangan: b.label, bayar: b }));
  kas.push({ saat: waktu(HARI_AWAL, 8, 5), arah: "MASUK", jumlah: 150_000_000n, kategori: "Saldo awal", keterangan: "Saldo awal kas" });
  for (let hari = HARI_TRANSAKSI; hari < 0; hari++) {
    const tanggal = tambahHari(hariIni, hari).getUTCDate();
    const keluar = (jam: number, jumlah: bigint, kategori: string, keterangan: string) => kas.push({ saat: waktu(hari, jam), arah: "KELUAR", jumlah, kategori, keterangan });
    if (tanggal === 3) keluar(10, 7_500_000n, "Sewa", "Sewa Gudang Timur");
    if (tanggal === 10) keluar(11, 1_850_000n, "Listrik dan air", "Listrik dan air gudang");
    if (hari % 7 === 0) keluar(13, 450_000n, "Transportasi", "Bahan bakar kendaraan kirim");
  }
  kas.sort((a, b) => a.saat.getTime() - b.saat.getTime());
  kas.forEach((k, i) => {
    let pembayaranId: string | undefined;
    if (k.bayar) {
      const { dokumen, arah } = k.bayar;
      pembayaranId = `pembayaran-${hasil.pembayaran.length + 1}`;
      const no = nomor("BY", k.saat);
      hasil.pembayaran.push({
        id: pembayaranId, nomor: no, tanggal: k.saat, arah, jumlah: k.jumlah, metode: k.jumlah > 2_000_000n ? "TRANSFER" : "TUNAI", dibuatOlehId: KEUANGAN.id,
        ...(arah === "MASUK" ? { tagihanId: dokumen.id } : { utangId: dokumen.id }),
      });
      dokumen.dibayar += k.jumlah;
      dokumen.status = statusBayar(dokumen.total, dokumen.dibayar);
      log(k.saat, KEUANGAN, arah === "MASUK" ? "Mencatat pembayaran pelanggan" : "Mencatat pembayaran pemasok", "Pembayaran", pembayaranId, no, { jumlah: formatRupiah(k.jumlah), untuk: k.keterangan });
    }
    hasil.kas.push({ id: `kas-${i + 1}`, nomor: nomor("KS", k.saat), tanggal: k.saat, arah: k.arah, jumlah: k.jumlah, kategori: k.kategori, keterangan: k.keterangan, pembayaranId, dibuatOlehId: KEUANGAN.id });
  });

  hasil.log.sort((a, b) => a.waktu.getTime() - b.waktu.getTime());

  const dibuatPada = waktu(HARI_AWAL, 7);
  return {
    ...hasil,
    nomorDokumen: [...penghitung.values()],
    barang: BARANG_CONTOH.map((b) => ({
      id: b.id, kode: b.kode, nama: b.nama, kategori: b.kategori, satuan: b.satuan, dibuatPada,
      stokMinimum: stokMinimum.get(b.id) ?? b.stokMinimum,
      hargaJual: hargaJual(b),
      hargaBeliTerakhir: ambil(b.id).hargaBeliTerakhir,
      nilaiPersediaan: ambil(b.id).isi.nilai,
    })),
    saldo: [...tempat.values()].flatMap((t) =>
      GUDANG_CONTOH.map((g) => ({ barangId: t.barang.id, gudangId: g.id, jumlah: t.saldo[g.id], dipesan: t.dipesan[g.id] })),
    ),
    dibuatPada,
  };
}
