import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { type Prisma, PrismaClient } from "@/generated/prisma/client";

export type Transaksi = Prisma.TransactionClient;

const simpanan = globalThis as unknown as { prisma?: PrismaClient };

function buat() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL belum diisi. Lihat .env.example.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export function db(): PrismaClient {
  return (simpanan.prisma ??= buat());
}
