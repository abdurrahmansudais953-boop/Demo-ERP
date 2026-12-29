"use client";

import { startTransition, useActionState } from "react";
import { Isian } from "@/components/isian";
import { ubahPengaturan } from "./aksi";

type Isi = {
  namaUsaha: string;
  alamatUsaha: string;
  teleponUsaha: string;
  pajakAktif: boolean;
  pajakPersen: string;
  batasPersetujuanBeli: string;
  jatuhTempoHari: number;
};

export function FormulirPengaturan({ isi }: { isi: Isi }) {
  const [hasil, kirim, menunggu] = useActionState(ubahPengaturan, null);
  const galat = hasil?.galat ?? {};
  return (
    <form
      // onSubmit dipakai, bukan action, supaya isian tidak dikosongkan saat ada yang salah
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => kirim(data));
      }}
      className="mt-6 max-w-xl space-y-8"
      noValidate
    >
      <fieldset className="space-y-4">
        <legend className="mb-3 text-lg font-semibold">Usaha</legend>
        <Isian nama="namaUsaha" label="Nama usaha" defaultValue={isi.namaUsaha} galat={galat.namaUsaha} />
        <Isian nama="alamatUsaha" label="Alamat" defaultValue={isi.alamatUsaha} galat={galat.alamatUsaha} />
        <Isian nama="teleponUsaha" label="Telepon" type="tel" defaultValue={isi.teleponUsaha} galat={galat.teleponUsaha} />
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-3 text-lg font-semibold">Pajak</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="pajakAktif" defaultChecked={isi.pajakAktif} className="size-5 accent-biru" />
          Tambahkan pajak di dokumen baru
        </label>
        <Isian nama="pajakPersen" label="Tarif pajak (%)" inputMode="decimal" defaultValue={isi.pajakPersen} galat={galat.pajakPersen} petunjuk="Dokumen yang sudah dibuat tetap memakai tarif lama." className="max-w-32 text-right tabular-nums" />
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-3 text-lg font-semibold">Persetujuan dan jatuh tempo</legend>
        <Isian nama="batasPersetujuanBeli" label="Batas persetujuan pembelian (Rp)" inputMode="numeric" defaultValue={isi.batasPersetujuanBeli} galat={galat.batasPersetujuanBeli} petunjuk="Pesanan ke pemasok di atas nilai ini harus disetujui Pemilik." className="max-w-56 text-right tabular-nums" />
        <Isian nama="jatuhTempoHari" label="Jatuh tempo bawaan (hari)" inputMode="numeric" defaultValue={isi.jatuhTempoHari} galat={galat.jatuhTempoHari} className="max-w-32 text-right tabular-nums" />
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? "Menyimpan..." : "Simpan pengaturan"}</button>
        <p role="status" className={hasil && !hasil.ok ? "text-merah" : "text-redup"}>{!menunggu && hasil?.pesan}</p>
      </div>
    </form>
  );
}
