import type { RpcDefinition } from '@contracts/platform';
import type { z } from 'zod';

/** What the caller passes as input, before it is parsed. */
export type RpcInputOf<S extends RpcDefinition> = z.input<S['input']>;

/** What a handler receives: the already parsed input. */
export type HandlerInputOf<S extends RpcDefinition> = z.output<S['input']>;

/** Output of an RPC, as a handler returns it and the client delivers it. */
export type RpcOutputOf<S extends RpcDefinition> = z.output<S['output']>;
