-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('PEMILIK', 'GUDANG', 'PENJUALAN', 'KEUANGAN');

-- CreateEnum
CREATE TYPE "JenisPergerakan" AS ENUM ('MASUK', 'KELUAR', 'PINDAH_MASUK', 'PINDAH_KELUAR', 'PENYESUAIAN');

-- CreateEnum
CREATE TYPE "StatusPesananBeli" AS ENUM ('DRAF', 'MENUNGGU_PERSETUJUAN', 'DISETUJUI', 'DITERIMA_SEBAGIAN', 'SELESAI', 'DITOLAK', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusPenawaran" AS ENUM ('DRAF', 'TERKIRIM', 'JADI_PESANAN', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusPesananJual" AS ENUM ('DRAF', 'DITAHAN', 'DISETUJUI', 'DIKIRIM_SEBAGIAN', 'SELESAI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusDokumen" AS ENUM ('DISAHKAN', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusBayar" AS ENUM ('BELUM_DIBAYAR', 'DIBAYAR_SEBAGIAN', 'LUNAS', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusOpname" AS ENUM ('DRAF', 'MENUNGGU_PERSETUJUAN', 'DISETUJUI', 'DITOLAK');

-- CreateEnum
CREATE TYPE "ArahKas" AS ENUM ('MASUK', 'KELUAR');

-- CreateEnum
CREATE TYPE "MetodeBayar" AS ENUM ('TUNAI', 'TRANSFER');

-- CreateTable
CREATE TABLE "pengguna" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "namaPengguna" TEXT NOT NULL,
    "sandiHash" TEXT NOT NULL,
    "peran" "Peran" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi" (
    "tokenHash" TEXT NOT NULL,
    "penggunaId" TEXT NOT NULL,
    "berlakuSampai" TIMESTAMPTZ(3) NOT NULL,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesi_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "percobaan_login" (
    "namaPengguna" TEXT NOT NULL,
    "jumlahGagal" INTEGER NOT NULL DEFAULT 0,
    "terakhirPada" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "percobaan_login_pkey" PRIMARY KEY ("namaPengguna")
);

-- CreateTable
CREATE TABLE "pengaturan" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "namaUsaha" TEXT NOT NULL,
    "alamatUsaha" TEXT NOT NULL,
    "teleponUsaha" TEXT NOT NULL,
    "pajakAktif" BOOLEAN NOT NULL,
    "pajakBasisPoin" INTEGER NOT NULL,
    "batasPersetujuanBeli" BIGINT NOT NULL,
    "jatuhTempoHari" INTEGER NOT NULL,
    "putaran" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "pengaturan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nomor_dokumen" (
    "jenis" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "terakhir" INTEGER NOT NULL,

    CONSTRAINT "nomor_dokumen_pkey" PRIMARY KEY ("jenis","periode")
);

-- CreateTable
CREATE TABLE "gudang" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "gudang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barang" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kategori" TEXT NOT NULL,
    "satuan" TEXT NOT NULL,
    "stokMinimum" INTEGER NOT NULL,
    "hargaJual" BIGINT NOT NULL,
    "hargaBeliTerakhir" BIGINT NOT NULL,
    "nilaiPersediaan" BIGINT NOT NULL DEFAULT 0,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "barang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saldo_stok" (
    "barangId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL DEFAULT 0,
    "dipesan" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "saldo_stok_pkey" PRIMARY KEY ("barangId","gudangId")
);

-- CreateTable
CREATE TABLE "pergerakan_stok" (
    "id" TEXT NOT NULL,
    "urutan" BIGSERIAL NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "jenis" "JenisPergerakan" NOT NULL,
    "barangId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "sisaGudang" INTEGER NOT NULL,
    "sisaTotal" INTEGER NOT NULL,
    "nilai" BIGINT NOT NULL,
    "sumberJenis" TEXT NOT NULL,
    "sumberId" TEXT,
    "sumberNomor" TEXT NOT NULL,
    "pembalik" BOOLEAN NOT NULL DEFAULT false,
    "catatan" TEXT,
    "dicatatOlehId" TEXT NOT NULL,

    CONSTRAINT "pergerakan_stok_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pemasok" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kota" TEXT NOT NULL,
    "kontak" TEXT NOT NULL,
    "telepon" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "pemasok_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pelanggan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kota" TEXT NOT NULL,
    "kontak" TEXT NOT NULL,
    "telepon" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "jatuhTempoHari" INTEGER NOT NULL,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "pelanggan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pesanan_beli" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "pemasokId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "status" "StatusPesananBeli" NOT NULL,
    "subtotal" BIGINT NOT NULL,
    "pajakBasisPoin" INTEGER NOT NULL,
    "pajak" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "catatan" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "disetujuiOlehId" TEXT,
    "disetujuiPada" TIMESTAMPTZ(3),
    "alasanTutup" TEXT,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "pesanan_beli_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_pesanan_beli" (
    "id" TEXT NOT NULL,
    "pesananBeliId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "diterima" INTEGER NOT NULL DEFAULT 0,
    "harga" BIGINT NOT NULL,

    CONSTRAINT "item_pesanan_beli_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penerimaan" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "pesananBeliId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "status" "StatusDokumen" NOT NULL DEFAULT 'DISAHKAN',
    "catatan" TEXT,
    "alasanBatal" TEXT,
    "dibuatOlehId" TEXT NOT NULL,

    CONSTRAINT "penerimaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_penerimaan" (
    "id" TEXT NOT NULL,
    "penerimaanId" TEXT NOT NULL,
    "itemPesananBeliId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga" BIGINT NOT NULL,

    CONSTRAINT "item_penerimaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "utang" (
    "id" TEXT NOT NULL,
    "penerimaanId" TEXT NOT NULL,
    "pemasokId" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "jatuhTempo" DATE NOT NULL,
    "total" BIGINT NOT NULL,
    "dibayar" BIGINT NOT NULL DEFAULT 0,
    "status" "StatusBayar" NOT NULL DEFAULT 'BELUM_DIBAYAR',

    CONSTRAINT "utang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penawaran" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "berlakuSampai" DATE NOT NULL,
    "pelangganId" TEXT NOT NULL,
    "status" "StatusPenawaran" NOT NULL,
    "subtotal" BIGINT NOT NULL,
    "pajakBasisPoin" INTEGER NOT NULL,
    "pajak" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "catatan" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "penawaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_penawaran" (
    "id" TEXT NOT NULL,
    "penawaranId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga" BIGINT NOT NULL,

    CONSTRAINT "item_penawaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pesanan_jual" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "pelangganId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "penawaranId" TEXT,
    "status" "StatusPesananJual" NOT NULL,
    "alasanDitahan" TEXT,
    "subtotal" BIGINT NOT NULL,
    "pajakBasisPoin" INTEGER NOT NULL,
    "pajak" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "catatan" TEXT,
    "alasanBatal" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "dihapusPada" TIMESTAMPTZ(3),
    "dihapusOlehId" TEXT,

    CONSTRAINT "pesanan_jual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_pesanan_jual" (
    "id" TEXT NOT NULL,
    "pesananJualId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "dikirim" INTEGER NOT NULL DEFAULT 0,
    "harga" BIGINT NOT NULL,

    CONSTRAINT "item_pesanan_jual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surat_jalan" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "pesananJualId" TEXT NOT NULL,
    "gudangId" TEXT NOT NULL,
    "status" "StatusDokumen" NOT NULL DEFAULT 'DISAHKAN',
    "catatan" TEXT,
    "alasanBatal" TEXT,
    "dibuatOlehId" TEXT NOT NULL,

    CONSTRAINT "surat_jalan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_surat_jalan" (
    "id" TEXT NOT NULL,
    "suratJalanId" TEXT NOT NULL,
    "itemPesananJualId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga" BIGINT NOT NULL,
    "nilaiPokok" BIGINT NOT NULL,

    CONSTRAINT "item_surat_jalan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tagihan" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "jatuhTempo" DATE NOT NULL,
    "pelangganId" TEXT NOT NULL,
    "suratJalanId" TEXT NOT NULL,
    "subtotal" BIGINT NOT NULL,
    "pajakBasisPoin" INTEGER NOT NULL,
    "pajak" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "dibayar" BIGINT NOT NULL DEFAULT 0,
    "status" "StatusBayar" NOT NULL DEFAULT 'BELUM_DIBAYAR',
    "alasanBatal" TEXT,
    "dibuatOlehId" TEXT NOT NULL,

    CONSTRAINT "tagihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pembayaran" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "arah" "ArahKas" NOT NULL,
    "tagihanId" TEXT,
    "utangId" TEXT,
    "jumlah" BIGINT NOT NULL,
    "metode" "MetodeBayar" NOT NULL,
    "status" "StatusDokumen" NOT NULL DEFAULT 'DISAHKAN',
    "catatan" TEXT,
    "alasanBatal" TEXT,
    "dibuatOlehId" TEXT NOT NULL,

    CONSTRAINT "pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kas" (
    "id" TEXT NOT NULL,
    "urutan" BIGSERIAL NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "arah" "ArahKas" NOT NULL,
    "jumlah" BIGINT NOT NULL,
    "kategori" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "pembalik" BOOLEAN NOT NULL DEFAULT false,
    "pembayaranId" TEXT,
    "dibuatOlehId" TEXT NOT NULL,

    CONSTRAINT "kas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stok_opname" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tanggal" TIMESTAMPTZ(3) NOT NULL,
    "gudangId" TEXT NOT NULL,
    "status" "StatusOpname" NOT NULL,
    "catatan" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "disetujuiOlehId" TEXT,
    "disetujuiPada" TIMESTAMPTZ(3),
    "alasanDitolak" TEXT,

    CONSTRAINT "stok_opname_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_opname" (
    "id" TEXT NOT NULL,
    "opnameId" TEXT NOT NULL,
    "barangId" TEXT NOT NULL,
    "jumlahSistem" INTEGER NOT NULL,
    "jumlahHitung" INTEGER,

    CONSTRAINT "item_opname_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_aktivitas" (
    "id" TEXT NOT NULL,
    "urutan" BIGSERIAL NOT NULL,
    "waktu" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "putaran" INTEGER NOT NULL,
    "penggunaId" TEXT,
    "namaPengguna" TEXT NOT NULL,
    "peran" "Peran",
    "aksi" TEXT NOT NULL,
    "jenisData" TEXT NOT NULL,
    "dataId" TEXT,
    "dataLabel" TEXT NOT NULL,
    "rincian" JSONB,

    CONSTRAINT "log_aktivitas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" TEXT NOT NULL,
    "peran" "Peran" NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "tautan" TEXT,
    "dibuatPada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibacaPada" TIMESTAMPTZ(3),

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_namaPengguna_key" ON "pengguna"("namaPengguna");

-- CreateIndex
CREATE INDEX "sesi_penggunaId_idx" ON "sesi"("penggunaId");

-- CreateIndex
CREATE UNIQUE INDEX "gudang_kode_key" ON "gudang"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "barang_kode_key" ON "barang"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "pergerakan_stok_urutan_key" ON "pergerakan_stok"("urutan");

-- CreateIndex
CREATE INDEX "pergerakan_stok_barangId_urutan_idx" ON "pergerakan_stok"("barangId", "urutan");

-- CreateIndex
CREATE INDEX "pergerakan_stok_sumberId_idx" ON "pergerakan_stok"("sumberId");

-- CreateIndex
CREATE INDEX "pergerakan_stok_tanggal_idx" ON "pergerakan_stok"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "pemasok_kode_key" ON "pemasok"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "pelanggan_kode_key" ON "pelanggan"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "pesanan_beli_nomor_key" ON "pesanan_beli"("nomor");

-- CreateIndex
CREATE INDEX "pesanan_beli_status_idx" ON "pesanan_beli"("status");

-- CreateIndex
CREATE UNIQUE INDEX "item_pesanan_beli_pesananBeliId_barangId_key" ON "item_pesanan_beli"("pesananBeliId", "barangId");

-- CreateIndex
CREATE UNIQUE INDEX "penerimaan_nomor_key" ON "penerimaan"("nomor");

-- CreateIndex
CREATE INDEX "penerimaan_pesananBeliId_idx" ON "penerimaan"("pesananBeliId");

-- CreateIndex
CREATE INDEX "item_penerimaan_penerimaanId_idx" ON "item_penerimaan"("penerimaanId");

-- CreateIndex
CREATE UNIQUE INDEX "utang_penerimaanId_key" ON "utang"("penerimaanId");

-- CreateIndex
CREATE INDEX "utang_status_jatuhTempo_idx" ON "utang"("status", "jatuhTempo");

-- CreateIndex
CREATE UNIQUE INDEX "penawaran_nomor_key" ON "penawaran"("nomor");

-- CreateIndex
CREATE UNIQUE INDEX "item_penawaran_penawaranId_barangId_key" ON "item_penawaran"("penawaranId", "barangId");

-- CreateIndex
CREATE UNIQUE INDEX "pesanan_jual_nomor_key" ON "pesanan_jual"("nomor");

-- CreateIndex
CREATE UNIQUE INDEX "pesanan_jual_penawaranId_key" ON "pesanan_jual"("penawaranId");

-- CreateIndex
CREATE INDEX "pesanan_jual_status_idx" ON "pesanan_jual"("status");

-- CreateIndex
CREATE UNIQUE INDEX "item_pesanan_jual_pesananJualId_barangId_key" ON "item_pesanan_jual"("pesananJualId", "barangId");

-- CreateIndex
CREATE UNIQUE INDEX "surat_jalan_nomor_key" ON "surat_jalan"("nomor");

-- CreateIndex
CREATE INDEX "surat_jalan_pesananJualId_idx" ON "surat_jalan"("pesananJualId");

-- CreateIndex
CREATE INDEX "surat_jalan_tanggal_idx" ON "surat_jalan"("tanggal");

-- CreateIndex
CREATE INDEX "item_surat_jalan_suratJalanId_idx" ON "item_surat_jalan"("suratJalanId");

-- CreateIndex
CREATE UNIQUE INDEX "tagihan_nomor_key" ON "tagihan"("nomor");

-- CreateIndex
CREATE INDEX "tagihan_status_jatuhTempo_idx" ON "tagihan"("status", "jatuhTempo");

-- CreateIndex
CREATE INDEX "tagihan_suratJalanId_idx" ON "tagihan"("suratJalanId");

-- CreateIndex
CREATE UNIQUE INDEX "pembayaran_nomor_key" ON "pembayaran"("nomor");

-- CreateIndex
CREATE INDEX "pembayaran_tagihanId_idx" ON "pembayaran"("tagihanId");

-- CreateIndex
CREATE INDEX "pembayaran_utangId_idx" ON "pembayaran"("utangId");

-- CreateIndex
CREATE UNIQUE INDEX "kas_urutan_key" ON "kas"("urutan");

-- CreateIndex
CREATE UNIQUE INDEX "kas_nomor_key" ON "kas"("nomor");

-- CreateIndex
CREATE INDEX "kas_tanggal_idx" ON "kas"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "stok_opname_nomor_key" ON "stok_opname"("nomor");

-- CreateIndex
CREATE INDEX "stok_opname_status_idx" ON "stok_opname"("status");

-- CreateIndex
CREATE UNIQUE INDEX "item_opname_opnameId_barangId_key" ON "item_opname"("opnameId", "barangId");

-- CreateIndex
CREATE UNIQUE INDEX "log_aktivitas_urutan_key" ON "log_aktivitas"("urutan");

-- CreateIndex
CREATE INDEX "log_aktivitas_putaran_urutan_idx" ON "log_aktivitas"("putaran", "urutan");

-- CreateIndex
CREATE INDEX "log_aktivitas_jenisData_dataId_idx" ON "log_aktivitas"("jenisData", "dataId");

-- CreateIndex
CREATE INDEX "notifikasi_peran_dibacaPada_idx" ON "notifikasi"("peran", "dibacaPada");

-- AddForeignKey
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_penggunaId_fkey" FOREIGN KEY ("penggunaId") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo_stok" ADD CONSTRAINT "saldo_stok_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo_stok" ADD CONSTRAINT "saldo_stok_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pergerakan_stok" ADD CONSTRAINT "pergerakan_stok_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pergerakan_stok" ADD CONSTRAINT "pergerakan_stok_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pergerakan_stok" ADD CONSTRAINT "pergerakan_stok_dicatatOlehId_fkey" FOREIGN KEY ("dicatatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_beli" ADD CONSTRAINT "pesanan_beli_pemasokId_fkey" FOREIGN KEY ("pemasokId") REFERENCES "pemasok"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_beli" ADD CONSTRAINT "pesanan_beli_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_beli" ADD CONSTRAINT "pesanan_beli_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_beli" ADD CONSTRAINT "pesanan_beli_disetujuiOlehId_fkey" FOREIGN KEY ("disetujuiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_pesanan_beli" ADD CONSTRAINT "item_pesanan_beli_pesananBeliId_fkey" FOREIGN KEY ("pesananBeliId") REFERENCES "pesanan_beli"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_pesanan_beli" ADD CONSTRAINT "item_pesanan_beli_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penerimaan" ADD CONSTRAINT "penerimaan_pesananBeliId_fkey" FOREIGN KEY ("pesananBeliId") REFERENCES "pesanan_beli"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penerimaan" ADD CONSTRAINT "penerimaan_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penerimaan" ADD CONSTRAINT "penerimaan_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_penerimaan" ADD CONSTRAINT "item_penerimaan_penerimaanId_fkey" FOREIGN KEY ("penerimaanId") REFERENCES "penerimaan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_penerimaan" ADD CONSTRAINT "item_penerimaan_itemPesananBeliId_fkey" FOREIGN KEY ("itemPesananBeliId") REFERENCES "item_pesanan_beli"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_penerimaan" ADD CONSTRAINT "item_penerimaan_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "utang" ADD CONSTRAINT "utang_penerimaanId_fkey" FOREIGN KEY ("penerimaanId") REFERENCES "penerimaan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "utang" ADD CONSTRAINT "utang_pemasokId_fkey" FOREIGN KEY ("pemasokId") REFERENCES "pemasok"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penawaran" ADD CONSTRAINT "penawaran_pelangganId_fkey" FOREIGN KEY ("pelangganId") REFERENCES "pelanggan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penawaran" ADD CONSTRAINT "penawaran_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_penawaran" ADD CONSTRAINT "item_penawaran_penawaranId_fkey" FOREIGN KEY ("penawaranId") REFERENCES "penawaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_penawaran" ADD CONSTRAINT "item_penawaran_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_jual" ADD CONSTRAINT "pesanan_jual_pelangganId_fkey" FOREIGN KEY ("pelangganId") REFERENCES "pelanggan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_jual" ADD CONSTRAINT "pesanan_jual_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_jual" ADD CONSTRAINT "pesanan_jual_penawaranId_fkey" FOREIGN KEY ("penawaranId") REFERENCES "penawaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesanan_jual" ADD CONSTRAINT "pesanan_jual_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_pesanan_jual" ADD CONSTRAINT "item_pesanan_jual_pesananJualId_fkey" FOREIGN KEY ("pesananJualId") REFERENCES "pesanan_jual"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_pesanan_jual" ADD CONSTRAINT "item_pesanan_jual_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat_jalan" ADD CONSTRAINT "surat_jalan_pesananJualId_fkey" FOREIGN KEY ("pesananJualId") REFERENCES "pesanan_jual"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat_jalan" ADD CONSTRAINT "surat_jalan_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surat_jalan" ADD CONSTRAINT "surat_jalan_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_surat_jalan" ADD CONSTRAINT "item_surat_jalan_suratJalanId_fkey" FOREIGN KEY ("suratJalanId") REFERENCES "surat_jalan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_surat_jalan" ADD CONSTRAINT "item_surat_jalan_itemPesananJualId_fkey" FOREIGN KEY ("itemPesananJualId") REFERENCES "item_pesanan_jual"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_surat_jalan" ADD CONSTRAINT "item_surat_jalan_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tagihan" ADD CONSTRAINT "tagihan_pelangganId_fkey" FOREIGN KEY ("pelangganId") REFERENCES "pelanggan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tagihan" ADD CONSTRAINT "tagihan_suratJalanId_fkey" FOREIGN KEY ("suratJalanId") REFERENCES "surat_jalan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tagihan" ADD CONSTRAINT "tagihan_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "tagihan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_utangId_fkey" FOREIGN KEY ("utangId") REFERENCES "utang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kas" ADD CONSTRAINT "kas_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kas" ADD CONSTRAINT "kas_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stok_opname" ADD CONSTRAINT "stok_opname_gudangId_fkey" FOREIGN KEY ("gudangId") REFERENCES "gudang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stok_opname" ADD CONSTRAINT "stok_opname_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stok_opname" ADD CONSTRAINT "stok_opname_disetujuiOlehId_fkey" FOREIGN KEY ("disetujuiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_opname" ADD CONSTRAINT "item_opname_opnameId_fkey" FOREIGN KEY ("opnameId") REFERENCES "stok_opname"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_opname" ADD CONSTRAINT "item_opname_barangId_fkey" FOREIGN KEY ("barangId") REFERENCES "barang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Pengaman tingkat database: berlaku juga bila ada kesalahan di kode aplikasi.
ALTER TABLE "saldo_stok"
  ADD CONSTRAINT "saldo_stok_jumlah_tidak_minus" CHECK ("jumlah" >= 0),
  ADD CONSTRAINT "saldo_stok_dipesan_tidak_minus" CHECK ("dipesan" >= 0);
ALTER TABLE "barang"
  ADD CONSTRAINT "barang_angka_tidak_minus" CHECK ("stokMinimum" >= 0 AND "hargaJual" >= 0 AND "nilaiPersediaan" >= 0);
ALTER TABLE "pergerakan_stok"
  ADD CONSTRAINT "pergerakan_stok_jumlah_terisi" CHECK ("jumlah" <> 0),
  ADD CONSTRAINT "pergerakan_stok_sisa_tidak_minus" CHECK ("sisaGudang" >= 0 AND "sisaTotal" >= 0);
ALTER TABLE "item_pesanan_beli"
  ADD CONSTRAINT "item_pesanan_beli_diterima_wajar" CHECK ("jumlah" > 0 AND "diterima" BETWEEN 0 AND "jumlah");
ALTER TABLE "item_pesanan_jual"
  ADD CONSTRAINT "item_pesanan_jual_dikirim_wajar" CHECK ("jumlah" > 0 AND "dikirim" BETWEEN 0 AND "jumlah");
ALTER TABLE "tagihan"
  ADD CONSTRAINT "tagihan_dibayar_wajar" CHECK ("dibayar" BETWEEN 0 AND "total");
ALTER TABLE "utang"
  ADD CONSTRAINT "utang_dibayar_wajar" CHECK ("dibayar" BETWEEN 0 AND "total");
ALTER TABLE "pembayaran"
  ADD CONSTRAINT "pembayaran_jumlah_wajar" CHECK ("jumlah" > 0),
  ADD CONSTRAINT "pembayaran_satu_tujuan" CHECK (("tagihanId" IS NULL) <> ("utangId" IS NULL));
ALTER TABLE "kas" ADD CONSTRAINT "kas_jumlah_wajar" CHECK ("jumlah" > 0);
ALTER TABLE "pengaturan"
  ADD CONSTRAINT "pengaturan_satu_baris" CHECK ("id" = 1),
  ADD CONSTRAINT "pengaturan_pajak_wajar" CHECK ("pajakBasisPoin" BETWEEN 0 AND 10000);

-- Satu surat jalan hanya boleh punya satu tagihan yang berlaku.
CREATE UNIQUE INDEX "tagihan_satu_per_surat_jalan" ON "tagihan"("suratJalanId") WHERE "status" <> 'DIBATALKAN';

-- Catatan yang hanya boleh ditambah.
CREATE FUNCTION "tolak_perubahan"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Catatan pada tabel % tidak boleh diubah atau dihapus', TG_TABLE_NAME;
END;
$$;
CREATE TRIGGER "log_aktivitas_tetap" BEFORE UPDATE OR DELETE ON "log_aktivitas"
  FOR EACH ROW EXECUTE FUNCTION "tolak_perubahan"();
CREATE TRIGGER "log_aktivitas_tidak_dikosongkan" BEFORE TRUNCATE ON "log_aktivitas"
  FOR EACH STATEMENT EXECUTE FUNCTION "tolak_perubahan"();
CREATE TRIGGER "pergerakan_stok_tetap" BEFORE UPDATE OR DELETE ON "pergerakan_stok"
  FOR EACH ROW EXECUTE FUNCTION "tolak_perubahan"();
CREATE TRIGGER "kas_tetap" BEFORE UPDATE OR DELETE ON "kas"
  FOR EACH ROW EXECUTE FUNCTION "tolak_perubahan"();
