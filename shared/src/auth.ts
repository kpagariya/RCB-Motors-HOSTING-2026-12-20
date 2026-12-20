import { z } from "zod";
import { isoDateSchema } from "./common.js";
import { USER_ROLES } from "./enums.js";

/** Usernames are stored lower-case so login is predictable. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters")
  .max(40, "Username must be 40 characters or fewer")
  .regex(
    /^[a-z0-9][a-z0-9._-]*$/,
    "Use lower-case letters, numbers, dots, underscores or hyphens"
  );

/** bcrypt only considers the first 72 bytes, so longer passwords are not allowed. */
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(72, "Password must be 72 characters or fewer");

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, "Enter your password").max(72)
});

export type LoginInput = z.infer<typeof loginSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string(),
  role: z.enum(USER_ROLES),
  phone: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const authUserListSchema = z.array(authUserSchema);

const optionalPhoneSchema = z.preprocess(
  (value) => (value === "" ? null : value),
  z.string().trim().min(6, "Enter a valid phone number").max(20).nullable()
);

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(72),
  newPassword: passwordSchema
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Admin-only: every account created here is a full admin (OWNER). */
export const createUserSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  name: z.string().trim().min(2, "Enter the team member's name").max(80),
  phone: optionalPhoneSchema.optional()
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the team member's name").max(80).optional(),
    phone: optionalPhoneSchema.optional(),
    isActive: z.boolean().optional()
  })
  .refine(
    (value) =>
      value.name !== undefined || value.phone !== undefined || value.isActive !== undefined,
    { message: "Provide at least one field to update" }
  );

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const successSchema = z.object({ success: z.literal(true) });
