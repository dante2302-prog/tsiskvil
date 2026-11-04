import { z } from "npm:zod@3.25.76";

const stripControls = (value: string) => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
const text = (max: number) => z.string().max(max).transform(stripControls).pipe(z.string().min(1).max(max));
export const inquirySchema = z.object({
  company_name: text(255),
  contact_person: text(255),
  email: z.string().max(255).transform(stripControls).pipe(z.string().email()),
  phone: z.string().max(50).transform(stripControls).optional(),
  employee_count: z.number().int().positive().max(1_000_000),
  message: z.string().max(2000).transform(stripControls).optional(),
});