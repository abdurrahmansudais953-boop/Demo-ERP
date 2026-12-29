export type HasilAksi = {
  ok: boolean;
  pesan: string;
  galat?: Record<string, string>;
  /** Halaman yang dibuka setelah berhasil. */
  tujuan?: string;
};
