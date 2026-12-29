"use client";

import Link from "next/link";
import { Isian } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import { kirimBarang } from "./aksi";

type Isi = { id: string; kode: string; nama: string; kategori: string; satuan: string; stokMinimum: number; hargaJual: string };

export function FormulirBarang({ isi, kategori, satuan }: { isi?: Isi; kategori: string[]; satuan: string[] }) {
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(kirimBarang);
  return (
    <form {...atributFormulir} className="max-w-xl space-y-5">
      {isi && <input type="hidden" name="id" value={isi.id} />}
      <Isian nama="nama" label="Nama barang" defaultValue={isi?.nama} galat={galat("nama")} autoComplete="off" />
      <Isian nama="kode" label="Kode" defaultValue={isi?.kode} galat={galat("kode")} petunjuk="Contoh: PKT-013" autoComplete="off" className="max-w-56 uppercase" />
      <Isian nama="kategori" label="Kategori" list="daftar-kategori" defaultValue={isi?.kategori} galat={galat("kategori")} autoComplete="off" />
      <datalist id="daftar-kategori">{kategori.map((k) => <option key={k} value={k} />)}</datalist>
      <div className="grid gap-5 sm:grid-cols-2">
        <Isian nama="satuan" label="Satuan" list="daftar-satuan" defaultValue={isi?.satuan ?? "pcs"} galat={galat("satuan")} autoComplete="off" />
        <datalist id="daftar-satuan">{satuan.map((s) => <option key={s} value={s} />)}</datalist>
        <Isian nama="stokMinimum" label="Stok minimum" inputMode="numeric" defaultValue={isi?.stokMinimum} galat={galat("stokMinimum")} petunjuk="Di bawah angka ini, barang ditandai hampir habis." className="text-right tabular-nums" />
        {!isi && <Isian nama="hargaBeli" label="Harga beli (Rp)" inputMode="numeric" galat={galat("hargaBeli")} petunjuk="Harga pokok awal, sebelum ada pembelian." className="text-right tabular-nums" />}
        <Isian nama="hargaJual" label="Harga jual (Rp)" inputMode="numeric" defaultValue={isi?.hargaJual} galat={galat("hargaJual")} className="text-right tabular-nums" />
      </div>
      {hasil && !hasil.ok && <p role="alert" className="text-merah">{hasil.pesan}</p>}
      <div className="flex flex-wrap gap-3 pt-2">
        <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? "Menyimpan..." : isi ? "Simpan perubahan" : "Tambah barang"}</button>
        <Link href={isi ? `/barang/${isi.id}` : "/barang"} className="tombol-biasa">Batal</Link>
      </div>
    </form>
  );
}
