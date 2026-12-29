"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bacaFormulir } from "@/lib/formulir";
import type { HasilAksi } from "@/lib/hasil-aksi";
import type { Pelaku } from "@/server/jalankan";
import { simpanPelanggan, simpanPemasok } from "@/server/mitra";
import { batalkanPenerimaan, setujuiPesananBeli, simpanPesananBeli, terimaBarang, tolakPesananBeli, tutupPesananBeli } from "@/server/pembelian";
import { batalkanPenawaran, batalkanSuratJalan, buatPesanan, periksaStokPesanan, sahkanSuratJalan, simpanPenawaran, tutupPesanan } from "@/server/penjualan";
import { ambilPengguna } from "@/server/sesi";
import { batalkanTagihan, buatTagihan } from "@/server/tagihan";

type Sebelumnya = HasilAksi | null;

/** Hak akses diperiksa di dalam setiap fungsi server, bukan di sini. */
async function teruskan(fungsi: (pelaku: Pelaku | null, masukan: unknown) => Promise<HasilAksi>, formulir: FormData): Promise<HasilAksi> {
  const hasil = await fungsi(await ambilPengguna(), bacaFormulir(formulir));
  if (hasil.ok) revalidatePath("/", "layout");
  if (hasil.ok && hasil.tujuan) redirect(hasil.tujuan);
  return hasil;
}

export async function kirimPenawaran(_: Sebelumnya, f: FormData) { return teruskan(simpanPenawaran, f); }
export async function kirimBatalPenawaran(_: Sebelumnya, f: FormData) { return teruskan(batalkanPenawaran, f); }
export async function kirimPesanan(_: Sebelumnya, f: FormData) { return teruskan(buatPesanan, f); }
export async function kirimPeriksaStok(_: Sebelumnya, f: FormData) { return teruskan(periksaStokPesanan, f); }
export async function kirimTutupPesanan(_: Sebelumnya, f: FormData) { return teruskan(tutupPesanan, f); }
export async function kirimSuratJalan(_: Sebelumnya, f: FormData) { return teruskan(sahkanSuratJalan, f); }
export async function kirimBatalSuratJalan(_: Sebelumnya, f: FormData) { return teruskan(batalkanSuratJalan, f); }
export async function kirimTagihan(_: Sebelumnya, f: FormData) { return teruskan(buatTagihan, f); }
export async function kirimBatalTagihan(_: Sebelumnya, f: FormData) { return teruskan(batalkanTagihan, f); }
export async function kirimPembelian(_: Sebelumnya, f: FormData) { return teruskan(simpanPesananBeli, f); }
export async function kirimSetuju(_: Sebelumnya, f: FormData) { return teruskan(setujuiPesananBeli, f); }
export async function kirimTolak(_: Sebelumnya, f: FormData) { return teruskan(tolakPesananBeli, f); }
export async function kirimTutupPembelian(_: Sebelumnya, f: FormData) { return teruskan(tutupPesananBeli, f); }
export async function kirimPenerimaan(_: Sebelumnya, f: FormData) { return teruskan(terimaBarang, f); }
export async function kirimBatalPenerimaan(_: Sebelumnya, f: FormData) { return teruskan(batalkanPenerimaan, f); }
export async function kirimPelanggan(_: Sebelumnya, f: FormData) { return teruskan(simpanPelanggan, f); }
export async function kirimPemasok(_: Sebelumnya, f: FormData) { return teruskan(simpanPemasok, f); }
