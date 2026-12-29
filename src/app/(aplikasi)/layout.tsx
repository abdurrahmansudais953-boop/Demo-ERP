import { type KelompokMenu, type Menu, Navigasi } from "@/components/navigasi";
import { LABEL_PERAN } from "@/lib/label";
import { boleh, type Izin } from "@/server/hak-akses";
import { wajibMasuk } from "@/server/sesi";
import { namaUsaha } from "@/server/usaha";

const MENU: { judul?: string; isi: (Menu & { izin?: Izin })[] }[] = [
  { isi: [{ alamat: "/", nama: "Ringkasan", ikon: "ringkasan", utama: true }] },
  {
    judul: "Stok",
    isi: [
      { alamat: "/barang", nama: "Barang", ikon: "barang", utama: true, izin: "stok:lihat" },
      { alamat: "/pergerakan", nama: "Pergerakan", ikon: "pergerakan", utama: true, izin: "stok:lihat" },
      { alamat: "/gudang", nama: "Gudang", ikon: "gudang", izin: "stok:lihat" },
    ],
  },
  { judul: "Usaha", isi: [{ alamat: "/pengaturan", nama: "Pengaturan", ikon: "pengaturan", izin: "pengaturan:ubah" }] },
];

export default async function TataLetakAplikasi({ children }: LayoutProps<"/">) {
  const pengguna = await wajibMasuk();
  const menu: KelompokMenu[] = MENU.map(({ judul, isi }) => ({
    judul,
    isi: isi.filter((m) => !m.izin || boleh(pengguna.peran, m.izin)).map(({ alamat, nama, ikon, utama }) => ({ alamat, nama, ikon, utama })),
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
