import { formatAngka } from "@/lib/format";
import { tandaJumlah } from "@/lib/label";
import { formatJam, formatTanggal } from "@/lib/tanggal";
import { BatangStok } from "./batang-stok";

export function SelStok({ jumlah, minimum, satuan }: { jumlah: number; minimum: number; satuan: string }) {
  return (
    <span className="inline-block w-24 sm:w-32">
      <span className={`font-medium ${jumlah < minimum ? "text-merah" : ""}`}>{formatAngka(jumlah)} {satuan}</span>
      <BatangStok jumlah={jumlah} minimum={minimum} className="mt-1.5" />
      {jumlah < minimum && <span className="mt-1.5 block text-sm text-merah">kurang {formatAngka(minimum - jumlah)}</span>}
    </span>
  );
}

/** Siapa mencatat apa dan kapan, dalam satu blok ringkas. */
export function Pencatat({ tanggal, dicatatOleh }: { tanggal: Date; dicatatOleh: { nama: string } }) {
  return (
    <>
      {dicatatOleh.nama}
      <span className="mt-0.5 block text-sm text-redup">{formatTanggal(tanggal)}, {formatJam(tanggal)}</span>
    </>
  );
}

export function JumlahGerak({ jumlah, satuan }: { jumlah: number; satuan?: string }) {
  return (
    <span className="font-medium tabular-nums">
      <span className="sr-only">{jumlah > 0 ? "Masuk " : "Keluar "}</span>
      {tandaJumlah(jumlah)} {satuan}
    </span>
  );
}
