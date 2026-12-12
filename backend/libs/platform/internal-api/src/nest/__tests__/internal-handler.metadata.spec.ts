import 'reflect-metadata';
import { InternalHandlerMetadata } from '../internal-handler.metadata.ts';
import { DecoratedHandlers } from './utils/decorated-handlers.ts';
import { ExplorerRpcs } from './utils/explorer-rpcs.ts';

describe('InternalHandlerMetadata', () => {
  it('read, decorated method, returns the RPC it serves', () => {
    expect(
      InternalHandlerMetadata.read(DecoratedHandlers.prototype.count),
    ).toBe(ExplorerRpcs.Count);
  });

  it('read, method without the decorator, returns undefined', () => {
    expect(InternalHandlerMetadata.read(() => undefined)).toBeNull();
  });

  it('read, value that is not a function, returns undefined', () => {
    expect(InternalHandlerMetadata.read('count')).toBeNull();
  });
});
