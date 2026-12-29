"use client";

import { useState } from "react";
import { formatAngka } from "@/lib/format";

/** Titik yang ditunjuk lewat tetikus, sentuhan, atau tombol panah. */
function useTitik(banyak: number) {
  const [aktif, setAktif] = useState<number | null>(null);
  const batasi = (i: number) => Math.max(0, Math.min(banyak - 1, i));
  return {
    aktif,
    atribut: {
      tabIndex: 0,
      onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
        const { left, width } = e.currentTarget.getBoundingClientRect();
        setAktif(batasi(Math.floor(((e.clientX - left) / width) * banyak)));
      },
      onPointerLeave: () => setAktif(null),
      onBlur: () => setAktif(null),
      onFocus: () => setAktif((a) => a ?? banyak - 1),
      onKeyDown: (e: React.KeyboardEvent) => {
        const geser = { ArrowLeft: -1, ArrowRight: 1, Home: -banyak, End: banyak }[e.key];
        if (geser === undefined) return;
        e.preventDefault();
        setAktif((a) => batasi((a ?? banyak - 1) + geser));
      },
    },
  };
}

function skalaBulat(maks: number): number {
  if (maks <= 0) return 1;
  const pangkat = 10 ** Math.floor(Math.log10(maks));
  return ([1, 2, 2.5, 4, 5, 10].find((k) => k * pangkat >= maks) ?? 10) * pangkat;
}

function Keterangan({ posisi, judul, isi }: { posisi: number; judul: string; isi: string }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-md bg-teks px-3 py-1.5 text-sm whitespace-nowrap text-white"
      style={posisi > 0.5 ? { right: `${(1 - posisi) * 100}%` } : { left: `${posisi * 100}%` }}
    >
      <span className="block font-semibold tabular-nums">{isi}</span>
      <span className="block">{judul}</span>
    </div>
  );
}

function GarisSkala({ maks, format }: { maks: number; format: (n: number) => string }) {
  return [1, 0.5, 0].map((b) => (
    <div key={b} aria-hidden="true" className="absolute inset-x-0 border-t border-garis" style={{ bottom: `${b * 100}%` }}>
      <span className="absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-redup tabular-nums">{format(maks * b)}</span>
    </div>
  ));
}

export type TitikGrafik = { label: string; nilai: number; teks: string };
type Props = { ringkasan: string; titik: TitikGrafik[] };

/** Garis bertangga: stok hanya berubah saat ada pergerakan, jadi tidak digambar miring. */
export function GrafikStok({ ringkasan, titik, minimum }: Props & { minimum: number }) {
  const { aktif, atribut } = useTitik(titik.length);
  const maks = skalaBulat(Math.max(minimum, ...titik.map((t) => t.nilai)));
  const x = (i: number) => (i / titik.length) * 100;
  const y = (n: number) => 100 - (n / maks) * 100;
  const garis = titik.map((t, i) => `${i ? "" : `M0 ${y(t.nilai)}`}V${y(t.nilai)}H${x(i + 1)}`).join("");
  const terpilih = aktif === null ? undefined : titik[aktif];
  return (
    <figure className="flex flex-1 flex-col">
      <div className="relative mt-3 ml-10 min-h-44 flex-1">
        <GarisSkala maks={maks} format={(n) => formatAngka(Math.round(n * 10) / 10)} />
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <path d={`${garis}V100H0Z`} className="fill-biru/8" />
          <path d={garis} fill="none" className="stroke-biru" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-teks" style={{ top: `${y(minimum)}%` }}>
          <span className={`absolute left-1 rounded bg-white/90 px-1 text-xs font-medium ${minimum / maks > 0.5 ? "top-1" : "bottom-1"}`}>Minimum {formatAngka(minimum)}</span>
        </div>
        {terpilih && aktif !== null && (
          <>
            <div aria-hidden="true" className="absolute inset-y-0 w-px bg-teks" style={{ left: `${x(aktif + 0.5)}%` }} />
            <div aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-biru ring-2 ring-white" style={{ left: `${x(aktif + 0.5)}%`, top: `${y(terpilih.nilai)}%` }} />
            <Keterangan posisi={x(aktif + 0.5) / 100} judul={terpilih.label} isi={terpilih.teks} />
          </>
        )}
        <div role="img" aria-label={ringkasan} className="absolute inset-0 touch-pan-y" {...atribut} />
      </div>
      <SumbuWaktu titik={titik} />
    </figure>
  );
}

/** Batang per hari untuk nilai rupiah; sumbunya ditulis dalam juta. */
export function GrafikRupiahHarian({ ringkasan, titik }: Props) {
  const { aktif, atribut } = useTitik(titik.length);
  const maks = skalaBulat(Math.max(...titik.map((t) => t.nilai)));
  const terpilih = aktif === null ? undefined : titik[aktif];
  const format = (n: number) => (n > 0 ? `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : "0");
  return (
    <figure>
      <div className="relative mt-3 ml-12 h-44">
        <GarisSkala maks={maks} format={format} />
        <div aria-hidden="true" className="absolute inset-0 flex items-end gap-0.5">
          {titik.map((t, i) => (
            <div key={t.label} className={`flex-1 rounded-t-sm ${i === aktif ? "bg-biru-tua" : aktif === null ? "bg-biru" : "bg-biru/60"}`} style={{ height: `${(t.nilai / maks) * 100}%` }} />
          ))}
        </div>
        {terpilih && aktif !== null && <Keterangan posisi={(aktif + 0.5) / titik.length} judul={terpilih.label} isi={terpilih.teks} />}
        <div role="img" aria-label={ringkasan} className="absolute inset-0 touch-pan-y" {...atribut} />
      </div>
      <SumbuWaktu titik={titik} lebar />
    </figure>
  );
}

function SumbuWaktu({ titik, lebar }: { titik: TitikGrafik[]; lebar?: boolean }) {
  return (
    <div aria-hidden="true" className={`mt-2 flex justify-between text-xs text-redup ${lebar ? "ml-12" : "ml-10"}`}>
      <span>{titik[0]?.label}</span>
      <span>{titik[Math.floor(titik.length / 2)]?.label}</span>
      <span>{titik.at(-1)?.label}</span>
    </div>
  );
}
