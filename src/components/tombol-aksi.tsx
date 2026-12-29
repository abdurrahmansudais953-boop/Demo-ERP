"use client";

import type { HasilAksi } from "@/lib/hasil-aksi";
import { useFormulir } from "./use-formulir";

type Props = {
  aksi: (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;
  id: string;
  teks: string;
  menunggu: string;
};

/** Tombol utama yang langsung menjalankan satu tindakan pada satu dokumen. */
export function TombolAksi({ aksi, id, teks, menunggu: teksMenunggu }: Props) {
  const { hasil, menunggu, atributFormulir } = useFormulir(aksi);
  return (
    <form {...atributFormulir}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? teksMenunggu : teks}</button>
      {hasil && <p role={hasil.ok ? "status" : "alert"} className={`mt-2 max-w-72 text-sm ${hasil.ok ? "text-redup" : "text-merah"}`}>{hasil.pesan}</p>}
    </form>
  );
}
