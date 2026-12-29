import { execFileSync } from "node:child_process";
import { lingkunganTes } from "./lingkungan";

export default function siapkan() {
  execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, ...lingkunganTes() }, stdio: "pipe" });
}
