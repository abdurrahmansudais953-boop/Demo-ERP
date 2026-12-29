import Link from "next/link";

type Props = { judul: string; keterangan?: React.ReactNode; kembali?: { alamat: string; nama: string }; aksi?: React.ReactNode };

export function KepalaHalaman({ judul, keterangan, kembali, aksi }: Props) {
  return (
    <header className="mb-6">
      {kembali && (
        <Link href={kembali.alamat} className="-mt-2 mb-1 inline-flex min-h-11 items-center text-redup underline decoration-garis underline-offset-4 hover:text-biru hover:decoration-biru">
          Kembali ke {kembali.nama}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold text-balance">{judul}</h1>
          {keterangan && <p className="mt-1 text-redup">{keterangan}</p>}
        </div>
        {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
      </div>
    </header>
  );
}
