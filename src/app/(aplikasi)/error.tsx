"use client";

import { GagalMemuat } from "@/components/gagal-memuat";

export default function Gagal({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <GagalMemuat galat={error} cobaLagi={retry} />;
}
