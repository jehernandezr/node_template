/** What `LatticeIdentityAuthenticator` needs to map a caller role to a service. */
export interface LatticeIdentitySettings {
  /** Name prefix of the environment's roles: a caller role is named `<rolePrefix>-<service>-*`. */
  readonly rolePrefix: string;
  /** Services allowed to call this one, by the name their contract declares. */
  readonly callers: readonly string[];
}
