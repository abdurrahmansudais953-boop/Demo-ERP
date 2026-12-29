"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Ikon } from "./ikon";

export type PilihanSaringan = { nama: string; label: string; pilihan: { nilai: string; teks: string }[] };
type Props = { labelCari: string; saringan: PilihanSaringan[] };

const TUNDA_MS = 250;

/** Saringan disimpan di alamat halaman, jadi hasilnya bisa dibagikan dan tombol kembali tetap benar. */
export function Saringan({ labelCari, saringan }: Props) {
  const jalur = usePathname();
  const parameter = useSearchParams();
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  const cari = useRef<HTMLInputElement>(null);
  const tunda = useRef<ReturnType<typeof setTimeout>>(undefined);

  function terapkan(nama: string, nilai: string) {
    const baru = new URLSearchParams(window.location.search);
    if (nilai) baru.set(nama, nilai);
    else baru.delete(nama);
    baru.delete("halaman");
    mulai(() => router.replace(`${jalur}?${baru}`, { scroll: false }));
  }

  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      const sasaran = e.target as HTMLElement;
      if (e.key !== "/" || sasaran.closest("input, select, textarea, dialog")) return;
      e.preventDefault();
      cari.current?.focus();
    }
    window.addEventListener("keydown", tekan);
    return () => {
      window.removeEventListener("keydown", tekan);
      clearTimeout(tunda.current);
    };
  }, []);

  // Menyusul perubahan dari luar, misalnya tombol kembali, tanpa mengganggu orang yang sedang mengetik
  const kata = parameter.get("q") ?? "";
  useEffect(() => {
    const kolom = cari.current;
    if (kolom && kolom !== document.activeElement) kolom.value = kata;
  }, [kata]);

  function hapusSemua() {
    clearTimeout(tunda.current);
    if (cari.current) cari.current.value = "";
    mulai(() => router.replace(jalur, { scroll: false }));
  }

  const adaSaringan = parameter.has("q") || saringan.some((s) => parameter.has(s.nama));

  return (
    <search className="mb-4 grid grid-cols-2 items-end gap-3 md:flex" aria-busy={memuat}>
      <div className="col-span-2 md:w-72">
        <label htmlFor="cari" className="mb-1 block text-sm font-medium">{labelCari}</label>
        <div className="relative">
          <Ikon nama="cari" className="pointer-events-none absolute top-3 left-3 size-5 text-redup" />
          <input
            ref={cari}
            id="cari"
            type="search"
            defaultValue={kata}
            onChange={(e) => {
              const nilai = e.target.value;
              clearTimeout(tunda.current);
              tunda.current = setTimeout(() => terapkan("q", nilai.trim()), TUNDA_MS);
            }}
            className="isian pl-10!"
          />
        </div>
      </div>
      {saringan.map((s, i) => (
        <div key={s.nama} className={`min-w-0 md:w-40 ${i === saringan.length - 1 && i % 2 === 0 ? "col-span-2" : ""}`}>
          <label htmlFor={s.nama} className="mb-1 block text-sm font-medium">{s.label}</label>
          <select id={s.nama} value={parameter.get(s.nama) ?? ""} onChange={(e) => terapkan(s.nama, e.target.value)} className="isian truncate">
            <option value="">Semua</option>
            {s.pilihan.map((p) => (
              <option key={p.nilai} value={p.nilai}>{p.teks}</option>
            ))}
          </select>
        </div>
      ))}
      {adaSaringan && (
        <button type="button" onClick={hapusSemua} className="tombol-biasa col-span-2 whitespace-nowrap md:col-auto">
          Hapus saringan
        </button>
      )}
      <p role="status" className="sr-only">{memuat ? "Memuat hasil" : ""}</p>
    </search>
  );
}
