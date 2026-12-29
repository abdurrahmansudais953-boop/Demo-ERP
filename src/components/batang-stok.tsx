/** Lintasan penuh berarti tiga kali stok minimum, jadi garis minimum selalu di sepertiga pertama. */
const KELIPATAN = 3;

/** Angkanya selalu tertulis di sebelah batang, jadi batangnya sendiri tidak dibacakan. */
export function BatangStok({ jumlah, minimum, className = "" }: { jumlah: number; minimum: number; className?: string }) {
  const persen = minimum > 0 ? Math.min(100, (jumlah / (minimum * KELIPATAN)) * 100) : jumlah > 0 ? 100 : 0;
  return (
    <span aria-hidden="true" className={`relative block h-1.5 rounded-full bg-lintasan ${className}`}>
      <span className={`absolute inset-y-0 left-0 rounded-full ${jumlah < minimum ? "bg-merah" : "bg-biru"}`} style={{ width: `${persen}%` }} />
      {minimum > 0 && <span className="absolute -inset-y-1 left-1/3 w-0.5 bg-teks" />}
    </span>
  );
}
