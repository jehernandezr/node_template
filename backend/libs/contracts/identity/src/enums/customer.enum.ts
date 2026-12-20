/** Whether people can sign up by themselves as customers of a tenant's business. */
export enum CustomerSignUpMode {
  Closed = 'closed',
  Open = 'open',
}

/** Whether people can buy from a tenant's business as guests, without an account. */
export enum CustomerGuestMode {
  Closed = 'closed',
  Open = 'open',
}

/**
 * Status of a customer account of a business. A guest bought without an account; a claimed guest was taken into
 * the account that verified the same email.
 */
export enum CustomerStatus {
  PendingVerification = 'pending_verification',
  Active = 'active',
  Guest = 'guest',
  Claimed = 'claimed',
}

/** OpenID Connect providers a customer may sign in with. */
export enum SocialProvider {
  Google = 'google',
  Apple = 'apple',
}

/** Who a customer grant is given to: a group of customers or one customer. */
export enum CustomerGrantSubject {
  Group = 'group',
  Customer = 'customer',
}
