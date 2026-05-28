/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as smartAcademyEnrollment } from './smart-academy-enrollment.tsx'
import { template as supportTicket } from './support-ticket.tsx'
import { template as signifySignatureRequest } from './signify-signature-request.tsx'
import { template as enterpriseInquiry } from './enterprise-inquiry.tsx'
import { template as employeeWelcome } from './employee-welcome.tsx'
import { template as passwordReset } from './password-reset.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'smart-academy-enrollment': smartAcademyEnrollment,
  'support-ticket': supportTicket,
  'signify-signature-request': signifySignatureRequest,
  'enterprise-inquiry': enterpriseInquiry,
  'employee-welcome': employeeWelcome,
  'password-reset': passwordReset,
}
