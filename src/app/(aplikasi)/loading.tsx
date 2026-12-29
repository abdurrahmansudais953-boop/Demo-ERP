/** Bentuknya mengikuti halaman daftar: judul, saringan, lalu tabel. */
export default function Memuat() {
  return (
    <main className="halaman" aria-busy="true">
      <p role="status" className="sr-only">Memuat data</p>
      <div className="h-8 w-40 rounded bg-lintasan" />
      <div className="mt-6 h-11 w-full max-w-72 rounded bg-lintasan" />
      <div className="kotak mt-4 divide-y divide-garis">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex justify-between gap-6 px-4 py-4">
            <div className="h-5 w-1/2 rounded bg-lintasan" />
            <div className="h-5 w-16 rounded bg-lintasan" />
          </div>
        ))}
      </div>
    </main>
  );
}
