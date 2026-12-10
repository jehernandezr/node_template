---
name: backend-code
description: 'Cross-cutting backend rules (TypeScript, NestJS): classes and injection, hexagonal, names, comments and review rules. Entry point for the backend-* skills.'
paths:
  - 'backend/**'
---

# Enterprise backend code

When creating files, folders, libraries or apps, load `backend-structure`; when touching modules, controllers or consumers, `backend-nestjs-composition`.

## Skill map

- Folders, aliases, build, file names: `backend-structure`.
- Aggregates, value objects, domain events: `backend-domain`.
- Use cases, NestJS modules, tokens, controllers: `backend-nestjs-composition`.
- Errors, codes, Problem Details: `backend-errors`.
- Entities, repositories, transactions, migrations: `backend-persistence-typeorm`.
- Outbox, consumers, idempotency, queues: `backend-messaging-idempotency`.
- Authentication, authorization, input, secrets: `backend-security`.
- Config, logs, traces, health, shutdown: `backend-observability-config`.
- Tests: `backend-testing`.

## Classes and injection

- All behavior goes in a class with one responsibility. No loose functions calling each other. Example in `references/classes.md`. <!-- id: backend-code.1 -->
- Collaborators through the constructor as `private readonly`, typed with the port. <!-- id: backend-code.2 -->
- Inheritance only for `DomainError`, `AggregateRoot`, `ValueObject` and stable bases such as `TenantIsolatedRepository`. <!-- id: backend-code.3 -->
- No `new` of dependencies in business code: they are wired in the NestJS module (see `backend-nestjs-composition`). <!-- id: backend-code.4 -->
- No singletons, module state or import side effects. <!-- id: backend-code.5 -->
- Exported functions only where `check-structure.mjs` allows them (see `backend-structure`). <!-- id: backend-code.6 -->
- Time and ids are injected (`Clock`, `IdGenerator`). Never `Date.now()`, `new Date()` or `randomUUID()` in business code. <!-- id: backend-code.7 -->

## Hexagonal

- `domain/` and `ports/`: aggregates, value objects, events, errors, domain services, and the ports beside them. They import each other and `@platform/kernel`, never `application/`, `adapters/` or `handlers/`; inside `domain/`, only a `*.service.ts` or `*.policy.ts` imports `ports/`. <!-- id: backend-code.8 -->
- `application/`: flat, one use case per class with `execute` in `<x>.use-case.ts` (reads included) with its `<x>.input.ts`, the facade, and `sagas/<saga>/`. Depends on `domain/` and `ports/`. <!-- id: backend-code.9 -->
- `domain/` holds the business rules, valid without HTTP, a database or other services: aggregates and entities with their invariants and transitions (`task.close(by, now)`), value objects that validate when built and never change, domain errors and the domain events the aggregate emits, and domain services (`*.service.ts`, `*.policy.ts`) for rules across aggregates or that need to look something up, the only domain files that receive a port. No I/O, no transactions and no knowledge of the caller; time and ids come injected or as data. `ports/` says what the core needs from outside, in the domain language (`TaskRepository.findById`, `UserErasures.mark`). <!-- id: backend-code.34 -->
- `application/` orchestrates. A use case (`*.use-case.ts`, one per action, with its `*.input.ts`) takes the input, opens the transaction, loads aggregates through the ports, asks the domain to decide, saves, publishes to the outbox and returns a view. Facades (`*.facade.ts`) serve other modules of the same service; views, cursors and publishers that several use cases share and `sagas/<saga>/` also live here. A use case decides the order and the context (transaction, permissions, tenant, idempotency), never what is allowed. <!-- id: backend-code.35 -->
- Where a rule goes: "is this valid?" or "how does the state change?" belongs in the domain; "in what order, in which transaction, with what data from outside?" belongs in the use case. An `if` on the aggregate's state inside a use case is a rule that belongs in a method of the aggregate. <!-- id: backend-code.36 -->
- HTTP, queues, SQL and providers live in `handlers/` or `adapters/`, never in `domain/` or `application/`. <!-- id: backend-code.37 -->
- `adapters/`: flat implementations of the ports, named with a technology prefix and a role suffix (`typeorm-task.repository.ts`, `ses-email.sender.ts`); only `entities/`, `migrations/` and `__tests__/` as sub-folders. <!-- id: backend-code.10 -->
- `handlers/`: who calls the module, one file each with no sub-folders: `*.controller.ts`, `*.internal.ts`, `*.consumer.ts`, `*.listener.ts`, `*.job.ts` or `*.task.ts`; each calls a use case. The NestJS module is `<module>.module.ts` at the module root. <!-- id: backend-code.11 -->
- A module does not import another module's internals: it uses its facade or its events. <!-- id: backend-code.12 -->
- Ports as abstract classes, small and in the domain language (`UserRepository.findByEmail`, not `findBy(filter: any)`). <!-- id: backend-code.13 -->
- I/O, randomness or general-purpose libraries enter the core only behind a port. <!-- id: backend-code.14 -->

## Names and code

- No abbreviations or empty suffixes (`Manager`, `Helper`, `Util`, `Data`). Details in `references/naming.md`. <!-- id: backend-code.15 -->
- No boolean behavior parameters: two methods or an enum. More than three parameters: a named object. <!-- id: backend-code.16 -->
- Enums for events, errors, permissions, queues, jobs and states. Never loose literals. <!-- id: backend-code.17 -->
- Named numeric constants (`MAX_SIGN_IN_ATTEMPTS`). <!-- id: backend-code.18 -->
- One file, one public class, with a role suffix. No `util.ts`, `types.ts`, `limits.ts`, `model.ts`. <!-- id: backend-code.19 -->
- Error classes end in `Error`. <!-- id: backend-code.20 -->
- An error is never caught to silence it (see `backend-errors`). <!-- id: backend-code.21 -->

## Comments and JSDoc

- No inline comments (`//` or `/* */`). If one seems needed, rename or extract a method. <!-- id: backend-code.22 -->
- JSDoc in English, complete and concise, on every public and port method: summary, `@param`, `@returns`, `@throws` with its code. <!-- id: backend-code.23 -->
- Public class: one JSDoc line with its role. Private methods without JSDoc. <!-- id: backend-code.24 -->
- JSDoc does not narrate implementation or process (plans, waves, task IDs) or repeat the name. <!-- id: backend-code.25 -->
- Exceptions: `// eslint-disable-next-line <rule> -- <reason>`, `// @ts-expect-error <reason>` and generated code (migrations, `export/`). <!-- id: backend-code.26 -->
- `comments/no-inline-comments` and `comments/require-public-jsdoc` (`backend/eslint.comments.mjs`) enforce these rules in `nx lint`. A method that implements or overrides a port member is marked `override` (or implements an `implements` clause member) and is documented on the port. <!-- id: backend-code.27 -->
- JSDoc, identifiers and docs in English. Spanish JSDoc in a file you touch is translated entirely to English. <!-- id: backend-code.28 -->

## TypeScript

- `strict`. `eslint-disable` only with a reason. <!-- id: backend-code.29 -->
- `readonly` on properties, `ReadonlyArray` on public inputs and outputs. <!-- id: backend-code.30 -->
- Mutually exclusive states as a union discriminated by an enum, not two optionals. <!-- id: backend-code.31 -->
- A value that may not exist is typed as nullable with `null` (returns, entity and domain fields, contract outputs); `?:` is only for an input a caller may omit, nothing returns `undefined`, and an element taken by index is returned with `?? null`. <!-- id: backend-code.38 -->
- Relative imports with `.ts`, `import type`, native modules with `node:`. <!-- id: backend-code.32 -->
- `async/await`, no floating promises, `return await` inside `try`. Only `Error` is thrown. <!-- id: backend-code.33 -->

## Review rules

Example in `references/examples.md`, section "Review rules".

A finding is proven with a run or with the diff line that breaks the rule.

## With pstack

Method in `pstack-in-node-template`. From pstack, these apply here: `typescript-best-practices`, `principle-boundary-discipline`, `architect`, `interrogate`, `blast-radius`, `no-comments`, `principle-prove-it-works`.
