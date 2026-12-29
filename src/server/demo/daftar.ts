import type { Peran } from "@/generated/prisma/enums";

export const AKUN_CONTOH: { id: string; nama: string; namaPengguna: string; peran: Peran }[] = [
  { id: "pengguna-pemilik", nama: "Ratna Prawesti", namaPengguna: "pemilik", peran: "PEMILIK" },
  { id: "pengguna-gudang", nama: "Bagas Wirayuda", namaPengguna: "gudang", peran: "GUDANG" },
  { id: "pengguna-penjualan", nama: "Laras Anindya", namaPengguna: "penjualan", peran: "PENJUALAN" },
  { id: "pengguna-keuangan", nama: "Tirta Maheswara", namaPengguna: "keuangan", peran: "KEUANGAN" },
];

export const GUDANG_CONTOH = [
  { id: "gudang-utama", kode: "GU", nama: "Gudang Utama" },
  { id: "gudang-timur", kode: "GT", nama: "Gudang Timur" },
] as const;

type BarisBarang = [nama: string, satuan: string, hargaBeli: number, stokMinimum: number];

const KATEGORI: { awalan: string; nama: string; barang: BarisBarang[] }[] = [
  {
    awalan: "PKT",
    nama: "Perkakas tangan",
    barang: [
      ["Kunci pas 10 x 12 mm", "pcs", 18_500, 24],
      ["Kunci pas 14 x 17 mm", "pcs", 27_000, 24],
      ["Kunci ring 8 set", "set", 142_000, 8],
      ["Kunci L 9 ukuran", "set", 38_500, 15],
      ["Kunci inggris 10 inci", "pcs", 72_000, 10],
      ["Obeng plus PH2 150 mm", "pcs", 16_500, 30],
      ["Obeng minus 6 x 150 mm", "pcs", 15_500, 30],
      ["Tang kombinasi 8 inci", "pcs", 46_000, 18],
      ["Tang potong 6 inci", "pcs", 41_500, 18],
      ["Palu konde 500 gram", "pcs", 52_000, 12],
      ["Ragum meja 4 inci", "pcs", 345_000, 4],
      ["Gergaji besi 12 inci", "pcs", 58_000, 10],
    ],
  },
  {
    awalan: "PKL",
    nama: "Perkakas listrik",
    barang: [
      ["Bor tangan 10 mm 350 watt", "unit", 385_000, 5],
      ["Bor tembok 13 mm 650 watt", "unit", 565_000, 4],
      ["Gerinda tangan 4 inci", "unit", 412_000, 5],
      ["Mesin serut kayu 82 mm", "unit", 728_000, 3],
      ["Gergaji potong 14 inci", "unit", 1_480_000, 2],
      ["Mesin amplas 180 watt", "unit", 356_000, 4],
      ["Solder listrik 60 watt", "pcs", 64_000, 12],
      ["Blower tangan 600 watt", "unit", 318_000, 4],
    ],
  },
  {
    awalan: "BRG",
    nama: "Bearing dan seal",
    barang: [
      ["Bearing 6201 dua sisi karet", "pcs", 17_500, 40],
      ["Bearing 6203 dua sisi karet", "pcs", 21_000, 40],
      ["Bearing 6205 dua sisi besi", "pcs", 32_500, 30],
      ["Bearing 6308 terbuka", "pcs", 96_000, 12],
      ["Bearing tirus 30205", "pcs", 68_000, 12],
      ["Rumah bearing UCP 205", "pcs", 84_000, 10],
      ["Seal oli 25 x 40 x 7 mm", "pcs", 12_500, 40],
      ["Seal oli 35 x 52 x 8 mm", "pcs", 16_000, 36],
      ["O-ring set 225 buah", "set", 78_000, 8],
      ["Bearing 6310 terbuka", "pcs", 188_000, 6],
    ],
  },
  {
    awalan: "TRS",
    nama: "Transmisi",
    barang: [
      ["V-belt A-42", "pcs", 28_500, 25],
      ["V-belt B-60", "pcs", 47_000, 20],
      ["V-belt B-85", "pcs", 66_000, 16],
      ["Pulley besi 2 alur 6 inci", "pcs", 124_000, 6],
      ["Rantai RS40 per 3 meter", "roll", 215_000, 6],
      ["Sproket RS40 18 gigi", "pcs", 58_000, 10],
      ["Kopling karet tipe L 095", "pcs", 82_000, 8],
      ["Gir kotak rasio 1:20", "unit", 1_265_000, 2],
    ],
  },
  {
    awalan: "PNM",
    nama: "Pneumatik dan hidrolik",
    barang: [
      ["Selang angin 8 x 12 mm", "meter", 13_500, 100],
      ["Selang PU 6 mm", "meter", 5_500, 150],
      ["Fitting lurus 8 mm ulir 1/4", "pcs", 9_500, 60],
      ["Fitting siku 8 mm ulir 1/4", "pcs", 11_500, 60],
      ["Katup solenoid 5/2 24 volt", "pcs", 198_000, 6],
      ["Silinder angin 40 x 100 mm", "pcs", 286_000, 4],
      ["Filter regulator 1/4 inci", "pcs", 164_000, 6],
      ["Manometer 10 bar", "pcs", 57_000, 12],
      ["Selang hidrolik 1/2 inci", "meter", 88_000, 25],
      ["Pompa gemuk manual 400 cc", "pcs", 126_000, 6],
    ],
  },
  {
    awalan: "LST",
    nama: "Komponen listrik",
    barang: [
      ["Kontaktor 3 fasa 18 ampere", "pcs", 176_000, 8],
      ["Pemutus sirkuit 1 fasa 10 ampere", "pcs", 48_500, 20],
      ["Pemutus sirkuit 3 fasa 32 ampere", "pcs", 212_000, 6],
      ["Relai 24 volt 8 kaki", "pcs", 34_500, 24],
      ["Tombol tekan 22 mm hijau", "pcs", 21_500, 25],
      ["Tombol darurat 22 mm", "pcs", 44_000, 12],
      ["Lampu tanda 22 mm merah", "pcs", 16_500, 25],
      ["Kabel serabut 1 x 1,5 mm", "meter", 4_800, 200],
      ["Skun kabel 2,5 mm isi 100", "pak", 29_500, 15],
      ["Motor listrik 1 HP 3 fasa", "unit", 1_845_000, 2],
    ],
  },
  {
    awalan: "KSM",
    nama: "Bahan habis pakai",
    barang: [
      ["Batu gerinda potong 4 inci", "pcs", 6_200, 150],
      ["Batu gerinda poles 4 inci", "pcs", 8_700, 80],
      ["Kawat las 2,6 mm", "kg", 31_500, 60],
      ["Kawat las 3,2 mm", "kg", 30_500, 60],
      ["Amplas kain grit 100", "meter", 14_500, 40],
      ["Mata bor besi 6 mm", "pcs", 13_500, 40],
      ["Mata bor besi 10 mm", "pcs", 26_500, 30],
      ["Gemuk serbaguna 500 gram", "kaleng", 42_500, 24],
      ["Pelumas semprot 300 ml", "kaleng", 36_500, 30],
      ["Lem sil silikon 85 gram", "tube", 19_500, 36],
      ["Isolasi listrik 20 meter", "roll", 7_800, 60],
      ["Majun kain per kg", "kg", 9_500, 40],
    ],
  },
  {
    awalan: "PGM",
    nama: "Pengaman dan ukur",
    barang: [
      ["Sarung tangan kulit", "pasang", 24_500, 30],
      ["Kacamata pelindung bening", "pcs", 18_000, 30],
      ["Helm proyek kuning", "pcs", 43_000, 15],
      ["Kedok las otomatis", "pcs", 268_000, 4],
      ["Jangka sorong 150 mm", "pcs", 92_000, 6],
      ["Mikrometer 0 sampai 25 mm", "pcs", 176_000, 3],
      ["Meteran baja 5 meter", "pcs", 27_500, 20],
      ["Waterpas aluminium 60 cm", "pcs", 74_000, 6],
      ["Multimeter digital", "pcs", 138_000, 6],
      ["Tachometer tanpa sentuh", "unit", 296_000, 2],
    ],
  },
];

export const BARANG_CONTOH = KATEGORI.flatMap((k, indeksKategori) =>
  k.barang.map(([nama, satuan, hargaBeli, stokMinimum], i) => ({
    id: `barang-${k.awalan.toLowerCase()}-${String(i + 1).padStart(2, "0")}`,
    kode: `${k.awalan}-${String(i + 1).padStart(3, "0")}`,
    nama,
    kategori: k.nama,
    indeksKategori,
    satuan,
    hargaBeli,
    stokMinimum,
  })),
);

/** Sengaja tidak pernah dijual atau dibeli lagi, untuk laporan barang yang tidak bergerak. */
export const KODE_TIDAK_BERGERAK = ["PKL-004", "BRG-010", "TRS-008", "PNM-010", "PGM-006", "PGM-010"];

type Mitra = [nama: string, kota: string, kontak: string];

const PEMASOK: Mitra[] = [
  ["PT Arunika Perkakas Raya", "Semarang", "Pak Danar"],
  ["CV Wiratama Mesin Contoh", "Solo", "Bu Kinasih"],
  ["PT Laguna Bearing Persada", "Surabaya", "Pak Rendra"],
  ["UD Samirana Transmisi", "Kudus", "Bu Wening"],
  ["PT Bayu Aksa Pneumatika", "Bekasi", "Pak Galih"],
  ["CV Pijar Astama Elektrik", "Tangerang", "Bu Sekar"],
  ["PT Geni Abrasif Utama", "Sidoarjo", "Pak Yudha"],
  ["CV Tameng Karya Aman", "Bandung", "Bu Puspa"],
  ["UD Lintang Kencana Teknika", "Yogyakarta", "Pak Bimo"],
  ["PT Cakra Nirmala Hidrolik", "Cikarang", "Bu Ayuni"],
  ["CV Ronggo Jaya Baut", "Klaten", "Pak Seno"],
  ["PT Mandala Ukur Presisi", "Jakarta", "Bu Nareswari"],
];

const PELANGGAN: Mitra[] = [
  ["Bengkel Roda Kinclong", "Semarang", "Pak Joyo"],
  ["CV Bubut Presisi Mapan", "Semarang", "Bu Tyas"],
  ["Pabrik Kerupuk Renyah Sari", "Kendal", "Pak Wibi"],
  ["UD Mebel Jati Kalpika", "Jepara", "Pak Hanif"],
  ["Bengkel Las Tirtanadi", "Demak", "Pak Slamet"],
  ["PT Garmen Benang Pelita", "Ungaran", "Bu Diah"],
  ["Toko Teknik Sanggabuana", "Salatiga", "Pak Asa"],
  ["Bengkel Diesel Purnawira", "Pati", "Pak Gatot"],
  ["CV Pangan Olah Sentosajaya", "Boyolali", "Bu Fitri"],
  ["UD Batako Watulumbung", "Magelang", "Pak Dimas"],
  ["Percetakan Tinta Kelana", "Semarang", "Bu Laksmi"],
  ["Bengkel Motor Gaspolindo", "Kudus", "Pak Riko"],
  ["PT Plastik Lentur Cemerlang", "Demak", "Bu Mira"],
  ["CV Pompa Air Banyubening", "Solo", "Pak Topan"],
  ["UD Penggilingan Padi Sriwangi", "Sragen", "Pak Karyo"],
  ["Bengkel Bodi Mulusindah", "Semarang", "Pak Eka"],
  ["Toko Listrik Padhang Jingglang", "Kendal", "Bu Endah"],
  ["CV Konstruksi Tiang Kokoh", "Semarang", "Pak Bagus"],
  ["Pabrik Tahu Lembutsari", "Salatiga", "Bu Ratmi"],
  ["UD Es Balok Tirtabeku", "Pekalongan", "Pak Jaka"],
  ["Bengkel Truk Lintas Gunung", "Batang", "Pak Bram"],
  ["PT Kemasan Karton Rapi", "Ungaran", "Bu Winda"],
  ["CV Alat Tani Lohjinawi", "Purwodadi", "Pak Sardi"],
  ["Bengkel Kapal Segara Biru", "Tegal", "Pak Wahyu"],
  ["UD Roti Hangat Pagiku", "Semarang", "Bu Nita"],
  ["CV Pendingin Hawa Sejuk", "Solo", "Pak Fajar"],
  ["Pabrik Paving Lurungjaya", "Boyolali", "Pak Edi"],
  ["Toko Baut Kencang Abadi", "Klaten", "Bu Yanti"],
  ["CV Sablon Warnawarni", "Yogyakarta", "Pak Aldi"],
  ["Bengkel Sepeda Kayuh Santai", "Magelang", "Pak Guntur"],
];

function susunMitra(daftar: Mitra[], awalanId: string, awalanKode: string, nomorAwal: number) {
  return daftar.map(([nama, kota, kontak], i) => ({
    id: `${awalanId}-${String(i + 1).padStart(2, "0")}`,
    kode: `${awalanKode}-${String(i + 1).padStart(3, "0")}`,
    nama,
    kota,
    kontak,
    telepon: `0800-0000-${String(nomorAwal + i).padStart(4, "0")}`,
    alamat: `Jalan Contoh No. ${i * 3 + 1}, ${kota}`,
  }));
}

export const PEMASOK_CONTOH = susunMitra(PEMASOK, "pemasok", "PMS", 101);
export const PELANGGAN_CONTOH = susunMitra(PELANGGAN, "pelanggan", "PLG", 201).map((p, i) => ({
  ...p,
  jatuhTempoHari: i % 3 === 0 ? 14 : 30,
}));

export const PENGATURAN_CONTOH = {
  namaUsaha: "Sumber Jaya Teknik",
  alamatUsaha: "Jalan Contoh Raya No. 88, Semarang",
  teleponUsaha: "0800-0000-0001",
  pajakAktif: true,
  pajakBasisPoin: 1100,
  batasPersetujuanBeli: 10_000_000n,
  jatuhTempoHari: 30,
};
