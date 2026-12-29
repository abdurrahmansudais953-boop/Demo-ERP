/** Ikon garis 20 x 20 yang digambar untuk aplikasi ini. Selalu didampingi tulisan. */
const GAMBAR = {
  ringkasan: "M3 10.5 10 4l7 6.5M5 9v7.5h10V9M8.5 16.5v-4h3v4",
  barang: "M3.5 6.5 10 3l6.5 3.5v7L10 17l-6.5-3.5zM3.5 6.5 10 10l6.5-3.5M10 10v7M6.7 4.8l6.6 3.5",
  pergerakan: "M4 7h11M12 4l3 3-3 3M16 13H5M8 10l-3 3 3 3",
  gudang: "M3 16.5V7l7-3.5L17 7v9.5M6 16.5v-6h8v6M6 13.5h8",
  pengaturan: "M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4",
  penawaran: "M5 3h7l3 3v11H5zM12 3v3h3M7.5 10h5M7.5 13h3",
  pesanan: "M6.5 4.5h-2v12h11v-12h-2M7 3h6v3H7zM7.5 9.5h5M7.5 12.5h5",
  suratJalan: "M4 14H2.5V5h9v9h-4M11.5 8H15l2.5 3v3H16M5.75 15.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5zM14 15.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5zM11.5 8v6",
  tagihan: "M5 3h10v14l-2.5-1.5L10 17l-2.5-1.5L5 17zM7.5 7h5M7.5 10h5",
  pembelian: "M10 3v8M7 8.5l3 3 3-3M3.5 11.5v5h13v-5",
  pelanggan: "M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 16.5c.4-3 2.8-4.5 6-4.5s5.6 1.5 6 4.5",
  pemasok: "M3.5 16.5V9.5l4 2.5V9.5l4 2.5V4.5h5v12z",
  menu: "M3.5 6h13M3.5 10h13M3.5 14h13",
  cari: "M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM13.5 13.5 17 17",
  tutup: "M5 5l10 10M15 5 5 15",
} as const;

export type NamaIkon = keyof typeof GAMBAR;

export function Ikon({ nama, className = "size-5" }: { nama: NamaIkon; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={GAMBAR[nama]} />
    </svg>
  );
}
