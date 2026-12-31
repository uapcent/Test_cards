import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";

// Only what is likely to be a mistake; how code looks is not checked. `npm run lint`
export default [
  { ignores: ["dist/", "figures-3d/", "docs/", "openspec/", ".claude/", "source_images/", "assets/"] },
  js.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: "off" },
    // an argument may be there for those after it, and { left, ...rest } to leave one out
    rules: { "no-unused-vars": ["error", { args: "none", ignoreRestSiblings: true }] }
  },
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: { 
      // those in capitals are put in by vite.config.js
      globals: { ...globals.browser, __FULL_ARTS__: "readonly", __THEME_ART__: "readonly", __SET_IMAGES__: "readonly" },
      parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "react-hooks": hooks },
    rules: { "react-hooks/rules-of-hooks": "error" }
  },
  { files: ["scripts/**/*.js", "tests/**/*.js", "*.config.js"], languageOptions: { globals: globals.node } }
];
