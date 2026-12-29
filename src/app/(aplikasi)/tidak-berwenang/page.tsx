import type { Metadata } from "next";
import Link from "next/link";
import { LABEL_PERAN } from "@/lib/label";
import { wajibMasuk } from "@/server/sesi";

export const metadata: Metadata = { title: "Tidak punya akses" };

export default async function TidakBerwenang() {
  const { peran } = await wajibMasuk();
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold">Halaman ini tidak terbuka untuk peran Anda</h1>
      <p className="mt-2 text-redup">Anda masuk sebagai {LABEL_PERAN[peran]}. Kalau memang perlu membukanya, hubungi Pemilik.</p>
      <Link href="/" className="tombol-utama mt-6">Kembali ke Ringkasan</Link>
    </main>
  );
}
