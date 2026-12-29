import { type KelompokMenu, type Menu, Navigasi } from "@/components/navigasi";
import type { Peran } from "@/generated/prisma/enums";
import { LABEL_PERAN } from "@/lib/label";
import { boleh, type Izin } from "@/server/hak-akses";
import { wajibMasuk } from "@/server/sesi";
import { namaUsaha } from "@/server/usaha";

type IsiMenu = Omit<Menu, "utama"> & { izin?: Izin; /** Peran yang melihatnya di bilah bawah HP. */ bilah?: Peran[] };

const MENU: { judul?: string; isi: IsiMenu[] }[] = [
  { isi: [{ alamat: "/", nama: "Ringkasan", ikon: "ringkasan", bilah: ["PEMILIK", "GUDANG", "PENJUALAN", "KEUANGAN"] }] },
  {
    judul: "Penjualan",
    isi: [
      { alamat: "/penawaran", nama: "Penawaran", ikon: "penawaran", izin: "penjualan:lihat", bilah: ["PENJUALAN"] },
      { alamat: "/pesanan", nama: "Pesanan", ikon: "pesanan", izin: "penjualan:lihat", bilah: ["PEMILIK", "PENJUALAN"] },
      { alamat: "/surat-jalan", nama: "Surat jalan", ikon: "suratJalan", izin: "penjualan:lihat" },
      { alamat: "/tagihan", nama: "Tagihan", ikon: "tagihan", izin: "tagihan:lihat", bilah: ["KEUANGAN"] },
      { alamat: "/pelanggan", nama: "Pelanggan", ikon: "pelanggan", izin: "penjualan:lihat" },
    ],
  },
  {
    judul: "Pembelian",
    isi: [
      { alamat: "/pembelian", nama: "Pembelian", ikon: "pembelian", izin: "pembelian:lihat", bilah: ["PEMILIK", "GUDANG", "KEUANGAN"] },
      { alamat: "/pemasok", nama: "Pemasok", ikon: "pemasok", izin: "pembelian:buat" },
    ],
  },
  {
    judul: "Stok",
    isi: [
      { alamat: "/barang", nama: "Barang", ikon: "barang", izin: "stok:lihat", bilah: ["PEMILIK", "GUDANG", "PENJUALAN"] },
      { alamat: "/pergerakan", nama: "Pergerakan", ikon: "pergerakan", izin: "stok:lihat", bilah: ["GUDANG"] },
      { alamat: "/gudang", nama: "Gudang", ikon: "gudang", izin: "stok:lihat" },
    ],
  },
  { judul: "Usaha", isi: [{ alamat: "/pengaturan", nama: "Pengaturan", ikon: "pengaturan", izin: "pengaturan:ubah" }] },
];

export default async function TataLetakAplikasi({ children }: LayoutProps<"/">) {
  const pengguna = await wajibMasuk();
  const menu: KelompokMenu[] = MENU.map(({ judul, isi }) => ({
    judul,
    isi: isi.filter((m) => !m.izin || boleh(pengguna.peran, m.izin)).map(({ alamat, nama, ikon, bilah }) => ({ alamat, nama, ikon, utama: bilah?.includes(pengguna.peran) })),
  })).filter((k) => k.isi.length > 0);
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-white focus:p-3">Langsung ke isi halaman</a>
      <Navigasi menu={menu} usaha={await namaUsaha()} nama={pengguna.nama} peran={LABEL_PERAN[pengguna.peran]} />
      {/* Ruang bawah di HP untuk bilah menu yang menempel */}
      <div id="isi" tabIndex={-1} className="min-w-0 flex-1 outline-none max-lg:pb-20 print:pb-0">{children}</div>
    </div>
  );
}
