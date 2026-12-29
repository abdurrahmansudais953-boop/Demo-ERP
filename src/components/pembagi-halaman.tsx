import Link from "next/link";
import { formatAngka } from "@/lib/format";

type Props = { halaman: number; banyak: number; perHalaman: number; satuan: string; alamat: (halaman: number) => string };

export function PembagiHalaman({ halaman, banyak, perHalaman, satuan, alamat }: Props) {
  if (banyak === 0) return null;
  const terakhir = Math.ceil(banyak / perHalaman);
  const awal = (halaman - 1) * perHalaman + 1;
  const arah = (nama: string, tujuan: number, ada: boolean) =>
    ada ? (
      <Link href={alamat(tujuan)} scroll={false} className="tombol-biasa">{nama}</Link>
    ) : (
      <span className="inline-flex min-h-11 items-center rounded-md border border-garis px-4 font-medium text-redup">{nama}</span>
    );
  return (
    <nav aria-label="Pembagian halaman" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-redup tabular-nums">
        {formatAngka(awal)} sampai {formatAngka(Math.min(banyak, halaman * perHalaman))} dari {formatAngka(banyak)} {satuan}
      </p>
      {terakhir > 1 && (
        <div className="flex gap-2">
          {arah("Sebelumnya", halaman - 1, halaman > 1)}
          {arah("Berikutnya", halaman + 1, halaman < terakhir)}
        </div>
      )}
    </nav>
  );
}
