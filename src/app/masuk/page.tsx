import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LABEL_PERAN } from "@/lib/label";
import { modeDemo } from "@/server/mode-demo";
import { ambilPengguna } from "@/server/sesi";
import { namaUsaha } from "@/server/usaha";
import { masukCepat } from "./aksi";
import { FormulirMasuk } from "./formulir-masuk";

export const metadata: Metadata = { title: "Masuk" };

const PERAN_DEMO = [
  { peran: "PEMILIK", tugas: "Melihat semua dan menyetujui" },
  { peran: "GUDANG", tugas: "Barang masuk, keluar, dan opname" },
  { peran: "PENJUALAN", tugas: "Pesanan dan surat jalan" },
  { peran: "KEUANGAN", tugas: "Tagihan, pembayaran, dan utang" },
] as const;

export default async function HalamanMasuk({ searchParams }: PageProps<"/masuk">) {
  if (await ambilPengguna()) redirect("/");
  const { kosong } = await searchParams;
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-10 sm:py-16">
      <p className="font-semibold text-biru">{await namaUsaha()}</p>
      <h1 className="mt-1 mb-6 text-2xl font-semibold">Masuk ke aplikasi</h1>
      {kosong && (
        <p role="alert" className="mb-4 rounded-md bg-merah-muda px-3 py-2 text-merah">
          Akun contoh belum ada. Jalankan <code>npm run db:seed</code>, lalu coba lagi.
        </p>
      )}
      <FormulirMasuk />
      {modeDemo() && (
        <section aria-labelledby="judul-demo" className="mt-10">
          <h2 id="judul-demo" className="font-semibold">Coba sebagai</h2>
          <form action={masukCepat} className="mt-3 divide-y divide-garis rounded-md border border-garis bg-white">
            {PERAN_DEMO.map(({ peran, tugas }) => (
              <button key={peran} name="peran" value={peran} className="block w-full px-4 py-3 text-left first:rounded-t-md last:rounded-b-md hover:bg-biru-muda">
                <span className="block font-medium text-biru">{LABEL_PERAN[peran]}</span>
                <span className="block text-sm text-redup">{tugas}</span>
              </button>
            ))}
          </form>
        </section>
      )}
    </main>
  );
}
