import 'reflect-metadata';
import { InternalHandlerMetadata } from '../internal-handler.metadata.ts';
import { DecoratedHandlers } from './utils/decorated-handlers.ts';
import { ExplorerCalls } from './utils/explorer-calls.ts';

describe('InternalHandlerMetadata', () => {
  it('read, decorated method, returns the call it serves', () => {
    expect(
      InternalHandlerMetadata.read(DecoratedHandlers.prototype.count),
    ).toBe(ExplorerCalls.Count);
  });

  it('read, method without the decorator, returns undefined', () => {
    expect(InternalHandlerMetadata.read(() => undefined)).toBeUndefined();
  });

  it('read, value that is not a function, returns undefined', () => {
    expect(InternalHandlerMetadata.read('count')).toBeUndefined();
  });
});
