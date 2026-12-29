import { describe, expect, it } from "vitest";
import { bacaFormulir } from "@/lib/formulir";

describe("bacaFormulir", () => {
  it("menyusun baris item dan mengabaikan nama yang tidak dikenal", () => {
    const f = new FormData();
    for (const [k, v] of [["catatan", "a"], ["item.0.jumlah", "2"], ["item.0.id", "x"], ["item.2.jumlah", "3"], ["__proto__", "z"], ["$ACTION_ID", "z"], ["item.100.id", "z"]] as const) f.append(k, v);
    expect(bacaFormulir(f)).toEqual({ catatan: "a", item: [{ jumlah: "2", id: "x" }, {}, { jumlah: "3" }] });
  });
});
