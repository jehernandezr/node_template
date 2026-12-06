/** Ids of the internal calls the welcome saga calls. */
export enum SmokeCallId {
  ReserveStock = 'smoke.stock.reserve.v1',
  ReleaseStock = 'smoke.stock.release.v1',
  VerifyPayment = 'smoke.payment.verify.v1',
}
