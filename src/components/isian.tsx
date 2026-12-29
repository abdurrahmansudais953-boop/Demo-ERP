type Umum = {
  nama: string;
  label: string;
  petunjuk?: string;
  galat?: string;
  /** Diisi bila satu halaman punya beberapa kolom dengan nama yang sama. */
  id?: string;
  /** Di layar lebar labelnya sudah diwakili judul kolom. */
  labelHanyaHp?: boolean;
};

function Bingkai({ nama, id = nama, label, petunjuk, galat, labelHanyaHp, children }: Umum & { children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={`mb-1 block font-medium ${labelHanyaHp ? "md:sr-only" : ""}`}>{label}</label>
      {children}
      {petunjuk && <p id={`${id}-petunjuk`} className="mt-1 text-sm text-redup">{petunjuk}</p>}
      {galat && <p id={`${id}-galat`} className="mt-1 text-sm text-merah">{galat}</p>}
    </div>
  );
}

function atribut({ nama, id = nama, petunjuk, galat }: Umum) {
  const penjelas = [petunjuk && `${id}-petunjuk`, galat && `${id}-galat`].filter(Boolean).join(" ");
  return { id, name: nama, "aria-invalid": galat ? true : undefined, "aria-describedby": penjelas || undefined };
}

type PropsIsian = Omit<React.ComponentProps<"input">, "name" | "id"> & Umum;

export function Isian({ nama, id, label, petunjuk, galat, labelHanyaHp, className = "", ...sisa }: PropsIsian) {
  const umum = { nama, id, label, petunjuk, galat, labelHanyaHp };
  return (
    <Bingkai {...umum}>
      <input {...atribut(umum)} className={`isian ${className}`} {...sisa} />
    </Bingkai>
  );
}

type PropsPilihan = Omit<React.ComponentProps<"select">, "name" | "id"> & Umum;

export function Pilihan({ nama, id, label, petunjuk, galat, labelHanyaHp, className = "", children, ...sisa }: PropsPilihan) {
  const umum = { nama, id, label, petunjuk, galat, labelHanyaHp };
  return (
    <Bingkai {...umum}>
      <select {...atribut(umum)} className={`isian ${className}`} {...sisa}>{children}</select>
    </Bingkai>
  );
}
