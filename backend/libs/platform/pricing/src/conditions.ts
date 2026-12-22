/** Attributes a line must carry for a price or promotion to apply, such as `{ format: 'imax', day: 'tuesday' }`; empty matches every line. */
export type Conditions = Readonly<Record<string, string>>;
