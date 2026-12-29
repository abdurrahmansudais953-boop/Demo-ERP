import { Navigasi, type Menu } from "@/components/navigasi";
import { LABEL_PERAN } from "@/lib/label";
import { boleh, type Izin } from "@/server/hak-akses";
import { namaUsaha } from "@/server/usaha";
import { wajibMasuk } from "@/server/sesi";

const MENU: (Menu & { izin?: Izin })[] = [
  { alamat: "/", nama: "Ringkasan" },
  { alamat: "/pengaturan", nama: "Pengaturan", izin: "pengaturan:ubah" },
];

export default async function TataLetakAplikasi({ children }: LayoutProps<"/">) {
  const pengguna = await wajibMasuk();
  const menu = MENU.filter((m) => !m.izin || boleh(pengguna.peran, m.izin)).map(({ alamat, nama }) => ({ alamat, nama }));
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <Navigasi menu={menu} usaha={await namaUsaha()} nama={pengguna.nama} peran={LABEL_PERAN[pengguna.peran]} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
