import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const createUserSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  role: z.enum(["security_staff", "security_head", "maintenance_head", "team_member", "super_admin", "purchasing_head"]),
  dept: z.string().optional(),
  fullName: z.string().optional(),
  email: z.string().optional(),
});

export const updateUserSchema = z.object({
  role: z.string(),
  dept: z.string(),
  fullName: z.string(),
  email: z.string(),
  active: z.boolean(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
