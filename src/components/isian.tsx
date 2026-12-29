type Props = Omit<React.ComponentProps<"input">, "name" | "id"> & {
  nama: string;
  label: string;
  petunjuk?: string;
  galat?: string;
};

export function Isian({ nama, label, petunjuk, galat, className = "", ...sisa }: Props) {
  const idPetunjuk = petunjuk ? `${nama}-petunjuk` : undefined;
  const idGalat = galat ? `${nama}-galat` : undefined;
  return (
    <div>
      <label htmlFor={nama} className="mb-1 block font-medium">{label}</label>
      <input
        id={nama}
        name={nama}
        aria-invalid={galat ? true : undefined}
        aria-describedby={[idPetunjuk, idGalat].filter(Boolean).join(" ") || undefined}
        className={`isian ${className}`}
        {...sisa}
      />
      {petunjuk && <p id={idPetunjuk} className="mt-1 text-sm text-redup">{petunjuk}</p>}
      {galat && <p id={idGalat} className="mt-1 text-sm text-merah">{galat}</p>}
    </div>
  );
}
