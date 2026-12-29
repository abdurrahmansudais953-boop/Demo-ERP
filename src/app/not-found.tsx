import Link from "next/link";

export default function TidakDitemukan() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-redup">Alamatnya mungkin salah ketik, atau datanya sudah dihapus.</p>
      <Link href="/" className="tombol-utama mt-6">Kembali ke Ringkasan</Link>
    </main>
  );
}
