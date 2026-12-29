export function Kosong({ judul, children, aksi }: { judul: string; children: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <div className="max-w-md">
      <p className="font-semibold">{judul}</p>
      <p className="mt-1 text-redup">{children}</p>
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  );
}
