import { describe, expect, it } from 'vitest';
import { parseAction, signAction, verifyAction } from '../../supabase/functions/auto-resolve-ticket/actions';
import { escapeTelegram } from '../../supabase/functions/send-channel-notification/security';
import { allowedSigningUrl, canSendSigningEmail } from '../../supabase/functions/send-signify-signature-email/security';
import { canDecideLeave } from '../../supabase/functions/ai-assistant/leaveAuthorization';

const id = '11111111-1111-4111-8111-111111111111';
const action = { description: 'Close test ticket', type: 'update' as const, table: 'support_tickets' as const, filters: { id }, values: { status: 'closed' as const } };
describe('confirmed ticket action restrictions', () => {
  it('allows the fixed ticket status update', () => expect(parseAction(action).success).toBe(true));
  it('rejects salary changes', () => expect(parseAction({ ...action, table: 'employees', values: { salary: 9000 } }).success).toBe(false));
  it('rejects leave decisions outside the approval workflow', () => expect(parseAction({ ...action, table: 'leave_requests' }).success).toBe(false));
  it('requires an exact ID filter', () => expect(parseAction({ ...action, filters: { status: 'open' } }).success).toBe(false));
  it('rejects extra values', () => expect(parseAction({ ...action, values: { status: 'closed', created_by: id } }).success).toBe(false));
  it('rejects insert operations', () => expect(parseAction({ ...action, type: 'insert' }).success).toBe(false));
  it('rejects mismatched caller', async () => { const token = await signAction(action, id, 'admin', 'test-secret', 1000); expect(await verifyAction(token, id, 'other', 'test-secret', 1001)).toBeNull(); });
  it('rejects mismatched ticket', async () => { const token = await signAction(action, id, 'admin', 'test-secret', 1000); expect(await verifyAction(token, 'other', 'admin', 'test-secret', 1001)).toBeNull(); });
  it('expires after 15 minutes', async () => { const token = await signAction(action, id, 'admin', 'test-secret', 1000); expect(await verifyAction(token, id, 'admin', 'test-secret', 901000)).toBeNull(); });
  it('rejects tampered tokens', async () => { const token = await signAction(action, id, 'admin', 'test-secret'); expect(await verifyAction(`A${token.slice(1)}`, id, 'admin', 'test-secret')).toBeNull(); });
  it('accepts a valid unchanged token', async () => { const token = await signAction(action, id, 'admin', 'test-secret'); expect(await verifyAction(token, id, 'admin', 'test-secret')).toEqual(action); });
});
describe('outbound signing and channels', () => {
  it('escapes Telegram HTML', () => expect(escapeTelegram('<b>A & B</b>')).toBe('&lt;b&gt;A &amp; B&lt;/b&gt;'));
  it.each(['https://signify.ge/x', 'https://portal.signifyapp.com/x'])('accepts official host %s', url => expect(allowedSigningUrl(url)).toBe(true));
  it.each(['https://portal.signifyapp.com.evil.test', 'http://signify.ge', 'https://user@signify.ge', 'https://evil.test', 'https://signify.ge:9999'])('rejects unsafe signing URL %s', url => expect(allowedSigningUrl(url)).toBe(false));
  it('rejects unrelated employee senders', () => expect(canSendSigningEmail(['employee'], 'one', 'two')).toBe(false));
  it('allows the verified initiator', () => expect(canSendSigningEmail(['employee'], 'one', 'one')).toBe(true));
  it.each(['admin', 'hr_manager'])('allows %s sender', role => expect(canSendSigningEmail([role], 'one', 'two')).toBe(true));
});
const leave = { userId: 'manager', role: 'department_manager', applicantUserId: 'employee', callerEmployeeId: 'mgr-id', applicantEmployeeId: 'emp-id', managesDepartment: true, status: 'pending', decision: 'approved' };
describe('assistant leave authorization', () => {
  it('blocks self approval', () => expect(canDecideLeave({ ...leave, applicantUserId: 'manager' })).toBe(false));
  it('blocks same employee even without linked applicant user ID', () => expect(canDecideLeave({ ...leave, applicantEmployeeId: 'mgr-id', applicantUserId: null })).toBe(false));
  it('blocks other departments', () => expect(canDecideLeave({ ...leave, managesDepartment: false })).toBe(false));
  it('allows own department manager', () => expect(canDecideLeave(leave)).toBe(true));
  it('blocks ordinary employees', () => expect(canDecideLeave({ ...leave, role: 'employee' })).toBe(false));
  it.each(['admin', 'hr_manager'])('allows %s to decide other employees', role => expect(canDecideLeave({ ...leave, role, managesDepartment: false })).toBe(true));
  it('blocks nonpending requests', () => expect(canDecideLeave({ ...leave, status: 'approved' })).toBe(false));
  it('rejects invalid decisions', () => expect(canDecideLeave({ ...leave, decision: 'oops' })).toBe(false));
});