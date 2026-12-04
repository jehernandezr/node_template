/** Ids of the internal operations the welcome saga calls. */
export enum SmokeOperationId {
  ReserveStock = 'smoke.stock.reserve.v1',
  ReleaseStock = 'smoke.stock.release.v1',
  VerifyPayment = 'smoke.payment.verify.v1',
}
