import { IdentityErrorCode } from '@contracts/identity';
import {
  Compensation,
  messageKeyFor,
  platformContract,
  PlatformErrorCode,
} from '@contracts/platform';
import { z } from 'zod';
import { reportsContract } from '../contract.ts';
import {
  ReportsCommand,
  ReportsErrorCode,
  ReportsEvent,
  ReportsCall,
  ReportsRoute,
} from '../enums/identifiers.enum.ts';
import { reportsErrorCatalog } from '../errors/reports-error-catalog.ts';

const routes = Object.values(reportsContract.routes);
const calls = Object.values(reportsContract.calls);
const events = Object.values(reportsContract.events);
const commands = Object.values(reportsContract.commands);

/** Schemas that a route, call or message may use: those of this contract and those of platform. */
const registered = new Set<z.ZodType>([
  ...Object.values(reportsContract.schemas),
  ...Object.values(platformContract.schemas),
]);

const knownErrorCodes = new Set<string>([
  ...Object.values(PlatformErrorCode),
  ...Object.values(IdentityErrorCode),
  ...Object.values(ReportsErrorCode),
]);

describe('reportsContract', () => {
  it('declares every ReportsRoute value exactly once', () => {
    expect(routes.map((route) => route.id).sort()).toEqual(
      Object.values(ReportsRoute).sort(),
    );
  });

  it('declares every ReportsCall value exactly once', () => {
    expect(calls.map((op) => op.id).sort()).toEqual(
      Object.values(ReportsCall).sort(),
    );
  });

  it('declares every ReportsEvent value exactly once', () => {
    expect(events.map((event) => event.type).sort()).toEqual(
      Object.values(ReportsEvent).sort(),
    );
  });

  it('declares every ReportsCommand value exactly once', () => {
    expect(commands.map((command) => command.type).sort()).toEqual(
      Object.values(ReportsCommand).sort(),
    );
  });

  it.each(routes.map((route) => [route.id, route] as const))(
    'registers the request and the response of %s',
    (_id, route) => {
      expect(registered.has(route.request)).toBe(true);
      if (route.response) expect(registered.has(route.response)).toBe(true);
    },
  );

  it.each(calls.map((op) => [op.id, op] as const))(
    'registers the input and the output of %s',
    (_id, op) => {
      expect(registered.has(op.input)).toBe(true);
      expect(registered.has(op.output)).toBe(true);
    },
  );

  it.each(
    [...events, ...commands].map((message) => [message.type, message] as const),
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

  it.each(calls.filter((op) => op.mutating).map((op) => [op.id, op] as const))(
    'declares the compensation of %s',
    (_id, op) => {
      expect(op.compensatedBy).toBeDefined();
      if (op.compensatedBy === Compensation.None) {
        expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
      }
    },
  );

  it.each(
    Object.entries(reportsContract.schemas).map(
      ([name, schema]) => [name, schema] as const,
    ),
  )('converts the schema %s to JSON Schema', (_name, schema) => {
    expect(() =>
      z.toJSONSchema(schema, {
        target: 'draft-2020-12',
        io: 'input',
        unrepresentable: 'throw',
      }),
    ).not.toThrow();
  });
});

describe('reportsErrorCatalog', () => {
  it('has one entry per code', () => {
    expect(reportsErrorCatalog.map((entry) => entry.code).sort()).toEqual(
      Object.values(ReportsErrorCode).sort(),
    );
  });

  it.each(reportsErrorCatalog.map((entry) => [entry.code, entry] as const))(
    'uses the message key and the REPORTS prefix: %s',
    (_code, entry) => {
      expect(entry.messageKey).toBe(messageKeyFor(entry.code));
      expect(entry.code.startsWith('REPORTS.')).toBe(true);
    },
  );
});
