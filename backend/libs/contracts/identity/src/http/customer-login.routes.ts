import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { IdentityErrorCode, IdentityRoute } from '../enums/identifiers.enum.ts';
import { SessionTokensSchema } from '../schemas/auth.schema.ts';
import {
  CustomerLinkListSchema,
  LinkCustomerAccountRequestSchema,
  SwitchCustomerBusinessRequestSchema,
  UnlinkCustomerAccountRequestSchema,
} from '../schemas/customer-login.schema.ts';
import {
  ChangePasswordRequestSchema,
  SetFirstPasswordRequestSchema,
} from '../schemas/password.schema.ts';
import { SessionGuardErrors } from './session-guard.errors.ts';

/** `GET /v1/customer/links`: the accounts joined under the signed-in customer's login. */
export const ListCustomerLinksRoute = defineRoute({
  id: IdentityRoute.ListCustomerLinks,
  method: HttpMethod.Get,
  path: '/v1/customer/links',
  response: CustomerLinkListSchema,
  errors: SessionGuardErrors,
  access: Access.customer(),
  description:
    'Lists the accounts at other businesses joined under the login of the signed-in customer.',
});

/**
 * `POST /v1/customer/links`: joins the customer's account at another business of the region, the one with the same
 * email, proved with its password. That account takes the password of the session's account and closes its sessions.
 * A business of another region answers like an unknown one.
 */
export const LinkCustomerAccountRoute = defineRoute({
  id: IdentityRoute.LinkCustomerAccount,
  method: HttpMethod.Post,
  path: '/v1/customer/links',
  request: LinkCustomerAccountRequestSchema,
  response: CustomerLinkListSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.AuthInvalidCredentials,
    IdentityErrorCode.AuthEmailNotVerified,
    IdentityErrorCode.CustomerLoginSameBusiness,
    IdentityErrorCode.CustomerLoginAlreadyJoined,
    IdentityErrorCode.CustomerLoginLimitReached,
    PlatformErrorCode.RateLimitExceeded,
  ],
  access: Access.customer(),
  description:
    'Joins the account with the same email at another business, proved with its password, under one login.',
});

/** `DELETE /v1/customer/links/{tenantId}`: takes the account at a business out of the login. */
export const UnlinkCustomerAccountRoute = defineRoute({
  id: IdentityRoute.UnlinkCustomerAccount,
  method: HttpMethod.Delete,
  path: '/v1/customer/links/{tenantId}',
  request: UnlinkCustomerAccountRequestSchema,
  response: CustomerLinkListSchema,
  errors: [...SessionGuardErrors, IdentityErrorCode.CustomerLoginNotLinked],
  access: Access.customer(),
  description:
    'Takes the account at a business out of the login; it keeps the password it has now.',
});

/** `POST /v1/customer/switch`: opens a session at another business of the login, without a password. */
export const SwitchCustomerBusinessRoute = defineRoute({
  id: IdentityRoute.SwitchCustomerBusiness,
  method: HttpMethod.Post,
  path: '/v1/customer/switch',
  request: SwitchCustomerBusinessRequestSchema,
  response: SessionTokensSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.CustomerLoginNotLinked,
    IdentityErrorCode.AuthEmailNotVerified,
  ],
  access: Access.customer(),
  description:
    'Opens a customer session at another business joined to the login, with the sign-in of the current session.',
});

/**
 * `POST /v1/customer/me/password`: changes the customer's password on every account of the login and closes their
 * other sessions. A wrong current password counts against the sign-in lockout of that email at the business.
 */
export const ChangeCustomerPasswordRoute = defineRoute({
  id: IdentityRoute.ChangeCustomerPassword,
  method: HttpMethod.Post,
  path: '/v1/customer/me/password',
  request: ChangePasswordRequestSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.PasswordCurrentInvalid,
    IdentityErrorCode.PasswordPolicyViolation,
    IdentityErrorCode.PasswordBreached,
  ],
  access: Access.customer(),
  description:
    'Changes the password of the customer on every account joined to the login and closes the other sessions.',
});

/**
 * `POST /v1/customer/me/first-password`: gives a password to an account opened with Google, Apple or an SMS code. The
 * session must come from such a sign-in a few minutes ago, so a stolen old session cannot add a password.
 */
export const SetCustomerFirstPasswordRoute = defineRoute({
  id: IdentityRoute.SetCustomerFirstPassword,
  method: HttpMethod.Post,
  path: '/v1/customer/me/first-password',
  request: SetFirstPasswordRequestSchema,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.CustomerPasswordAlreadySet,
    IdentityErrorCode.CustomerRecentSignInRequired,
    IdentityErrorCode.PasswordPolicyViolation,
    IdentityErrorCode.PasswordBreached,
  ],
  access: Access.customer(),
  description:
    'Sets the first password of a customer account that signs in only with a provider or an SMS code.',
});
