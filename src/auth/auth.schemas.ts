import { z } from 'zod';
import { password, phone } from '../common/schemas.js';

export const email = z.string().trim().toLowerCase().max(120).email();
export const fullName = z.string().trim().min(2).max(100);

export const registerSchema = z.strictObject({
  fullName,
  email,
  phone: phone.optional(),
  password,
});
export type RegisterBody = z.infer<typeof registerSchema>;

/** No length rules at sign-in, so passwords set under older rules still work. */
export const signInSchema = z.strictObject({
  email,
  password: z.string().min(1).max(4096),
});
export type SignInBody = z.infer<typeof signInSchema>;

export const refreshSchema = z.strictObject({
  refreshToken: z.string().min(1).max(512),
});
export type RefreshBody = z.infer<typeof refreshSchema>;

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(4096),
  newPassword: password,
});
export type ChangePasswordBody = z.infer<typeof changePasswordSchema>;
