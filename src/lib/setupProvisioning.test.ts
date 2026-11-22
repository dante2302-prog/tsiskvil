import { describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { provisionSchema } from '../../supabase/functions/provision-tenant/schema';
import { setupCopy } from './setupCopy';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: vi.fn() }));
import { createSetupSchema } from '@/pages/Setup';

const input = (length = 10) => ({
  companyName: 'New Company', identificationCode: '1234', legalAddress: 'New address',
  adminFullName: 'New Administrator', adminEmail: 'owner@example.invalid',
  adminPassword: randomBytes(64).toString('hex').slice(0, length),
});

describe('First-run setup invariants', () => {
  it('rejects nine-character first-admin passwords at the edge', () => {
    expect(provisionSchema.safeParse(input(9)).success).toBe(false);
  });
  it('accepts ten-character first-admin passwords at the edge', () => {
    expect(provisionSchema.safeParse(input(10)).success).toBe(true);
  });
  it.each(['ka', 'en'] as const)('enforces the ten-character minimum in the %s form', language => {
    const schema = createSetupSchema(setupCopy[language]);
    const short = input(9);
    expect(schema.safeParse({ ...short, confirmPassword: short.adminPassword }).success).toBe(false);
    const valid = input(10);
    expect(schema.safeParse({ ...valid, confirmPassword: valid.adminPassword }).success).toBe(true);
  });
  it('rejects nonmatching confirmation', () => {
    const valid = input();
    expect(createSetupSchema(setupCopy.ka).safeParse({ ...valid, confirmPassword: `${valid.adminPassword}x` }).success).toBe(false);
  });
  it('defaults new copies to starter structure enabled', () => {
    expect(provisionSchema.parse(input()).includeStarterStructure).toBe(true);
  });
  it('preserves explicit opt-out', () => {
    expect(provisionSchema.parse({ ...input(), includeStarterStructure: false }).includeStarterStructure).toBe(false);
  });
  it('rejects a forged nonboolean starter choice', () => {
    expect(provisionSchema.safeParse({ ...input(), includeStarterStructure: 'false' }).success).toBe(false);
  });
});