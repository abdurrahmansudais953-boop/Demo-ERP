"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Isian, Pilihan } from "@/components/isian";
import { useFormulir } from "@/components/use-formulir";
import { formatAngka, formatRupiah } from "@/lib/format";
import type { HasilAksi } from "@/lib/hasil-aksi";
import { hitungTotal } from "@/server/hitung/dokumen";
import { RingkasanUang } from "./rincian";

type Barang = { id: string; kode: string; nama: string; kategori: string; satuan: string; harga: bigint; tersedia: Record<string, number> };
type BarisIsian = { kunci: number; barangId: string; jumlah: string; harga: string };

type Props = {
  aksi: (sebelumnya: HasilAksi | null, formulir: FormData) => Promise<HasilAksi>;
  tersembunyi?: Record<string, string>;
  mitra: { kolom: string; label: string; pilihan: { id: string; nama: string; kota: string }[]; nilai?: string; terkunci?: boolean };
  gudang?: { pilihan: { id: string; nama: string }[]; nilai?: string; label: string };
  berlakuSampai?: string;
  barang: Barang[];
  itemAwal?: { barangId: string; jumlah: number; harga: bigint }[];
  catatan?: string | null;
  pajakBasisPoin: number;
  labelHarga: string;
  /** Tampilkan stok bebas di gudang terpilih dan peringatkan bila kurang. */
  cekStok?: boolean;
  /** Total di atas angka ini perlu disetujui Pemilik. */
  batasPersetujuan?: bigint;
  tombol: string;
  bisaDraf?: boolean;
  batal: string;
};

const bacaJumlah = (teks: string) => (/^\d{1,6}$/.test(teks.trim()) ? Number(teks) : 0);
const bacaHarga = (teks: string) => (/^[\d.]{1,14}$/.test(teks.trim()) ? BigInt(teks.replaceAll(".", "") || "0") : 0n);
const tulisHarga = (nilai: bigint) => formatRupiah(nilai).slice(2);

export function FormulirDokumen(p: Props) {
  const { hasil, galat, lupakanGalat, menunggu, atributFormulir } = useFormulir(p.aksi);
  const hitungKunci = useRef(p.itemAwal?.length ?? 1);
  const daftar = useRef<HTMLUListElement>(null);
  const [baris, setBaris] = useState<BarisIsian[]>(
    () => p.itemAwal?.map((i, kunci) => ({ kunci, barangId: i.barangId, jumlah: String(i.jumlah), harga: tulisHarga(i.harga) })) ?? [{ kunci: 0, barangId: "", jumlah: "1", harga: "" }],
  );
  const [gudangId, setGudangId] = useState(p.gudang?.nilai ?? p.gudang?.pilihan[0]?.id ?? "");
  const kategori = [...new Set(p.barang.map((b) => b.kategori))];
  const cariBarang = (id: string) => p.barang.find((b) => b.id === id);
  const uang = hitungTotal(baris.map((b) => ({ jumlah: bacaJumlah(b.jumlah), harga: bacaHarga(b.harga) })), p.pajakBasisPoin);
  const mitraTerpilih = p.mitra.pilihan.find((m) => m.id === p.mitra.nilai);

  const ubah = (kunci: number, isi: Partial<BarisIsian>) => setBaris((lama) => lama.map((b) => (b.kunci === kunci ? { ...b, ...isi } : b)));
  const fokusBaris = (ke: number) => requestAnimationFrame(() => daftar.current?.querySelectorAll<HTMLSelectElement>("select")[ke]?.focus());

  function tambah() {
    const kunci = hitungKunci.current++;
    setBaris((lama) => [...lama, { kunci, barangId: "", jumlah: "1", harga: "" }]);
    fokusBaris(baris.length);
  }

  function hapus(kunci: number, ke: number) {
    lupakanGalat();
    setBaris((lama) => lama.filter((b) => b.kunci !== kunci));
    fokusBaris(Math.max(ke - 1, 0));
  }

  function keteranganStok(b: BarisIsian) {
    const barang = cariBarang(b.barangId);
    if (!p.cekStok || !barang) return null;
    const ada = barang.tersedia[gudangId] ?? 0;
    const kurang = bacaJumlah(b.jumlah) - ada;
    return kurang > 0 ? (
      <p className="mt-1 text-sm text-merah">Tersedia {formatAngka(ada)} {barang.satuan}, kurang {formatAngka(kurang)}. Pesanan akan ditahan.</p>
    ) : (
      <p className="mt-1 text-sm text-redup">Tersedia {formatAngka(ada)} {barang.satuan}</p>
    );
  }

  const susunan = "md:grid-cols-[minmax(0,1fr)_6rem_9rem_8rem_5.5rem]";
  return (
    <form {...atributFormulir} className="max-w-4xl space-y-6">
      {Object.entries(p.tersembunyi ?? {}).map(([nama, nilai]) => <input key={nama} type="hidden" name={nama} value={nilai} />)}

      <div className="grid gap-5 sm:grid-cols-2">
        {p.mitra.terkunci && mitraTerpilih ? (
          <div>
            <p className="mb-1 font-medium">{p.mitra.label}</p>
            <p className="flex min-h-11 items-center">{mitraTerpilih.nama}, {mitraTerpilih.kota}</p>
            <input type="hidden" name={p.mitra.kolom} value={mitraTerpilih.id} />
          </div>
        ) : (
          <Pilihan nama={p.mitra.kolom} label={p.mitra.label} defaultValue={p.mitra.nilai ?? ""} galat={galat(p.mitra.kolom)}>
            <option value="" disabled>Pilih {p.mitra.label.toLowerCase()}</option>
            {p.mitra.pilihan.map((m) => <option key={m.id} value={m.id}>{m.nama}, {m.kota}</option>)}
          </Pilihan>
        )}
        {p.gudang && (
          <Pilihan nama="gudangId" label={p.gudang.label} value={gudangId} onChange={(e) => setGudangId(e.target.value)} galat={galat("gudangId")}>
            {p.gudang.pilihan.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
          </Pilihan>
        )}
        {p.berlakuSampai && <Isian nama="berlakuSampai" label="Berlaku sampai" type="date" defaultValue={p.berlakuSampai} galat={galat("berlakuSampai")} />}
      </div>

      <section aria-labelledby="judul-barang">
        <h2 id="judul-barang" className="mb-2 text-lg font-semibold">Barang</h2>
        <div className="kotak">
          <div aria-hidden="true" className={`hidden gap-3 border-b border-garis px-4 py-2.5 text-sm font-medium text-redup md:grid ${susunan}`}>
            <span>Barang</span>
            <span className="text-right">Jumlah</span>
            <span className="text-right">{p.labelHarga}</span>
            <span className="text-right">Nilai</span>
          </div>
          <ul ref={daftar} className="divide-y divide-garis">
            {baris.map((b, i) => (
              <li key={b.kunci} role="group" aria-label={`Baris ${i + 1}`} className={`grid grid-cols-6 items-start gap-3 px-4 py-4 md:py-3 ${susunan}`}>
                <div className="col-span-6 min-w-0 md:col-span-1">
                  <Pilihan
                    nama={`item.${i}.barangId`}
                    label="Barang"
                    labelHanyaHp
                    value={b.barangId}
                    onChange={(e) => ubah(b.kunci, { barangId: e.target.value, harga: tulisHarga(cariBarang(e.target.value)?.harga ?? 0n) })}
                    galat={galat(`item.${i}.barangId`)}
                    className="truncate"
                  >
                    <option value="" disabled>Pilih barang</option>
                    {kategori.map((k) => (
                      <optgroup key={k} label={k}>
                        {p.barang.filter((x) => x.kategori === k).map((x) => <option key={x.id} value={x.id}>{x.nama} ({x.kode})</option>)}
                      </optgroup>
                    ))}
                  </Pilihan>
                  {keteranganStok(b)}
                </div>
                <div className="col-span-2 md:col-span-1">
                  <Isian nama={`item.${i}.jumlah`} label="Jumlah" labelHanyaHp inputMode="numeric" autoComplete="off" value={b.jumlah} onChange={(e) => ubah(b.kunci, { jumlah: e.target.value })} galat={galat(`item.${i}.jumlah`)} className="text-right tabular-nums" />
                </div>
                <div className="col-span-4 md:col-span-1">
                  <Isian
                    nama={`item.${i}.harga`}
                    label={p.labelHarga}
                    labelHanyaHp
                    inputMode="numeric"
                    autoComplete="off"
                    value={b.harga}
                    onChange={(e) => ubah(b.kunci, { harga: e.target.value })}
                    onBlur={() => /^\d{4,10}$/.test(b.harga.trim()) && ubah(b.kunci, { harga: tulisHarga(BigInt(b.harga.trim())) })}
                    galat={galat(`item.${i}.harga`)}
                    className="text-right tabular-nums"
                  />
                </div>
                <p className="col-span-4 flex min-h-11 items-center gap-2 tabular-nums md:col-span-1 md:justify-end">
                  <span className="text-redup md:sr-only">Nilai</span>
                  {formatRupiah(BigInt(bacaJumlah(b.jumlah)) * bacaHarga(b.harga))}
                </p>
                {baris.length > 1 && (
                  <button type="button" onClick={() => hapus(b.kunci, i)} className="tombol-biasa col-span-2 md:col-span-1">
                    Hapus<span className="sr-only"> baris {i + 1}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="border-t border-garis px-4 py-3">
            <button type="button" onClick={tambah} className="tombol-biasa max-md:w-full">Tambah barang lain</button>
          </div>
        </div>
        {galat("item") && <p className="mt-2 text-merah">{galat("item")}</p>}
        <div aria-live="polite">
          <RingkasanUang {...uang} pajakBasisPoin={p.pajakBasisPoin} />
          {p.batasPersetujuan !== undefined && uang.total > p.batasPersetujuan && (
            <p className="mt-3 px-4 text-right text-redup">Di atas {formatRupiah(p.batasPersetujuan)}, jadi menunggu persetujuan Pemilik dulu.</p>
          )}
        </div>
      </section>

      <Isian nama="catatan" label="Catatan (boleh kosong)" autoComplete="off" defaultValue={p.catatan ?? ""} galat={galat("catatan")} />

      {hasil && !hasil.ok && <p role="alert" className="text-merah">{hasil.pesan}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="tindakan" value="ajukan" disabled={menunggu} className="tombol-utama">{menunggu ? "Menyimpan..." : p.tombol}</button>
        {p.bisaDraf && <button type="submit" name="tindakan" value="draf" disabled={menunggu} className="tombol-biasa">Simpan sebagai draf</button>}
        <Link href={p.batal} className="tombol-biasa">Batal</Link>
      </div>
    </form>
  );
}
