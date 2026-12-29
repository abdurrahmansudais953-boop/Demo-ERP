import "server-only";

export function modeDemo(): boolean {
  return process.env.DEMO_MODE === "true";
}
