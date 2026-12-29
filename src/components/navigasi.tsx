"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { keluar } from "@/app/masuk/aksi";
import { Ikon, type NamaIkon } from "./ikon";

export type Menu = { alamat: string; nama: string; ikon: NamaIkon; /** Tampil di bilah bawah HP. */ utama?: boolean };
export type KelompokMenu = { judul?: string; isi: Menu[] };
type Props = { menu: KelompokMenu[]; usaha: string; nama: string; peran: string };

function useAktif() {
  const jalur = usePathname();
  return (alamat: string) => (alamat === "/" ? jalur === "/" : jalur === alamat || jalur.startsWith(`${alamat}/`));
}

function DaftarMenu({ menu, saatPindah }: { menu: KelompokMenu[]; saatPindah?: () => void }) {
  const aktif = useAktif();
  return (
    <nav aria-label="Menu utama" className="flex-1 space-y-6 overflow-y-auto p-3 lg:space-y-3 lg:pt-0">
      {menu.map(({ judul, isi }) => (
        <div key={judul ?? "utama"}>
          {judul && <p className="mb-1 px-3 text-sm lg:mb-0.5 text-redup">{judul}</p>}
          <ul className="space-y-1 lg:space-y-0">
            {isi.map(({ alamat, nama, ikon }) => (
              <li key={alamat}>
                <Link
                  href={alamat}
                  onClick={saatPindah}
                  aria-current={aktif(alamat) ? "page" : undefined}
                  className="flex min-h-11 items-center gap-3 rounded-md px-3 text-teks lg:min-h-9 transition-colors hover:bg-dasar aria-[current=page]:bg-biru-muda aria-[current=page]:font-semibold aria-[current=page]:text-biru"
                >
                  <Ikon nama={ikon} />
                  {nama}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Akun({ nama, peran }: { nama: string; peran: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-garis px-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{nama}</p>
        <p className="text-sm text-redup">{peran}</p>
      </div>
      <form action={keluar}>
        <button type="submit" className="tombol-biasa px-3!">Keluar</button>
      </form>
    </div>
  );
}

export function Navigasi({ menu, usaha, nama, peran }: Props) {
  const laci = useRef<HTMLDialogElement>(null);
  const aktif = useAktif();
  const tutup = () => laci.current?.close();
  const gayaBilah = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs text-redup aria-[current=page]:font-semibold aria-[current=page]:text-biru";
  return (
    <>
      <header className="flex items-center justify-between border-b border-garis bg-white px-4 py-3 lg:hidden print:hidden">
        <p className="truncate font-semibold text-biru">{usaha}</p>
        <p className="text-sm text-redup">{peran}</p>
      </header>

      <nav aria-label="Menu cepat" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-garis bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        {menu.flatMap((k) => k.isi).filter((m) => m.utama).map((m) => (
          <Link key={m.alamat} href={m.alamat} aria-current={aktif(m.alamat) ? "page" : undefined} className={gayaBilah}>
            <Ikon nama={m.ikon} />
            {m.nama}
          </Link>
        ))}
        <button type="button" onClick={() => laci.current?.showModal()} aria-haspopup="dialog" className={gayaBilah}>
          <Ikon nama="menu" />
          Menu
        </button>
      </nav>
      <dialog
        ref={laci}
        aria-label="Menu"
        onClick={(e) => e.target === laci.current && tutup()}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="flex max-h-[80dvh] flex-col">
          <div className="flex items-center justify-between border-b border-garis py-2 pr-2 pl-6">
            <p className="font-semibold">Menu</p>
            <button type="button" onClick={tutup} className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-medium hover:bg-dasar">
              <Ikon nama="tutup" />
              Tutup
            </button>
          </div>
          <DaftarMenu menu={menu} saatPindah={tutup} />
          <Akun nama={nama} peran={peran} />
        </div>
      </dialog>

      <aside className="hidden w-60 shrink-0 border-r border-garis bg-white lg:block print:hidden">
        {/* Dikurangi tinggi pita demo supaya tombol Keluar selalu terlihat */}
        <div className="sticky top-0 flex h-[calc(100dvh-1.75rem)] flex-col">
          <p className="px-6 pt-5 pb-3 font-semibold text-biru">{usaha}</p>
          <DaftarMenu menu={menu} />
          <Akun nama={nama} peran={peran} />
        </div>
      </aside>
    </>
  );
}
