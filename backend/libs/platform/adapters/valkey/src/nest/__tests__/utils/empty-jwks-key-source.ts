import { StaticJwksKeySource } from '@platform/auth';

/** Verification keys with no key, enough for `AuthModule` to start without fetching any. */
export class EmptyJwksKeySource extends StaticJwksKeySource {
  constructor() {
    super(new Map());
  }
}
