import { hash, verify } from "@node-rs/argon2";

// algorithm 2 = Argon2id
const OPSI = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashSandi(sandi: string): Promise<string> {
  return hash(sandi, OPSI);
}

export function cocokkanSandi(tersimpan: string, sandi: string): Promise<boolean> {
  return verify(tersimpan, sandi);
}

let pembanding: Promise<string> | undefined;

/** Menyamakan lama pemeriksaan saat nama pengguna tidak ada, supaya tidak bisa ditebak dari waktunya. */
export async function periksaSandiPalsu(sandi: string): Promise<void> {
  pembanding ??= hashSandi("pembanding-waktu");
  await verify(await pembanding, sandi);
}
