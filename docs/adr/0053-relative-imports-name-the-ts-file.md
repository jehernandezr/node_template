# 0053. Relative imports name the `.ts` file

- Status: Accepted
- Date: 2026-12-06
- Related: [ADR 0019](0019-ci-and-toolchain.md), [ADR 0051](0051-service-and-module-layout.md)

## Context

The backend uses ESM with `module: nodenext`, so a relative import named the file the compiler would emit: `import { Task } from './task.js'` for `task.ts`. Nothing emits JavaScript (every project has `noEmit`; esbuild bundles the apps and SWC runs Jest), so the `.js` names a file that never exists. The pipeline scripts in `backend/infra` already run on Node 24 by stripping types and import `.ts` files.

## Decision

- A relative import names its `.ts` file: `import { TaskRepository } from '../ports/task.repository.ts'`. This covers static imports, re-exports, `import()`, `require` and `jest.mock`.
- `backend/tsconfig.base.json` sets `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` (TypeScript 5.7 or later), so a project that emits one day rewrites `.ts` to `.js` in its output.
- The ESLint guard `guards/relative-import-ts-extension` rejects a relative import that ends in `.js` or has no extension. The module generator and its templates write `.ts`.

## Alternatives

- Extensionless imports with `moduleResolution: bundler`: rejected, because Node ESM does not resolve them without a bundler, and the infra scripts and entry points run on Node directly.
- Keep `.js`: rejected, because it names a file that does not exist and differs from the infra scripts.

## Consequences

- The migration rewrote every relative `.js` specifier to `.ts` with a script; package imports do not change.
- esbuild, SWC and the Nx Jest resolver resolve `.ts` specifiers as written.
