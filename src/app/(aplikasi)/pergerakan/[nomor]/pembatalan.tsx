"use client";

import { useEffect, useRef } from "react";
import { Isian } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import { kirimPembatalan } from "../aksi";

export function Pembatalan({ nomor }: { nomor: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(kirimPembatalan);
  useEffect(() => {
    if (hasil?.ok) dialog.current?.close();
  }, [hasil]);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="tombol-biasa">Batalkan catatan</button>
      <dialog ref={dialog} aria-labelledby="judul-batal" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-6">
        <h2 id="judul-batal" className="text-lg font-semibold">Batalkan {nomor}?</h2>
        <p className="mt-1 mb-4 text-redup">Stok dikembalikan lewat catatan pembalik. Catatan aslinya tetap tersimpan di kartu stok.</p>
        <form {...atributFormulir} className="space-y-4">
          <input type="hidden" name="nomor" value={nomor} />
          <Isian nama="alasan" label="Alasan pembatalan" autoComplete="off" galat={galat("alasan")} />
          {hasil && !hasil.ok && !hasil.galat && <p role="alert" className="text-merah">{hasil.pesan}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={menunggu} className="inline-flex min-h-11 items-center rounded-md bg-merah px-4 font-medium text-white hover:brightness-90 disabled:bg-redup">
              {menunggu ? "Membatalkan..." : "Batalkan catatan"}
            </button>
            <button type="button" onClick={() => dialog.current?.close()} className="tombol-biasa">Tidak jadi</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
