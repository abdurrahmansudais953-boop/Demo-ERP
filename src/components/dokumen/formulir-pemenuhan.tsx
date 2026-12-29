"use client";

import Link from "next/link";
import { useState } from "react";
import { Isian } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import { formatAngka } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";

type Baris = { id: string; nama: string; kode: string; satuan: string; sisa: number; stok: number };
type Props = {
  aksi: (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;
  id: string;
  gudang: string;
  baris: Baris[];
  arah: "masuk" | "keluar";
  tombol: string;
  menunggu: string;
  batal: string;
  petunjuk: string;
};

/** Mengisi berapa yang benar-benar dikirim atau diterima, sambil melihat akibatnya pada stok. */
export function FormulirPemenuhan({ aksi, id, gudang, baris, arah, tombol, menunggu: teksMenunggu, batal, petunjuk }: Props) {
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(aksi);
  const [isi, setIsi] = useState<Record<string, string>>(() => Object.fromEntries(baris.map((b) => [b.id, String(b.sisa)])));
  return (
    <form {...atributFormulir} className="max-w-3xl space-y-6">
      <input type="hidden" name="id" value={id} />
      <ul className="kotak divide-y divide-garis">
        {baris.map((b, i) => {
          const teks = isi[b.id] ?? "";
          const n = /^\d{1,6}$/.test(teks.trim()) ? Number(teks) : 0;
          const kelebihan = n > b.sisa ? `Maksimal ${formatAngka(b.sisa)}.` : undefined;
          const sesudah = b.stok + (arah === "masuk" ? n : -n);
          return (
            <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_11rem_8rem]">
              <input type="hidden" name={`item.${i}.id`} value={b.id} />
              <div className="min-w-0">
                <p className="font-medium">{b.nama}</p>
                <p className="mt-0.5 text-sm text-redup">{b.kode}, sisa pesanan {formatAngka(b.sisa)} {b.satuan}</p>
              </div>
              <p aria-live="polite" className="text-sm text-redup tabular-nums max-sm:order-last max-sm:col-span-2 sm:text-right">
                Stok {gudang}
                <span className="block text-base text-teks max-sm:ml-1 max-sm:inline">
                  {formatAngka(b.stok)} menjadi <span className="font-semibold">{formatAngka(kelebihan ? b.stok : sesudah)}</span> {b.satuan}
                </span>
              </p>
              <Isian
                nama={`item.${i}.jumlah`}
                label={arah === "masuk" ? "Diterima" : "Dikirim"}
                aria-label={`${arah === "masuk" ? "Diterima" : "Dikirim"}, ${b.nama}`}
                inputMode="numeric"
                autoComplete="off"
                value={teks}
                onChange={(e) => setIsi((lama) => ({ ...lama, [b.id]: e.target.value }))}
                galat={galat(`item.${i}.jumlah`) ?? kelebihan}
                className="text-right text-lg tabular-nums"
              />
            </li>
          );
        })}
      </ul>
      {galat("item") && <p className="text-merah">{galat("item")}</p>}
      <Isian nama="catatan" label="Catatan (boleh kosong)" autoComplete="off" galat={galat("catatan")} />
      <p className="text-redup">{petunjuk}</p>
      {hasil && !hasil.ok && <p role="alert" className="text-merah">{hasil.pesan}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? teksMenunggu : tombol}</button>
        <Link href={batal} className="tombol-biasa">Batal</Link>
      </div>
    </form>
  );
}
