import { bagiBulat } from "./persediaan";

export type Baris = { jumlah: number; harga: bigint };

export function hitungTotal(baris: Baris[], pajakBasisPoin: number) {
  const subtotal = baris.reduce((jumlah, b) => jumlah + BigInt(b.jumlah) * b.harga, 0n);
  const pajak = bagiBulat(subtotal * BigInt(pajakBasisPoin), 10_000n);
  return { subtotal, pajak, total: subtotal + pajak };
}

export function statusBayar(total: bigint, dibayar: bigint) {
  if (dibayar >= total) return "LUNAS" as const;
  return dibayar > 0n ? ("DIBAYAR_SEBAGIAN" as const) : ("BELUM_DIBAYAR" as const);
}
