"use client";

import { useEffect } from "react";

export function GagalMemuat({ galat, cobaLagi }: { galat: Error & { digest?: string }; cobaLagi: () => void }) {
  useEffect(() => {
    console.error(galat);
  }, [galat]);

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold">Halaman gagal dimuat</h1>
      <p className="mt-2 text-redup">
        Data tidak bisa diambil. Periksa koneksi internet Anda, lalu coba lagi. Tidak ada data yang berubah.
      </p>
      {galat.digest && <p className="mt-2 text-sm text-redup">Kode kejadian: {galat.digest}</p>}
      <button type="button" onClick={cobaLagi} className="tombol-utama mt-6">Coba lagi</button>
    </main>
  );
}
