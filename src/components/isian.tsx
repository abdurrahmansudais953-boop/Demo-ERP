type Umum = { nama: string; label: string; petunjuk?: string; galat?: string };

function Bingkai({ nama, label, petunjuk, galat, children }: Umum & { children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={nama} className="mb-1 block font-medium">{label}</label>
      {children}
      {petunjuk && <p id={`${nama}-petunjuk`} className="mt-1 text-sm text-redup">{petunjuk}</p>}
      {galat && <p id={`${nama}-galat`} className="mt-1 text-sm text-merah">{galat}</p>}
    </div>
  );
}

function atribut({ nama, petunjuk, galat }: Umum) {
  const penjelas = [petunjuk && `${nama}-petunjuk`, galat && `${nama}-galat`].filter(Boolean).join(" ");
  return { id: nama, name: nama, "aria-invalid": galat ? true : undefined, "aria-describedby": penjelas || undefined };
}

type PropsIsian = Omit<React.ComponentProps<"input">, "name" | "id"> & Umum;

export function Isian({ nama, label, petunjuk, galat, className = "", ...sisa }: PropsIsian) {
  const umum = { nama, label, petunjuk, galat };
  return (
    <Bingkai {...umum}>
      <input {...atribut(umum)} className={`isian ${className}`} {...sisa} />
    </Bingkai>
  );
}

type PropsPilihan = Omit<React.ComponentProps<"select">, "name" | "id"> & Umum;

export function Pilihan({ nama, label, petunjuk, galat, className = "", children, ...sisa }: PropsPilihan) {
  const umum = { nama, label, petunjuk, galat };
  return (
    <Bingkai {...umum}>
      <select {...atribut(umum)} className={`isian ${className}`} {...sisa}>{children}</select>
    </Bingkai>
  );
}
