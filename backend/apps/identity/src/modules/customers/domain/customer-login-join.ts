/** How joining an account to a login ended. */
export enum CustomerLoginJoin {
  /** The account joined the login. */
  Joined = 'joined',
  /** The account was already in that login. */
  AlreadyMember = 'already-member',
  /** The account belongs to another login. */
  OtherLogin = 'other-login',
  /** The login already holds the most accounts it can. */
  Full = 'full',
}
