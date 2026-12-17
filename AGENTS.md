# AGENTS.md

## Project Overview

Vex UI (`vex-ui`) is a Vue 3 component library. It is a **pnpm workspace monorepo** with the following packages:

| Package        | Path              | Description                                                                   |
| -------------- | ----------------- | ----------------------------------------------------------------------------- |
| `@vex-ui/core` | `packages/core`   | The component library — all components, composables, and utilities live here. |
| `playground`   | `apps/playground` | A Vue app used to develop and test components interactively.                  |

## Tooling — Vite Plus (`vp`)

This project uses **Vite Plus** (`vite-plus`) as its build toolchain. The `vp` CLI is a drop-in replacement for `vite` that also provides linting and formatting. Always use `vp` instead of calling `vite`, `eslint`, or `prettier` directly.

### Common commands

Run all commands from the **workspace root** unless noted otherwise.

```sh
# Install dependencies
vp install

# Start the playground dev server
vp dev

# Build the core library
vp build

# Lint (oxlint-based, with auto-fix)
vp lint --fix

# Format code
vp fmt

# Lint + format + type-check in one shot
vp check          # add --fix with: vp check --fix

# Run tests (vitest, configured in packages/core/vite.config.ts)
vp test
```

The root `vite.config.ts` sets `defaultPackage` so that `vp dev` and `vp build` automatically target the right package without needing `-C`. Root `package.json` scripts provide the same convenience for `test` and `check`:

| Command    | Targets                       |
| ---------- | ----------------------------- |
| `vp dev`   | `apps/playground`             |
| `vp build` | `packages/core`               |
| `vp test`  | `packages/core`               |
| `vp check` | workspace root (all packages) |

To target a different package, use `-C`: e.g. `vp -C apps/playground test`.

### Full `vp` command reference

| Command                | Description                              |
| ---------------------- | ---------------------------------------- |
| `vp dev`               | Run the Vite dev server                  |
| `vp build`             | Build for production                     |
| `vp test`              | Run Vitest tests                         |
| `vp lint`              | Lint code (oxlint)                       |
| `vp fmt` / `vp format` | Format code                              |
| `vp check`             | Run format + lint + type checks together |
| `vp preview`           | Preview a production build               |
| `vp pack`              | Build a library package                  |
| `vp config`            | Configure hooks and agent integration    |
| `vp staged`            | Run linters on git-staged files          |
| `vp install`           | Install dependencies (or add packages)   |

## Codebase Structure

```
packages/core/src/
├── components/       # All UI components, one folder per component
│   ├── accordion/
│   ├── alert/
│   ├── autocomplete/
│   ├── avatar/
│   ├── checkbox/
│   ├── chip/
│   ├── combobox/
│   ├── dialog/
│   ├── dropdown/
│   ├── menu/
│   ├── notification/
│   ├── primitive/    # Base Primitive component (render-as-child pattern)
│   ├── progress/
│   ├── radio/
│   ├── switch/
│   ├── tab/
│   ├── toast/
│   ├── tooltip/
│   ├── Description/
│   ├── Field/
│   ├── Label/
│   └── floating/
├── composables/      # Shared Vue composables (focus-trap, roving-focus, dismissible-layer, etc.)
├── transitions/      # Shared transition components
├── config.ts         # Global config / provide-inject keys
├── icons.ts          # Icon re-exports (lucide-vue-next)
├── types.ts          # Shared TypeScript types
├── utils.ts          # Shared utility functions
└── index.ts          # Public API barrel export
```

### Conventions

- **Component pattern**: each component lives in its own folder under `components/` with an `index.ts` barrel, a main `.vue` SFC, and optionally sub-components and a `__tests__/` directory.
- **Tests**: unit tests use **Vitest** with `happy-dom` and are co-located with their component (`__tests__/*.test.ts`). Run them with `vp test`.
- **Styling**: components use scoped SCSS (`.scss` files alongside components) — no global CSS framework.
- **TypeScript**: strict mode is enabled. The project uses `verbatimModuleSyntax`, so always use `import type` for type-only imports.

## Configuration Files

| File                             | Purpose                                                                                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `vite.config.ts` (root)          | Workspace-level Vite Plus config — lint rules, formatting options, and git hooks.                        |
| `packages/core/vite.config.ts`   | Core library build config (lib mode) and Vitest test config.                                             |
| `apps/playground/vite.config.ts` | Playground app Vite config.                                                                              |
| `pnpm-workspace.yaml`            | Defines workspace packages and the shared `catalog:` version pins for `vite`, `vitest`, and `vite-plus`. |
| `tsconfig.json` (root)           | Base TypeScript compiler options shared across the repo.                                                 |
