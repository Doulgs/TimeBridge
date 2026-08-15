import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  {
    ignores: [".electron/**", "coverage/**", "dist/**", "node_modules/**", "out/**", "renderer/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["electron/**/*.ts"],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      "no-undef": "off",
    },
  },
  prettier,
);
