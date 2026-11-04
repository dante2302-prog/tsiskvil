import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { authorizeBackgroundRequest } from './_shared/cronAuth.ts';
import { timingSafeEqual } from './_shared/timingSafeEqual.ts';
import { recoveryRedirect } from './password-reset/security.ts';
import { deletionBlock } from './delete-auth-user/security.ts';
import { inquirySchema } from './enterprise-inquiry-notify/security.ts';

const deniedUser = async () => { throw new Error('denied'); };
Deno.test('cron missing configuration never accepts a header', async () => {
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test', { headers: { 'x-cron-secret': 'fixture' } }), {}, deniedUser), false);
});
Deno.test('cron secret matches only the configured secret', async () => {
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test', { headers: { 'x-cron-secret': 'fixture' } }), { cron: 'fixture' }, deniedUser), true);
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test', { headers: { 'x-cron-secret': 'wrong' } }), { cron: 'fixture' }, deniedUser), false);
});
Deno.test('cron service bearer matches only the service credential', async () => {
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test', { headers: { Authorization: 'Bearer service-fixture' } }), { service: 'service-fixture' }, deniedUser), true);
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test', { headers: { Authorization: 'Bearer anon-fixture' } }), { service: 'service-fixture' }, deniedUser), false);
});
Deno.test('cron allows role-authorized callers and denies failed checks', async () => {
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test'), {}, async () => {}), true);
  assertEquals(await authorizeBackgroundRequest(new Request('https://example.test'), {}, deniedUser), false);
});
Deno.test('timing safe comparison rejects unequal keys including different lengths', async () => {
  assertEquals(await timingSafeEqual('key', 'key'), true);
  assertEquals(await timingSafeEqual('key', 'key-extra'), false);
  assertEquals(await timingSafeEqual('key', 'kez'), false);
});
Deno.test('recovery accepts only the two requested origins', () => {
  assertEquals(recoveryRedirect('https://tsiskvil.lovable.app/auth'), 'https://tsiskvil.lovable.app/reset-password');
  assertEquals(recoveryRedirect('https://talentos.space/auth'), 'https://talentos.space/reset-password');
  assertEquals(recoveryRedirect('https://talentos.space.attacker.test'), 'https://talentos.space/reset-password');
  assertEquals(recoveryRedirect('https://talentos.space@attacker.test'), 'https://talentos.space/reset-password');
  assertEquals(recoveryRedirect('http://talentos.space'), 'https://talentos.space/reset-password');
});
Deno.test('deletion blocks own account', () => assertEquals(deletionBlock('actor', ['actor'], ['actor', 'other']), 'self_deletion_forbidden'));
Deno.test('deletion blocks deleting all admins in a batch', () => assertEquals(deletionBlock('hr', ['a', 'b'], ['a', 'b']), 'last_admin_deletion_forbidden'));
Deno.test('deletion allows another account when an admin remains', () => assertEquals(deletionBlock('a', ['b'], ['a', 'b']), null));
const validInquiry = { company_name: 'Company', contact_person: 'Person', email: 'person@example.test', employee_count: 40 };
Deno.test('inquiry requires valid email', () => assertEquals(inquirySchema.safeParse({ ...validInquiry, email: 'invalid' }).success, false));
Deno.test('inquiry employee count must be a positive number', () => {
  assertEquals(inquirySchema.safeParse({ ...validInquiry, employee_count: '40' }).success, false);
  assertEquals(inquirySchema.safeParse({ ...validInquiry, employee_count: 0 }).success, false);
  assertEquals(inquirySchema.safeParse(validInquiry).success, true);
});
Deno.test('inquiry enforces 2000 character maximum', () => {
  assertEquals(inquirySchema.safeParse({ ...validInquiry, message: 'x'.repeat(2000) }).success, true);
  assertEquals(inquirySchema.safeParse({ ...validInquiry, message: 'x'.repeat(2001) }).success, false);
});
Deno.test('inquiry strips control characters', () => assertEquals(inquirySchema.parse({ ...validInquiry, message: 'hello\u0000world' }).message, 'helloworld'));