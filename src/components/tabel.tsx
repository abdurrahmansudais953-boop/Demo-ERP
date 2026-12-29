import Link from "next/link";

export type Kolom<T> = {
  judul: string;
  isi: (baris: T) => React.ReactNode;
  angka?: boolean;
  /** Kolom hanya untuk layar lebar, atau hanya untuk HP. Tanpa isian berarti selalu tampil. */
  tampil?: "lebar" | "hp";
  className?: string;
};

type Props<T> = {
  keterangan: string;
  kolom: Kolom<T>[];
  baris: T[];
  /** Isi saat tidak ada baris, tetap di dalam bingkai tabel. */
  kosong?: React.ReactNode;
  sorot?: (baris: T) => boolean;
  /** Baris berisi TautanBaris, sehingga seluruh baris bisa diketuk. */
  bisaDibuka?: boolean;
  gulir?: boolean;
};

export function Tabel<T extends { id: string }>({ keterangan, kolom, baris, kosong, sorot, bisaDibuka, gulir }: Props<T>) {
  const gaya = (k: Kolom<T>) =>
    [
      "px-3 py-3 first:pl-4 last:pr-4",
      k.angka ? "text-right whitespace-nowrap tabular-nums" : "text-left",
      k.tampil === "lebar" ? "max-md:hidden" : k.tampil === "hp" ? "md:hidden" : "",
      k.className ?? "",
    ].join(" ");
  if (baris.length === 0 && kosong) return <div className="kotak px-4 py-8 sm:px-6">{kosong}</div>;
  return (
    <div {...(gulir ? { tabIndex: 0, role: "region", "aria-label": keterangan } : {})} className={`kotak overflow-auto ${gulir ? "max-h-[28rem]" : ""}`}>
      <table className="w-full border-collapse">
        <caption className="sr-only">{keterangan}</caption>
        <thead className="sticky top-0 z-10 bg-dasar text-sm text-redup shadow-[0_1px_0_var(--color-garis)]">
          <tr>
            {kolom.map((k) => (
              <th key={k.judul} scope="col" className={`${gaya(k)} py-2.5! font-medium`}>{k.judul}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {baris.map((b) => (
            <tr key={b.id} className={`align-top ${bisaDibuka ? "relative hover:bg-dasar" : ""} ${sorot?.(b) ? "bg-biru-muda" : ""}`}>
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

/** Tautan yang bidang ketuknya meluas ke seluruh baris tabel. */
export function TautanBaris({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-medium text-biru after:absolute after:inset-0 hover:underline">
      {children}
    </Link>
  );
}

/** Rincian kecil di bawah isi utama sel. */
export function Rincian({ children, hanyaHp }: { children: React.ReactNode; hanyaHp?: boolean }) {
  return <span className={`mt-0.5 block text-sm text-redup ${hanyaHp ? "md:hidden" : ""}`}>{children}</span>;
}
