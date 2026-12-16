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
  CustomerPageSchema,
  CustomerProfileSchema,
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
