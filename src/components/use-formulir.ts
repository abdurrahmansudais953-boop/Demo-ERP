"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { HasilAksi } from "@/lib/hasil-aksi";

type Aksi = (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;

/**
 * Perilaku yang sama untuk semua formulir: isian tidak hilang saat ditolak, pesan salah
 * hilang begitu kolomnya diperbaiki, dan kursor dibawa ke kolom pertama yang salah.
 */
export function useFormulir(aksi: Aksi) {
  const router = useRouter();
  const formulir = useRef<HTMLFormElement>(null);
  const [hasil, kirim, menunggu] = useActionState(aksi, null);
  const [diperbaiki, setDiperbaiki] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!hasil) return;
    if (hasil.ok && hasil.tujuan) router.push(hasil.tujuan);
    if (!hasil.ok) formulir.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [hasil, router]);

  return {
    hasil,
    menunggu: menunggu || Boolean(hasil?.ok && hasil.tujuan),
    /** Dipakai saat susunan baris berubah, karena pesan lama tidak lagi menunjuk baris yang benar. */
    lupakanGalat: () => setDiperbaiki(new Set(Object.keys(hasil?.galat ?? {}))),
    galat: (nama: string) => (diperbaiki.has(nama) ? undefined : hasil?.galat?.[nama]),
    atributFormulir: {
      ref: formulir,
      noValidate: true,
      onSubmit: (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const tombol = (e.nativeEvent as SubmitEvent).submitter;
        if (tombol instanceof HTMLButtonElement && tombol.name) data.set(tombol.name, tombol.value);
        setDiperbaiki(new Set());
        startTransition(() => kirim(data));
      },
      onInput: (e: React.FormEvent<HTMLFormElement>) => {
        const { name } = e.target as HTMLInputElement;
        if (name && hasil?.galat?.[name]) setDiperbaiki((lama) => new Set(lama).add(name));
      },
    },
  };
}
