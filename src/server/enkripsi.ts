import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSI = "v1";

function kunci(): Buffer {
  const isi = Buffer.from(process.env.KUNCI_ENKRIPSI ?? "", "base64");
  if (isi.length !== 32) {
    throw new Error("KUNCI_ENKRIPSI harus 32 byte dalam base64. Buat dengan: openssl rand -base64 32");
  }
  return isi;
}

/** AES-256-GCM. Hasil: versi.iv.tag.isi, masing-masing base64url. */
export function enkripsi(teks: string): string {
  const iv = randomBytes(12);
  const sandi = createCipheriv("aes-256-gcm", kunci(), iv);
  const isi = Buffer.concat([sandi.update(teks, "utf8"), sandi.final()]);
  return [VERSI, ...[iv, sandi.getAuthTag(), isi].map((b) => b.toString("base64url"))].join(".");
}

export function dekripsi(tersimpan: string): string {
  const [versi, iv, tag, isi] = tersimpan.split(".");
  if (versi !== VERSI || !iv || !tag || isi === undefined) throw new Error("Format data terenkripsi tidak dikenal");
  const sandi = createDecipheriv("aes-256-gcm", kunci(), Buffer.from(iv, "base64url"), { authTagLength: 16 });
  sandi.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([sandi.update(Buffer.from(isi, "base64url")), sandi.final()]).toString("utf8");
}
