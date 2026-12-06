# backend-structure examples

Long examples the skill cites. Read them only when the topic applies to you.

## Layers inside a service

```
backend/apps/tasks/src/
├── tasks.service.ts              # the service definition: name, config, contract, migrations, sharding
├── tasks-service.module.ts       # the root NestJS module: business and platform modules
├── tasks.config.ts               # the environment variables of the process
├── tasks.settings.ts             # the typed settings use cases and adapters inject
├── entrypoints/                  # http.ts, worker.ts, lambda.ts, migrate.ts, instrumentation.ts
├── shared/{enums,constants,types,utils}/   # what the root or two or more modules use
└── modules/
    └── tasks/
        ├── tasks.module.ts       # the Nest module; binds each port to its adapter
        ├── index.ts              # only if another module needs it: the facade
        ├── domain/               # aggregates, value objects, errors, domain services
        ├── ports/                # the abstract ports
        ├── application/          # flat: *.use-case.ts, *.input.ts, facade; sagas/<saga>/
        ├── adapters/             # flat: typeorm-*.repository.ts, ...; entities/, migrations/
        └── handlers/             # who calls the module: *.controller, *.internal, *.consumer, *.job
```

## Code folders

```
backend/libs/platform/kernel/
├── project.json
├── tsconfig.json
├── jest.config.cjs
└── src/
    ├── index.ts
    ├── ids/
    │   ├── uuid-v7-id-generator.ts
    │   └── __tests__/
    │       └── uuid-v7-id-generator.spec.ts
    └── errors/
        ├── domain-error.ts
        └── __tests__/
            └── domain-error.spec.ts
```
