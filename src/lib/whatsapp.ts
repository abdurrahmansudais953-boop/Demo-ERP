/** Hanya membuka WhatsApp dengan pesan terisi. Pengirimannya tetap ditekan orangnya sendiri. */
export function tautanWhatsapp(telepon: string, teks: string): string {
  const angka = telepon.replace(/\D/g, "").replace(/^0/, "62");
  return `https://wa.me/${angka}?text=${encodeURIComponent(teks)}`;
}
