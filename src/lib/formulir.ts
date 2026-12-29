const POLA_ITEM = /^item\.(\d{1,2})\.([a-zA-Z]+)$/;
const POLA_BIASA = /^[a-zA-Z]+$/;

/** Mengubah isian formulir menjadi objek. Kolom bernama "item.0.jumlah" menjadi isi daftar item. */
export function bacaFormulir(formulir: FormData): Record<string, unknown> {
  const hasil: Record<string, unknown> = {};
  const item: Record<string, string>[] = [];
  for (const [nama, nilai] of formulir) {
    if (typeof nilai !== "string") continue;
    const cocok = POLA_ITEM.exec(nama);
    if (cocok) (item[Number(cocok[1])] ??= {})[cocok[2] as string] = nilai;
    else if (POLA_BIASA.test(nama)) hasil[nama] = nilai;
  }
  if (item.length > 0) hasil.item = Array.from(item, (i) => i ?? {});
  return hasil;
}
