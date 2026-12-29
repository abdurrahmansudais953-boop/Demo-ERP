"use client";

import Link from "next/link";
import { useState } from "react";
import { Isian, Pilihan } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import { formatAngka } from "@/lib/format";
import { kirimPergerakan } from "../aksi";

type Barang = { id: string; kode: string; nama: string; kategori: string; satuan: string; saldo: { gudangId: string; jumlah: number; dipesan: number }[] };
type Props = { barang: Barang[]; gudang: { id: string; nama: string }[]; barangAwal?: string };

const JENIS = [
  { nilai: "MASUK", teks: "Masuk", contoh: "Contoh: retur dari pelanggan" },
  { nilai: "KELUAR", teks: "Keluar", contoh: "Contoh: rusak, dipakai sendiri" },
  { nilai: "PINDAH", teks: "Pindah gudang", contoh: "Contoh: menambah stok di gudang lain" },
] as const;

function Perkiraan({ nama, dari, ke, satuan }: { nama: string; dari: number; ke: number; satuan: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-redup">{nama}</span>
      <span className="text-right tabular-nums">
        {ke < 0 ? (
          <span className="font-medium text-merah">Hanya ada {formatAngka(dari)} {satuan}</span>
        ) : (
          <>
            {formatAngka(dari)} menjadi <span className="text-lg font-semibold">{formatAngka(ke)}</span> {satuan}
          </>
        )}
      </span>
    </div>
  );
}

export function FormulirPergerakan({ barang, gudang, barangAwal }: Props) {
  const { hasil, galat, menunggu, atributFormulir } = useFormulir(kirimPergerakan);
  const [jenis, setJenis] = useState<(typeof JENIS)[number]["nilai"]>("MASUK");
  const [barangId, setBarangId] = useState(barangAwal ?? "");
  const [gudangId, setGudangId] = useState(gudang[0]?.id ?? "");
  const [tujuanDipilih, setTujuan] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [jumlahDitinggalkan, setJumlahDitinggalkan] = useState(false);

  const dipilih = barang.find((b) => b.id === barangId);
  const tujuanMungkin = gudang.filter((g) => g.id !== gudangId);
  const tujuanId = tujuanMungkin.find((g) => g.id === tujuanDipilih)?.id ?? tujuanMungkin[0]?.id ?? "";
  const saldo = (id: string) => dipilih?.saldo.find((s) => s.gudangId === id) ?? { jumlah: 0, dipesan: 0 };
  const namaGudang = (id: string) => gudang.find((g) => g.id === id)?.nama ?? "";
  const n = /^\d{1,7}$/.test(jumlah.trim()) ? Number(jumlah) : 0;
  const bebas = saldo(gudangId).jumlah - saldo(gudangId).dipesan;
  const satuan = dipilih?.satuan ?? "";

  let galatJumlah = galat("jumlah");
  if (!galatJumlah && jumlahDitinggalkan && jumlah.trim()) {
    if (n === 0) galatJumlah = "Isi bilangan bulat, minimal 1.";
    else if (dipilih && jenis !== "MASUK" && n > bebas) galatJumlah = `Yang bisa diambil hanya ${formatAngka(bebas)} ${satuan}.`;
  }
  const kategori = [...new Set(barang.map((b) => b.kategori))];

  return (
    <form {...atributFormulir} className="max-w-xl space-y-5">
      <fieldset>
        <legend className="mb-1 font-medium">Jenis</legend>
        <div className="grid grid-cols-3 gap-1 rounded-md border border-tepi bg-white p-1">
          {JENIS.map((j) => (
            <label key={j.nilai} className="flex min-h-11 cursor-pointer items-center justify-center rounded px-2 text-center leading-tight hover:bg-dasar has-checked:bg-biru has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-biru">
              <input type="radio" name="jenis" value={j.nilai} checked={jenis === j.nilai} onChange={() => setJenis(j.nilai)} className="sr-only" />
              {j.teks}
            </label>
          ))}
        </div>
      </fieldset>

      <Pilihan nama="barangId" label="Barang" value={barangId} onChange={(e) => setBarangId(e.target.value)} galat={galat("barangId")}>
        <option value="" disabled>Pilih barang</option>
        {kategori.map((k) => (
          <optgroup key={k} label={k}>
            {barang.filter((b) => b.kategori === k).map((b) => <option key={b.id} value={b.id}>{b.nama} ({b.kode})</option>)}
          </optgroup>
        ))}
      </Pilihan>

      <div className="grid gap-5 sm:grid-cols-2">
        <Pilihan nama="gudangId" label={jenis === "PINDAH" ? "Dari gudang" : "Gudang"} value={gudangId} onChange={(e) => setGudangId(e.target.value)} galat={galat("gudangId")}>
          {gudang.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
        </Pilihan>
        {jenis === "PINDAH" && (
          <Pilihan nama="gudangTujuanId" label="Ke gudang" value={tujuanId} onChange={(e) => setTujuan(e.target.value)} galat={galat("gudangTujuanId")}>
            {tujuanMungkin.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
          </Pilihan>
        )}
      </div>

      <Isian
        nama="jumlah"
        label={satuan ? `Jumlah (${satuan})` : "Jumlah"}
        inputMode="numeric"
        autoComplete="off"
        value={jumlah}
        onChange={(e) => {
          setJumlah(e.target.value);
          setJumlahDitinggalkan(false);
        }}
        onBlur={() => setJumlahDitinggalkan(true)}
        galat={galatJumlah}
        className="max-w-40 text-right text-lg tabular-nums"
      />
      <Isian nama="catatan" label="Alasan" autoComplete="off" petunjuk={JENIS.find((j) => j.nilai === jenis)?.contoh} galat={galat("catatan")} />

      {dipilih && (
        <div aria-live="polite" className="kotak space-y-2 px-4 py-3">
          <p className="font-medium">Stok setelah dicatat</p>
          <Perkiraan nama={namaGudang(gudangId)} dari={saldo(gudangId).jumlah} ke={saldo(gudangId).jumlah + (jenis === "MASUK" ? n : -n)} satuan={satuan} />
          {jenis === "PINDAH" && <Perkiraan nama={namaGudang(tujuanId)} dari={saldo(tujuanId).jumlah} ke={saldo(tujuanId).jumlah + n} satuan={satuan} />}
          {saldo(gudangId).dipesan > 0 && jenis !== "MASUK" && (
            <p className="text-sm text-redup">{formatAngka(saldo(gudangId).dipesan)} {satuan} sudah dipesan pelanggan, jadi yang bisa diambil {formatAngka(bebas)}.</p>
          )}
        </div>
      )}

      {hasil && !hasil.ok && <p role="alert" className="text-merah">{hasil.pesan}</p>}
      <div className="flex flex-wrap gap-3 pt-2">
        <button type="submit" disabled={menunggu} className="tombol-utama">{menunggu ? "Mencatat..." : "Catat pergerakan"}</button>
        <Link href={barangAwal ? `/barang/${barangAwal}` : "/pergerakan"} className="tombol-biasa">Batal</Link>
      </div>
    </form>
  );
}
