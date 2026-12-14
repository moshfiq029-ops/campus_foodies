import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/**", "node_modules/**"] },

  js.configs.recommended,

  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.es2021 },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    settings: { react: { version: "detect" } },
    plugins: { react, "react-hooks": reactHooks },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat["jsx-runtime"].rules,
      ...reactHooks.configs.recommended.rules,

      // React 19 + the automatic JSX runtime: prop types are not used here.
      "react/prop-types": "off",

      // Anything left unused is dead weight in a page component.
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],

      // Every data page follows the same "load on mount / on filter change"
      // pattern, where the loader flips `loading` before awaiting. That is a
      // deliberate choice (it drives the skeleton states), so this rule is
      // surfaced as a warning instead of failing `npm run lint`.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
];
