import { z } from 'zod';
import type {
  ChangePasswordRequest,
  PasswordResetConfirmRequest,
  PasswordResetRequest,
  SetFirstPasswordRequest,
} from '../types/password.type.ts';
import {
  ActionTokenFieldSchema,
  EmailFieldSchema,
  PasswordFieldSchema,
} from './user.schema.ts';

export const ChangePasswordRequestSchema = z
  .strictObject({
    currentPassword: PasswordFieldSchema,
    newPassword: PasswordFieldSchema,
  })
  .describe(
    'Password change with the current password.',
  ) satisfies z.ZodType<ChangePasswordRequest>;

export const SetFirstPasswordRequestSchema = z
  .strictObject({ newPassword: PasswordFieldSchema })
  .describe(
    'First password of an account that has none.',
  ) satisfies z.ZodType<SetFirstPasswordRequest>;

export const PasswordResetRequestSchema = z
  .strictObject({ email: EmailFieldSchema })
  .describe(
    'Request for a password reset email.',
  ) satisfies z.ZodType<PasswordResetRequest>;

export const PasswordResetConfirmRequestSchema = z
  .strictObject({
    token: ActionTokenFieldSchema,
    newPassword: PasswordFieldSchema,
  })
  .describe(
    'Password reset with the emailed token.',
  ) satisfies z.ZodType<PasswordResetConfirmRequest>;
