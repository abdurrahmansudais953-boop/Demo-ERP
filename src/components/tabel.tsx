/** Kolom dengan `hp: false` disembunyikan di layar sempit; isinya diringkas di kolom pertama. */
export type Kolom<T> = { judul: string; isi: (baris: T) => React.ReactNode; angka?: boolean; hp?: boolean };

/** Tabel yang lebih panjang dari ini digulir di dalam kotaknya sendiri. */
const BATAS_GULIR = 12;

export function Tabel<T extends { id: string }>({ keterangan, kolom, baris }: { keterangan: string; kolom: Kolom<T>[]; baris: T[] }) {
  const gaya = (k: Kolom<T>) =>
    `px-3 py-2.5 first:pl-4 last:pr-4 ${k.angka ? "text-right tabular-nums whitespace-nowrap" : "text-left"} ${k.hp === false ? "max-sm:hidden" : ""}`;
  return (
    <div tabIndex={0} role="region" aria-label={keterangan} className={`overflow-auto rounded-md border border-garis bg-white ${baris.length > BATAS_GULIR ? "max-h-[32rem]" : ""}`}>
      <table className="w-full border-collapse">
        <caption className="sr-only">{keterangan}</caption>
        <thead className="sticky top-0 bg-dasar text-sm text-redup shadow-[0_1px_0_var(--color-garis)]">
          <tr>
            {kolom.map((k) => (
              <th key={k.judul} scope="col" className={`${gaya(k)} font-medium`}>{k.judul}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {baris.map((b) => (
            <tr key={b.id} className="align-top">
              {kolom.map((k) => (
                <td key={k.judul} className={gaya(k)}>{k.isi(b)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
