/** How many movements of each side one match joins. */
export enum MatchKind {
  /** One internal movement with one external movement. */
  OneToOne = 'one-to-one',
  /** Several movements of the `many` side, grouped by reference or counterparty, with one of the other side. */
  ManyToOne = 'many-to-one',
}
