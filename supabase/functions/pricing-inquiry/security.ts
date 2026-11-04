import { z } from "npm:zod@3.25.76";

const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
const optionalText = (max: number) => z.string().max(max).transform(clean).optional();
export const pricingInquirySchema = z.object({
  company_name: z.string().max(200).transform(clean).pipe(z.string().min(2)),
  contact_person: z.string().max(120).transform(clean).pipe(z.string().min(2)),
  contact_position: optionalText(120),
  email: z.string().max(255).transform(clean).pipe(z.string().email()),
  phone: optionalText(40),
  website: optionalText(255),
  industry: optionalText(120),
  country: optionalText(80),
  employee_count: z.number().int().min(0).max(1_000_000).optional(),
  branches_count: z.number().int().min(0).max(10_000).optional(),
  current_hr_system: optionalText(200),
  expected_users: z.number().int().min(0).max(1_000_000).optional(),
  timeline: optionalText(80),
  budget_range: optionalText(80),
  hosting_preference: optionalText(80),
  special_requirements: optionalText(2000),
  additional_notes: optionalText(2000),
  modules_needed: z.array(z.string().max(200).transform(clean)).max(30).default([]),
  integrations_needed: z.array(z.string().max(200).transform(clean)).max(30).default([]),
}).strict();