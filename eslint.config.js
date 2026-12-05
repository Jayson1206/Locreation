import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config(
  {
    ignores: [
      "dist/**",
      "public/vendor/**",
      ".private/**",
      "test-results/**",
      "node_modules/**",
      ".superpowers/**",
      ".impeccable/**",
      "supabase/functions/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        URL: "readonly",
        setTimeout: "readonly",
        window: "readonly",
        document: "readonly",
        fetch: "readonly",
        Blob: "readonly",
        File: "readonly",
        crypto: "readonly",
        localStorage: "readonly",
        sessionStorage: "readonly",
        AbortController: "readonly",
        navigator: "readonly",
        HTMLInputElement: "readonly",
        HTMLImageElement: "readonly",
        Request: "readonly",
        Response: "readonly",
        Headers: "readonly",
        FormData: "readonly",
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
);
