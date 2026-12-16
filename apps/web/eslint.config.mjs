import next from "eslint-config-next";

const config = [
  ...next,
  { ignores: ["src/components/vendor/**", ".next/**", "node_modules/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
];

export default config;
