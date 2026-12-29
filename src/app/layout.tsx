import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { modeDemo } from "@/server/mode-demo";
import "./globals.css";

const plex = localFont({
  src: [
    { path: "./fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aplikasi stok dan piutang",
  description: "Stok, pembelian, penjualan, dan piutang.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1d3a6e" };

export default function TataLetakUtama({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={plex.variable}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        {modeDemo() && <p className="bg-biru-tua px-4 py-1 text-center text-sm text-white print:hidden">Demo, semua data contoh</p>}
        {children}
      </body>
    </html>
  );
}
