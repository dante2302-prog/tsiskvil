import { z } from 'npm:zod@3.25.76';

export const registerEmployeeRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().max(256).optional(),
  fullName: z.string().trim().min(2).max(255),
  role: z.enum(['admin', 'hr_manager', 'department_manager', 'employee']),
  department: z.string().max(255).optional(),
  position: z.string().max(255).optional(),
  phone: z.string().max(50).optional(),
  gender: z.string().max(30).optional(),
  workScheduleId: z.string().uuid().optional().or(z.literal('')),
  educationLevel: z.string().max(255).optional(),
  personalId: z.string().max(50).optional(),
  createdBy: z.string().uuid(),
});