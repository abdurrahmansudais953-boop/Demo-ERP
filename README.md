# Demo ERP

Aplikasi web untuk mencatat stok, pembelian, penjualan, dan piutang usaha dagang kecil.
Semua data contoh memakai usaha karangan "Sumber Jaya Teknik".

Dibuat oleh Abdurrohman Sudaisi, Lead Software Engineer.

## Fitur yang sudah ada

Pengerjaan dibagi lima tahap. Yang sudah selesai Tahap 1 sampai 3:

- Login dengan kata sandi, dibatasi 5 kali gagal lalu menunggu 15 menit
- Tombol masuk cepat untuk empat peran, hanya bila `DEMO_MODE=true`
- Empat peran: Pemilik, Gudang, Penjualan, Keuangan. Hak akses diperiksa di server
- Ringkasan: barang hampir habis, tagihan lewat jatuh tempo, persetujuan yang menunggu, penjualan bulan ini,
  grafik penjualan 30 hari, dan pergerakan stok terakhir
- Pengaturan usaha, pajak, dan batas persetujuan pembelian (Pemilik)
- Daftar barang dengan pencarian, saringan, dan batang stok terhadap stok minimum
- Kartu stok per barang: tanggal, jenis, jumlah, sisa, pencatat, dan grafik sisa stok 90 hari
- Mencatat barang masuk, keluar, dan pindah gudang (Pemilik dan Gudang). Jumlah stok tidak pernah diketik langsung
- Membatalkan catatan lewat catatan pembalik, tanpa menghapus catatan aslinya
- Menambah dan mengubah data barang (Pemilik)
- Ringkasan isi dua gudang. Harga pokok dan nilai persediaan hanya terlihat oleh Pemilik dan Keuangan
- Penawaran ke pelanggan, bisa disimpan sebagai draf, dibuka di WhatsApp dengan teks terisi, dan dijadikan pesanan
- Pesanan penjualan menyisihkan stok. Kalau stok kurang, pesanan ditahan dan alasannya ditulis
- Surat jalan untuk sebagian atau seluruh pesanan. Stok berkurang saat surat jalan disahkan
- Tagihan dari surat jalan, dengan pajak dan jatuh tempo per pelanggan (Pemilik dan Keuangan)
- Pesanan ke pemasok. Nilai di atas batas di Pengaturan menunggu persetujuan Pemilik
- Penerimaan barang sebagian atau penuh. Stok, harga pokok rata-rata, dan utang ikut tercatat
- Dokumen yang sudah disahkan hanya bisa dibatalkan dengan alasan, lewat catatan pembalik
- Data pelanggan dan pemasok. Kontak, telepon, dan alamat dienkripsi
- Gudang melihat pembelian tanpa harga
- Data contoh 90 hari yang tanggalnya mengikuti hari ini

## Belum ada

- Tahap 4: stok opname, mencatat pembayaran, umur piutang dan utang, kas, laporan, cetak
- Tahap 5: Tempat Sampah, halaman Log Aktivitas, tombol kembalikan data awal, tes alur demo

## Menjalankan di komputer sendiri

Perlu [Node.js 22](https://nodejs.org) atau lebih baru dan satu database PostgreSQL.
Paling mudah memakai database gratis dari [Neon](https://neon.tech).

1. Pasang kebutuhan aplikasi:

   ```bash
   npm install
   ```

2. Buat berkas `.env` dari contohnya:

   ```bash
   cp .env.example .env
   ```

3. Buat kunci enkripsi:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

4. Buka `.env`, lalu isi:
   - `DATABASE_URL`: alamat database dari Neon
   - `KUNCI_ENKRIPSI`: hasil langkah 3
   - `DEMO_MODE`: `"true"`

5. Siapkan tabel dan data contoh:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   `db:seed` menghapus data usaha yang ada, lalu mengisinya lagi dengan data contoh.
   Perintah ini menolak berjalan bila `DEMO_MODE` bukan `true`.

6. Jalankan, lalu buka http://localhost:3000 di Chrome:

   ```bash
   npm run dev
   ```

## Pemeriksaan

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

`npm test` dan `npm run test:e2e` memerlukan dua database terpisah yang namanya berakhiran
`_test` dan `_e2e`, karena isinya dihapus setiap kali tes berjalan. Alamatnya bisa diatur lewat
`TEST_DATABASE_URL` dan `E2E_DATABASE_URL`. Sebelum tes browser yang pertama, jalankan
`npx playwright install chromium`. Tes browser memakai port 3100, bisa diganti lewat `PORT_E2E`.

## Deploy ke Vercel

Panduannya ditulis setelah deploy benar-benar dicoba, di tahap terakhir.
