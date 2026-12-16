/** Whether people can sign up by themselves as customers of a tenant's business. */
export enum CustomerSignUpMode {
  Closed = 'closed',
  Open = 'open',
}

/** Status of a customer account of a business. */
export enum CustomerStatus {
  PendingVerification = 'pending_verification',
  Active = 'active',
}

/** Who a customer grant is given to: a group of customers or one customer. */
export enum CustomerGrantSubject {
  Group = 'group',
  Customer = 'customer',
}
