import "server-only";
import type { Peran } from "@/generated/prisma/enums";
import { db } from "./db";
import { boleh } from "./hak-akses";

export async function ringkasanGudang(peran: Peran) {
  const gudang = await db().$queryRaw<{ id: string; kode: string; nama: string; jenisBarang: number; dipesan: number; nilai: bigint }[]>`
    WITH total AS (SELECT "barangId", SUM("jumlah") AS "jumlah" FROM "saldo_stok" GROUP BY "barangId")
    SELECT g."id", g."kode", g."nama",
      COUNT(*) FILTER (WHERE s."jumlah" > 0)::int AS "jenisBarang",
      COUNT(*) FILTER (WHERE s."dipesan" > 0)::int AS "dipesan",
      COALESCE(ROUND(SUM(CASE WHEN t."jumlah" > 0 THEN b."nilaiPersediaan"::numeric * s."jumlah" / t."jumlah" ELSE 0 END)), 0)::bigint AS "nilai"
    FROM "gudang" g
    LEFT JOIN "saldo_stok" s ON s."gudangId" = g."id"
    LEFT JOIN "barang" b ON b."id" = s."barangId" AND b."dihapusPada" IS NULL
    LEFT JOIN total t ON t."barangId" = s."barangId"
    WHERE g."dihapusPada" IS NULL
    GROUP BY g."id" ORDER BY g."kode" DESC`;
  return gudang.map(({ nilai, ...g }) => ({ ...g, nilai: boleh(peran, "harga-beli:lihat") ? nilai : null }));
}
