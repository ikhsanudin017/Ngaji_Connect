import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Full document navigation intentionally clears client state on authentication changes.
      "@next/next/no-location-assign-relative-destination": "off",
      // React Compiler is not enabled; RHF and TanStack Table manage their own state.
      "react-hooks/incompatible-library": "off",
    },
  },
  globalIgnores([
    ".next/**",
    ".next-demo/**",
    ".agents/**",
    ".codex/**",
    "drizzle/**",
    ".local/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
]);
