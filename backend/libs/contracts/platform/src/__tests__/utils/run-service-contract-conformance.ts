import { z } from 'zod';
import { platformContract } from '../../contract.ts';
import { Compensation } from '../../enums/compensation.enum.ts';
import { PlatformErrorCode } from '../../enums/platform-error-code.enum.ts';
import { messageKeyFor } from '../../kit/error-catalog.ts';
import type { ServiceContract } from '../../kit/define-service-contract.ts';
import type { ErrorCatalogEntry } from '../../types/error-catalog-entry.type.ts';

/** The contract a service publishes and the enums and catalog it must match. */
export interface ServiceContractConformance {
  readonly contract: ServiceContract;
  /** Values of the service's route, RPC, event and command enums; an enum it lacks is empty. */
  readonly routes: readonly string[];
  readonly rpcs: readonly string[];
  readonly events: readonly string[];
  readonly commands: readonly string[];
  /** Codes of the service's own error enum. */
  readonly errorCodes: readonly string[];
  readonly errorCatalog: readonly ErrorCatalogEntry[];
  /** Codes of other services the contract may declare, besides the platform ones. */
  readonly foreignErrorCodes: readonly string[];
}

/**
 * The checks every service contract passes: each enum value declared once, every schema registered, only known error
 * codes, a compensation for every mutating RPC, schemas that convert to JSON Schema, and a complete error catalog with
 * the service's prefix and message keys.
 * @param name Name of the suite, the contract's export.
 * @param subject Contract, enums and catalog of the service.
 */
export function runServiceContractConformance(
  name: string,
  subject: ServiceContractConformance,
): void {
  const { contract } = subject;
  const routes = Object.values(contract.routes);
  const calls = Object.values(contract.rpcs);
  const events = Object.values(contract.events);
  const commands = Object.values(contract.commands);
  const registered = new Set<z.ZodType>([
    ...Object.values(contract.schemas),
    ...Object.values(platformContract.schemas),
  ]);
  const knownErrorCodes = new Set<string>([
    ...Object.values(PlatformErrorCode),
    ...subject.errorCodes,
    ...subject.foreignErrorCodes,
  ]);
  const prefix = `${contract.service.toUpperCase().replace(/-/g, '_')}.`;

  describe(name, () => {
    it.each([
      ['route', routes.map((route) => route.id), subject.routes],
      ['RPC', calls.map((call) => call.id), subject.rpcs],
      ['event', events.map((event) => event.type), subject.events],
      ['command', commands.map((command) => command.type), subject.commands],
    ])('declares every %s value exactly once', (_kind, declared, values) => {
      expect([...declared].sort()).toEqual([...values].sort());
    });

    it.each(routes.map((route) => [route.id, route] as const))(
      'registers the request and the response of %s',
      (_id, route) => {
        expect(registered.has(route.request)).toBe(true);
        if (route.response) expect(registered.has(route.response)).toBe(true);
      },
    );

    it.each(calls.map((call) => [call.id, call] as const))(
      'registers the input and the output of %s',
      (_id, call) => {
        expect(registered.has(call.input)).toBe(true);
        expect(registered.has(call.output)).toBe(true);
      },
    );

    it.each(
      [...events, ...commands].map(
        (message) => [message.type, message] as const,
      ),
    )('registers the payload of %s', (_type, message) => {
      expect(registered.has(message.payload)).toBe(true);
    });

    it.each([...routes, ...calls].map((item) => [item.id, item] as const))(
      'declares only known error codes in %s',
      (_id, item) => {
        for (const code of item.errors) {
          expect(knownErrorCodes.has(code)).toBe(true);
        }
      },
    );

    it.each(
      calls
        .filter((call) => call.mutating)
        .map((call) => [call.id, call] as const),
    )('declares the compensation of %s', (_id, call) => {
      expect(call.compensatedBy).toBeDefined();
      if (call.compensatedBy === Compensation.None) {
        expect(call.compensationReason?.trim().length).toBeGreaterThan(0);
      }
    });

    it.each(Object.entries(contract.schemas))(
      'converts the schema %s to JSON Schema',
      (_name, schema) => {
        expect(() =>
          z.toJSONSchema(schema, {
            target: 'draft-2020-12',
            io: 'input',
            unrepresentable: 'throw',
          }),
        ).not.toThrow();
      },
    );

    it('has one catalog entry per error code', () => {
      expect(subject.errorCatalog.map((entry) => entry.code).sort()).toEqual(
        [...subject.errorCodes].sort(),
      );
    });

    it.each(subject.errorCatalog.map((entry) => [entry.code, entry] as const))(
      `uses the message key and the ${prefix} prefix: %s`,
      (_code, entry) => {
        expect(entry.messageKey).toBe(messageKeyFor(entry.code));
        expect(entry.code.startsWith(prefix)).toBe(true);
      },
    );
  });
}
