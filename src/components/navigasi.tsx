"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { keluar } from "@/app/masuk/aksi";

export type Menu = { alamat: string; nama: string };
type Props = { menu: Menu[]; usaha: string; nama: string; peran: string };

function IsiNavigasi({ menu, nama, peran, saatPindah }: Omit<Props, "usaha"> & { saatPindah?: () => void }) {
  const jalur = usePathname();
  return (
    <>
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto p-3">
        <ul className="space-y-1">
          {menu.map(({ alamat, nama: teks }) => {
            const aktif = alamat === "/" ? jalur === "/" : jalur.startsWith(alamat);
            return (
              <li key={alamat}>
                <Link
                  href={alamat}
                  onClick={saatPindah}
                  aria-current={aktif ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-md px-3 hover:bg-dasar aria-[current=page]:bg-biru-muda aria-[current=page]:font-semibold aria-[current=page]:text-biru"
                >
                  {teks}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-garis p-4">
        <p className="font-medium">{nama}</p>
        <p className="text-sm text-redup">{peran}</p>
        <form action={keluar} className="mt-3">
          <button type="submit" className="tombol-biasa w-full">Keluar</button>
        </form>
      </div>
    </>
  );
}

export function Navigasi({ usaha, ...props }: Props) {
  const laci = useRef<HTMLDialogElement>(null);
  const tutup = () => laci.current?.close();
  return (
    <>
      <header className="flex items-center justify-between border-b border-garis bg-white px-4 py-2 lg:hidden print:hidden">
        <p className="font-semibold text-biru">{usaha}</p>
        <button type="button" onClick={() => laci.current?.showModal()} className="tombol-biasa">Menu</button>
      </header>
      <dialog
        ref={laci}
        aria-label="Menu"
        onClick={(e) => e.target === laci.current && tutup()}
        className="m-0 ml-auto h-dvh max-h-none w-72 max-w-[85vw] bg-white backdrop:bg-black/40 lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex justify-end border-b border-garis px-4 py-2">
            <button type="button" onClick={tutup} className="tombol-biasa">Tutup</button>
          </div>
          <IsiNavigasi {...props} saatPindah={tutup} />
        </div>
      </dialog>
      <aside className="hidden w-60 shrink-0 border-r border-garis bg-white lg:block print:hidden">
        {/* Dikurangi tinggi pita demo supaya tombol Keluar selalu terlihat */}
        <div className="sticky top-0 flex h-[calc(100dvh-1.75rem)] flex-col">
        <p className="px-6 pt-6 pb-2 font-semibold text-biru">{usaha}</p>
        <IsiNavigasi {...props} />
        </div>
      </aside>
    </>
  );
}
