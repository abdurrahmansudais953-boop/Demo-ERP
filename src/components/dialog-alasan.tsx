"use client";

import { useEffect, useId, useRef } from "react";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { Isian } from "./isian";
import { useFormulir } from "./use-formulir";

type Props = {
  aksi: (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;
  /** Nama dan isi kolom pengenal dokumennya. */
  kunci: { nama: string; nilai: string };
  tombol: string;
  judul: string;
  keterangan: string;
  label: string;
  menunggu: string;
};

/** Tindakan yang tidak bisa diulang selalu menanyakan alasan, dan alasannya masuk catatan. */
export function DialogAlasan({ aksi, kunci, tombol, judul, keterangan, label, menunggu: teksMenunggu }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(aksi);
  useEffect(() => {
    if (hasil?.ok) dialog.current?.close();
  }, [hasil]);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="tombol-biasa">{tombol}</button>
      <dialog ref={dialog} aria-labelledby={`${id}-judul`} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-6 text-left whitespace-normal">
        <h2 id={`${id}-judul`} className="text-lg font-semibold">{judul}</h2>
        <p className="mt-1 mb-4 text-redup">{keterangan}</p>
        <form {...atributFormulir} className="space-y-4">
          <input type="hidden" name={kunci.nama} value={kunci.nilai} />
          <Isian nama="alasan" id={`${id}-alasan`} label={label} autoComplete="off" galat={galat("alasan")} />
          {hasil && !hasil.ok && !hasil.galat && <p role="alert" className="text-merah">{hasil.pesan}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={menunggu} className="tombol-merah">{menunggu ? teksMenunggu : tombol}</button>
            <button type="button" onClick={() => dialog.current?.close()} className="tombol-biasa">Tidak jadi</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
