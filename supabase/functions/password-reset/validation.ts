import { z } from 'npm:zod@3.25.76';

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  loginUrl: z.string().trim().url().max(500).optional(),
});