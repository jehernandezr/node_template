/** Whether a saga of a tenant is moving forward or undoing its steps. */
export enum TenantSagaDirection {
  Forward = 'forward',
  Compensate = 'compensate',
}
