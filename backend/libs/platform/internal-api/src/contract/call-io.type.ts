import type { CallDefinition } from '@contracts/platform';
import type { z } from 'zod';

/** What the caller passes as input, before it is parsed. */
export type CallInputOf<S extends CallDefinition> = z.input<S['input']>;

/** What a handler receives: the already parsed input. */
export type HandlerInputOf<S extends CallDefinition> = z.output<S['input']>;

/** Output of a call, as a handler returns it and the client delivers it. */
export type CallOutputOf<S extends CallDefinition> = z.output<S['output']>;
