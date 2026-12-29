import type { Peran } from "@/generated/prisma/enums";

export const LABEL_PERAN: Record<Peran, string> = {
  PEMILIK: "Pemilik",
  GUDANG: "Gudang",
  PENJUALAN: "Penjualan",
  KEUANGAN: "Keuangan",
};
