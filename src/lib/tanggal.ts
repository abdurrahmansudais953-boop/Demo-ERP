const ZONA = "Asia/Jakarta";
const SELISIH_WIB_MS = 7 * 60 * 60 * 1000;
export const HARI_MS = 24 * 60 * 60 * 1000;

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Tanggal kalender WIB dari sebuah waktu, disimpan sebagai tengah malam UTC (cocok untuk kolom DATE). */
export function tanggalWib(waktu: Date): Date {
  const wib = new Date(waktu.getTime() + SELISIH_WIB_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()));
}

/** Waktu sebenarnya saat tanggal WIB tersebut dimulai (pukul 00.00 WIB). */
export function awalHariWib(waktu: Date): Date {
  return new Date(tanggalWib(waktu).getTime() - SELISIH_WIB_MS);
}

export function awalBulanWib(waktu: Date): Date {
  const t = tanggalWib(waktu);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) - SELISIH_WIB_MS);
}

export function tambahHari(tanggal: Date, hari: number): Date {
  return new Date(tanggal.getTime() + hari * HARI_MS);
}

export function selisihHari(dari: Date, sampai: Date): number {
  return Math.round((sampai.getTime() - dari.getTime()) / HARI_MS);
}

/** Untuk kolom DATE: "28 Des 2026" tanpa pergeseran zona waktu. */
export function formatTanggalKalender(tanggal: Date): string {
  return `${tanggal.getUTCDate()} ${BULAN[tanggal.getUTCMonth()]} ${tanggal.getUTCFullYear()}`;
}

/** Untuk kolom waktu: "28 Des 2026" menurut WIB. */
export function formatTanggal(waktu: Date): string {
  return formatTanggalKalender(tanggalWib(waktu));
}

export function formatJam(waktu: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(waktu)
    .replace(":", ".");
}

export function formatWaktu(waktu: Date): string {
  return `${formatTanggal(waktu)}, ${formatJam(waktu)} WIB`;
}
