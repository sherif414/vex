import { defineConfig } from "vite-plus"

export default defineConfig({
  defaultPackage: { dev: "./apps/playground", build: "./packages/core" },
  staged: {
    "*": "vp check --fix",
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  fmt: {
    semi: false,
    tabWidth: 2,
    printWidth: 100,
    singleQuote: false,
    trailingComma: "all",
    bracketSpacing: true,
    arrowParens: "always",
    bracketSameLine: false,
    sortPackageJson: false,
    ignorePatterns: [".vitepress", "node_modules"],
    sortImports: true,
    jsdoc: {
      commentLineStrategy: "multiline",
      descriptionWithDot: true,
    },
  },
})
