import vitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "src/generated/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
  ...vitals,
  ...typescript,
];

export default config;
