"use client";

import Link from "next/link";
import { Isian } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import type { HasilAksi } from "@/lib/hasil-aksi";

type Props = {
  aksi: (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;
  jenis: "pelanggan" | "pemasok";
  isi?: { id: string; nama: string; kota: string; kontak: string; telepon: string; alamat: string };
  /** Hanya untuk pelanggan. */
  jatuhTempoAwal?: number;
};

export function FormulirMitra({ aksi, jenis, isi, jatuhTempoAwal }: Props) {
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(aksi);
  return (
    <form {...atributFormulir} className="max-w-xl space-y-5">
      {isi && <input type="hidden" name="id" value={isi.id} />}
      <Isian nama="nama" label={`Nama ${jenis}`} defaultValue={isi?.nama} galat={galat("nama")} autoComplete="off" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Isian nama="kontak" label="Orang yang dihubungi" defaultValue={isi?.kontak} galat={galat("kontak")} autoComplete="off" />
        <Isian nama="telepon" label="Telepon" type="tel" defaultValue={isi?.telepon} galat={galat("telepon")} autoComplete="off" />
      </div>
      <Isian nama="alamat" label="Alamat" defaultValue={isi?.alamat} galat={galat("alamat")} autoComplete="off" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Isian nama="kota" label="Kota" defaultValue={isi?.kota} galat={galat("kota")} autoComplete="off" />
        {jatuhTempoAwal !== undefined && (
          <Isian nama="jatuhTempoHari" label="Jatuh tempo (hari)" inputMode="numeric" defaultValue={jatuhTempoAwal} galat={galat("jatuhTempoHari")} petunjuk="Dihitung dari tanggal tagihan." className="text-right tabular-nums" />
        )}
      </div>
      {hasil && !hasil.ok && <p role="alert" className="text-merah">{hasil.pesan}</p>}
      <div className="flex flex-wrap gap-3 pt-2">
        <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? "Menyimpan..." : isi ? "Simpan perubahan" : `Tambah ${jenis}`}</button>
        <Link href={`/${jenis}`} className="tombol-biasa">Batal</Link>
      </div>
    </form>
  );
}
