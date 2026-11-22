import { z } from 'npm:zod@3.25.76';

// Deployed request rules are also exercised by frontend regression tests.
export const provisionSchema = z.object({
  companyName: z.string().trim().min(2).max(255),
  identificationCode: z.string().trim().min(4).max(64),
  legalAddress: z.string().trim().min(3).max(500),
  physicalAddress: z.string().trim().max(500).optional(),
  companyPhone: z.string().trim().max(64).optional(),
  adminFullName: z.string().trim().min(2).max(255),
  adminEmail: z.string().trim().email().max(255).transform(value => value.toLowerCase()),
  adminPassword: z.string().min(10).max(128),
  includeStarterStructure: z.boolean().default(true),
  language: z.enum(['ka', 'en']).default('ka'),
});