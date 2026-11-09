import { describe, expect, it } from 'vitest';
import { safeAuthRedirect } from './safeAuthRedirect';
import { resolveKeyMaterial } from '../../supabase/functions/_shared/herio-crypto';
import { ALL_TABLES, validateTables, validRestoreData } from '../../supabase/functions/database-backup/tables';
import { GENERIC_ERROR, sanitizeErrorPayload, withSafeErrors } from '../../supabase/functions/_shared/safeErrors';

const origin = 'https://test.talentos.ge';
describe('same-origin login redirect', () => {
  it('keeps the same-origin path, query and hash', () => expect(safeAuthRedirect('/employees?q=1#details', origin)).toBe('/employees?q=1#details'));
  it('normalizes same-origin absolute URLs into paths', () => expect(safeAuthRedirect(`${origin}/employees`, origin)).toBe('/employees'));
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)', 'https://test.talentos.ge.evil.test', 'https://[invalid', `${origin}//evil.test`])('rejects external/malformed redirect %s', next => expect(safeAuthRedirect(next, origin)).toBe('/'));
});
describe('exact AES-256 key length', () => {
  it.each([1, 16, 31, 33, 64])('rejects %i decoded bytes', size => expect(() => resolveKeyMaterial(btoa('a'.repeat(size)))).toThrow());
  it('accepts 32 decoded bytes', () => expect(resolveKeyMaterial(btoa('a'.repeat(32))).length).toBe(32));
  it('accepts 32-byte hex', () => expect(resolveKeyMaterial('ab'.repeat(32)).length).toBe(32));
  it('rejects 32 characters that are more than 32 UTF-8 bytes', () => expect(() => resolveKeyMaterial('ა'.repeat(32))).toThrow());
});
describe('backup table boundaries', () => {
  it('exports allowlisted employee data', () => expect(validateTables(['employees'])).toBe(true));
  it('restores allowlisted employee data', () => expect(validRestoreData({ employees: { rows: [{ id: 'test' }] } })).toBe(true));
  it.each(['signify_user_tokens', 'integration_settings', 'background_job_config', 'herio_user_credentials', 'app_user_connections'])('never exports or restores %s', table => {
    expect(validateTables([table])).toBe(false);
    expect(validateTables([table], true)).toBe(false);
    expect(ALL_TABLES.includes(table)).toBe(false);
  });
  it.each(['audit_logs', 'user_roles'])('never restores %s, including mixed payloads', table => expect(validRestoreData({ employees: { rows: [] }, [table]: { rows: [] } })).toBe(false));
  it('rejects syntactically valid unlisted names', () => expect(validateTables(['private_keys'])).toBe(false));
  it('rejects malformed rows before any writes', () => expect(validRestoreData({ employees: { rows: ['bad'] } })).toBe(false));
});
describe('edge response error masking', () => {
  it('removes provider bodies and database details', () => expect(sanitizeErrorPayload({ error: 'PRIVATE_SQL', details: { token: 'PRIVATE_TOKEN' } })).toEqual({ error: GENERIC_ERROR }));
  it('retains only stable failure controls', () => expect(sanitizeErrorPayload({ success: false, code: 'employee_already_exists', error: 'PRIVATE' })).toEqual({ success: false, code: 'employee_already_exists', error: GENERIC_ERROR }));
  it('masks nested errors and partial-success upload diagnostics', () => expect(JSON.stringify(sanitizeErrorPayload({ results: [{ error: 'PRIVATE' }], uploadError: 'PRIVATE' }))).not.toContain('PRIVATE'));
  it('preserves successful business data', () => expect(sanitizeErrorPayload({ records: 2, skipped: 3 })).toEqual({ records: 2, skipped: 3 }));
  it('logs original details but returns generic errors with CORS/status', async () => {
    const logs: unknown[] = [];
    const handler = withSafeErrors('test', () => new Response(JSON.stringify({ error: 'PRIVATE_SQL' }), { status: 403, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }), (_, detail) => { logs.push(detail); });
    const response = await handler(new Request('https://example.test'));
    expect(response.status).toBe(403);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(await response.json()).toEqual({ error: GENERIC_ERROR });
    expect(logs).toEqual([{ error: 'PRIVATE_SQL' }]);
  });
  it('masks non-JSON upstream errors', async () => {
    const response = await withSafeErrors('test', () => new Response('PRIVATE_UPSTREAM', { status: 502 }), () => {})(new Request('https://example.test'));
    expect(await response.json()).toEqual({ error: GENERIC_ERROR });
  });
  it('masks uncaught exceptions', async () => {
    const response = await withSafeErrors('test', () => { throw new Error('PRIVATE'); }, () => {})(new Request('https://example.test'));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: GENERIC_ERROR });
  });
});