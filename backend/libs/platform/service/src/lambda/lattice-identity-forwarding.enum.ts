/** What `ApiGatewayRequestMapper` does with the `x-amzn-lattice-identity` header of an event. */
export enum LatticeIdentityForwarding {
  /** A public entry: API Gateway or a function URL. The header is dropped, whoever sent it. */
  Drop = 'drop',
  /** The Lattice entry: the header the translator built from the Lattice request context goes on. */
  Forward = 'forward',
}
