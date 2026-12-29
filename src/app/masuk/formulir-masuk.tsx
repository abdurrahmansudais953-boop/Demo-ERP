"use client";

import { useActionState } from "react";
import { Isian } from "@/components/isian";
import { masuk } from "./aksi";

export function FormulirMasuk() {
  const [hasil, kirim, menunggu] = useActionState(masuk, null);
  return (
    <form action={kirim} className="space-y-4" noValidate>
      {hasil && !hasil.ok && <p role="alert" className="rounded-md bg-merah-muda px-3 py-2 text-merah">{hasil.pesan}</p>}
      <Isian nama="namaPengguna" label="Nama pengguna" autoComplete="username" autoCapitalize="none" galat={hasil?.galat?.namaPengguna} />
      <Isian nama="sandi" label="Kata sandi" type="password" autoComplete="current-password" galat={hasil?.galat?.sandi} />
      <button type="submit" disabled={menunggu} className="tombol-utama w-full">{menunggu ? "Memeriksa..." : "Masuk"}</button>
    </form>
  );
}
