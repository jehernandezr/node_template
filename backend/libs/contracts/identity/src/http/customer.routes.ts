import {
  Access,
  defineRoute,
  HttpMethod,
  PageQuerySchema,
  PlatformErrorCode,
} from '@contracts/platform';
import { Permission } from '../enums/access.enum.ts';
import { IdentityErrorCode, IdentityRoute } from '../enums/identifiers.enum.ts';
import { SessionTokensSchema } from '../schemas/auth.schema.ts';
import {
  CustomerCodeSignInRequestSchema,
  CustomerGuestClaimsSchema,
  CustomerGuestSessionRequestSchema,
  CustomerPageSchema,
  CustomerPhoneCodeRequestSchema,
  CustomerPhoneVerificationRequestSchema,
  CustomerProfileSchema,
  CustomerSignInCodeRequestSchema,
  CustomerSocialIdentityListSchema,
  CustomerSocialLinkRequestSchema,
  CustomerSocialSignInRequestSchema,
  CustomerSocialUnlinkRequestSchema,
  CustomerSignInRequestSchema,
  CustomerSignUpRequestSchema,
} from '../schemas/customer.schema.ts';
import { EmailVerificationConfirmRequestSchema } from '../schemas/user.schema.ts';
import { SessionGuardErrors } from './session-guard.errors.ts';

/**
 * `POST /v1/customer/sign-up`: a person signs up as a customer of a business. The response does not reveal whether
 * the email already has an account there; a business that does not take sign-ups, or does not exist, answers
 * `IDENTITY.CUSTOMER.SIGN_UP_CLOSED`.
 */
export const CustomerSignUpRoute = defineRoute({
  id: IdentityRoute.CustomerSignUp,
  method: HttpMethod.Post,
  path: '/v1/customer/sign-up',
  request: CustomerSignUpRequestSchema,
  successStatus: 202,
  errors: [
    IdentityErrorCode.CustomerSignUpClosed,
    IdentityErrorCode.PasswordPolicyViolation,
    IdentityErrorCode.PasswordBreached,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Registers a customer of the business and sends the verification email. Responds accepted without revealing whether the email already exists.',
});

/** `POST /v1/customer/email-verifications/confirm`: verifies the customer's email with the received token. */
export const CustomerConfirmEmailRoute = defineRoute({
  id: IdentityRoute.CustomerConfirmEmail,
  method: HttpMethod.Post,
  path: '/v1/customer/email-verifications/confirm',
  request: EmailVerificationConfirmRequestSchema,
  errors: [
    IdentityErrorCode.UserEmailVerificationInvalid,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Marks the customer email as verified with the received token and activates the account.',
});

/**
 * `POST /v1/customer/sign-in`: a customer signs in at a business. The session is refreshed and closed with
 * `POST /v1/auth/refresh` and `POST /v1/auth/sign-out`, like a staff session.
 */
export const CustomerSignInRoute = defineRoute({
  id: IdentityRoute.CustomerSignIn,
  method: HttpMethod.Post,
  path: '/v1/customer/sign-in',
  request: CustomerSignInRequestSchema,
  response: SessionTokensSchema,
  errors: [
    IdentityErrorCode.AuthInvalidCredentials,
    IdentityErrorCode.AuthEmailNotVerified,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Signs a customer in at the business with email and password. Responds with a customer session.',
});

/** `GET /v1/customer/me`: the signed-in customer's account. */
export const GetCustomerProfileRoute = defineRoute({
  id: IdentityRoute.GetCustomerProfile,
  method: HttpMethod.Get,
  path: '/v1/customer/me',
  response: CustomerProfileSchema,
  errors: SessionGuardErrors,
  access: Access.customer(),
  description: 'Returns the account of the signed-in customer.',
});

/** `GET /v1/customers`: the customers of the session's business, a page at a time. */
export const ListCustomersRoute = defineRoute({
  id: IdentityRoute.ListCustomers,
  method: HttpMethod.Get,
  path: '/v1/customers',
  request: PageQuerySchema,
  response: CustomerPageSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ValidationInvalidInput,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description: 'Lists the customers of the business, a page at a time.',
});

/**
 * `POST /v1/customer/guest-sessions`: a person buys from a business as a guest, without an account. Each call opens
 * a new guest with its own customer session, which passes only the customer routes open to guests. A business that
 * does not sell to guests, is not active or does not exist answers `IDENTITY.CUSTOMER.GUESTS_CLOSED`.
 */
export const StartCustomerGuestSessionRoute = defineRoute({
  id: IdentityRoute.StartCustomerGuestSession,
  method: HttpMethod.Post,
  path: '/v1/customer/guest-sessions',
  request: CustomerGuestSessionRequestSchema,
  response: SessionTokensSchema,
  errors: [
    IdentityErrorCode.CustomerGuestsClosed,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Opens a guest session at the business, to buy without an account. Responds with a customer session for the new guest.',
});

/**
 * `POST /v1/customer/me/guest-claims`: the customer takes into their account the guests that bought at the business
 * with the account's email, which the account already verified. Services move what each guest owns on
 * `identity.customer.guest-claimed.v1`.
 */
export const ClaimCustomerGuestsRoute = defineRoute({
  id: IdentityRoute.ClaimCustomerGuests,
  method: HttpMethod.Post,
  path: '/v1/customer/me/guest-claims',
  response: CustomerGuestClaimsSchema,
  errors: SessionGuardErrors,
  access: Access.customer(),
  description:
    'Takes into the account the guests that bought with its email at the business and closes their sessions.',
});

/**
 * `POST /v1/customer/me/phone-verifications`: the signed-in customer asks for a code by SMS to a phone they want to
 * add. The phone is only stored once the code is confirmed. A guest cannot add a phone.
 */
export const StartCustomerPhoneVerificationRoute = defineRoute({
  id: IdentityRoute.StartCustomerPhoneVerification,
  method: HttpMethod.Post,
  path: '/v1/customer/me/phone-verifications',
  request: CustomerPhoneVerificationRequestSchema,
  successStatus: 202,
  errors: [...SessionGuardErrors, PlatformErrorCode.RateLimitExceeded],
  access: Access.customer(),
  description:
    'Sends a code by SMS to the phone the customer wants to add. Responds accepted; a few codes per hour at most.',
});

/** `POST /v1/customer/me/phone-verifications/confirm`: the customer confirms the code and the phone becomes theirs. */
export const ConfirmCustomerPhoneRoute = defineRoute({
  id: IdentityRoute.ConfirmCustomerPhone,
  method: HttpMethod.Post,
  path: '/v1/customer/me/phone-verifications/confirm',
  request: CustomerPhoneCodeRequestSchema,
  response: CustomerProfileSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.CustomerPhoneCodeInvalid,
    IdentityErrorCode.CustomerPhoneTaken,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.customer(),
  description:
    'Confirms the code sent by SMS and stores the phone as verified. Responds with the account.',
});

/**
 * `POST /v1/customer/sign-in-codes`: a customer asks for a sign-in code by SMS to their verified phone. It always
 * answers accepted, so it does not reveal whether the phone has an account at the business.
 */
export const RequestCustomerSignInCodeRoute = defineRoute({
  id: IdentityRoute.RequestCustomerSignInCode,
  method: HttpMethod.Post,
  path: '/v1/customer/sign-in-codes',
  request: CustomerSignInCodeRequestSchema,
  successStatus: 202,
  errors: [PlatformErrorCode.RateLimitExceeded],
  access: Access.public(),
  description:
    'Sends a sign-in code by SMS to the verified phone of a customer of the business. Responds accepted without revealing whether the phone has an account.',
});

/** `POST /v1/customer/sign-in-codes/verify`: a customer signs in with the code sent by SMS. */
export const SignInCustomerWithCodeRoute = defineRoute({
  id: IdentityRoute.SignInCustomerWithCode,
  method: HttpMethod.Post,
  path: '/v1/customer/sign-in-codes/verify',
  request: CustomerCodeSignInRequestSchema,
  response: SessionTokensSchema,
  errors: [
    IdentityErrorCode.AuthInvalidCredentials,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Signs a customer in at the business with the code sent by SMS to their verified phone. Responds with a customer session.',
});

/**
 * `POST /v1/customer/social-sign-in`: a customer signs in at a business with an ID token of Google or Apple. The
 * first time, the provider account joins the account with its verified email, or a new active account when the
 * business takes sign-ups. Refreshed and closed like any customer session.
 */
export const SignInCustomerWithSocialRoute = defineRoute({
  id: IdentityRoute.SignInCustomerWithSocial,
  method: HttpMethod.Post,
  path: '/v1/customer/social-sign-in',
  request: CustomerSocialSignInRequestSchema,
  response: SessionTokensSchema,
  errors: [
    IdentityErrorCode.AuthInvalidCredentials,
    IdentityErrorCode.CustomerSignUpClosed,
    IdentityErrorCode.CustomerSocialProviderUnavailable,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.public(),
  description:
    'Signs a customer in at the business with an ID token of an OpenID Connect provider. Responds with a customer session.',
});

/** `GET /v1/customer/me/social-identities`: the provider accounts that sign in to the customer's account. */
export const ListCustomerSocialIdentitiesRoute = defineRoute({
  id: IdentityRoute.ListCustomerSocialIdentities,
  method: HttpMethod.Get,
  path: '/v1/customer/me/social-identities',
  response: CustomerSocialIdentityListSchema,
  errors: SessionGuardErrors,
  access: Access.customer(),
  description:
    "Lists the provider accounts that sign in to the customer's account.",
});

/** `POST /v1/customer/me/social-identities`: the signed-in customer adds a provider account as a way to sign in. */
export const LinkCustomerSocialIdentityRoute = defineRoute({
  id: IdentityRoute.LinkCustomerSocialIdentity,
  method: HttpMethod.Post,
  path: '/v1/customer/me/social-identities',
  request: CustomerSocialLinkRequestSchema,
  response: CustomerSocialIdentityListSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.AuthInvalidCredentials,
    IdentityErrorCode.CustomerSocialProviderUnavailable,
    IdentityErrorCode.CustomerSocialIdentityTaken,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.customer(),
  description:
    'Adds a provider account, proved with its ID token, as a way to sign in. Responds with the provider accounts of the customer.',
});

/**
 * `DELETE /v1/customer/me/social-identities/{provider}`: the customer removes a provider account. The last way to
 * sign in (no password, no verified phone, no other provider) stays.
 */
export const UnlinkCustomerSocialIdentityRoute = defineRoute({
  id: IdentityRoute.UnlinkCustomerSocialIdentity,
  method: HttpMethod.Delete,
  path: '/v1/customer/me/social-identities/{provider}',
  request: CustomerSocialUnlinkRequestSchema,
  response: CustomerSocialIdentityListSchema,
  errors: [...SessionGuardErrors, IdentityErrorCode.CustomerLastSignInMethod],
  access: Access.customer(),
  description:
    'Removes a provider account from the ways to sign in. Responds with the provider accounts left.',
});
