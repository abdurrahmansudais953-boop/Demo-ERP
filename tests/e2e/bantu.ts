import { expect, type Page, test as dasar } from "@playwright/test";

/** Setiap tes gagal bila ada galat di console browser. */
export const test = dasar.extend<{ tanpaGalat: void }>({
  tanpaGalat: [
    async ({ page }, pakai) => {
      const galat: string[] = [];
      page.on("console", (m) => m.type() === "error" && galat.push(m.text()));
      page.on("pageerror", (e) => galat.push(e.message));
      await pakai();
      expect(galat).toEqual([]);
    },
    { auto: true },
  ],
});

export async function masukSebagai(page: Page, peran: string) {
  await page.goto("/masuk");
  await page.getByRole("button", { name: new RegExp(`^${peran}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ringkasan" })).toBeVisible();
}

export async function pastikanTidakMelebar(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}

export async function bukaMenu(page: Page) {
  const tombol = page.getByRole("button", { name: "Menu", exact: true });
  if (await tombol.isVisible()) await tombol.click();
}
