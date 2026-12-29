import type { LabelStatus, Nada } from "@/lib/label";

const GAYA: Record<Nada, string> = {
  masalah: "border-transparent bg-merah-muda text-merah",
  berjalan: "border-transparent bg-biru-muda text-biru",
  menunggu: "border-tepi bg-white text-teks",
  selesai: "border-transparent bg-lintasan text-redup",
};

export function Status({ teks, nada }: LabelStatus) {
  return <span className={`inline-block rounded border px-2 py-0.5 text-sm font-medium ${GAYA[nada]}`}>{teks}</span>;
}
