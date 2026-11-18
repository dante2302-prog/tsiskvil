import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const query = (sql: string) => JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', sql], { encoding: 'utf8' })).rows;

describe.skipIf(process.env.RUN_EMPLOYEE_REMINDER_TESTS !== '1')('deployed employee reminder access', () => {
  it('allows Admin/HR management and employee-only own reads through UUID links', () => {
    const policies = query("SELECT policyname,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='employee_reminders' ORDER BY policyname");
    expect(policies).toHaveLength(2);
    const manage = policies.find((policy: { policyname: string }) => policy.policyname === 'Admin/HR manage employee reminders');
    const own = policies.find((policy: { policyname: string }) => policy.policyname === 'Employees view own reminders');
    expect(manage.cmd).toBe('ALL');
    expect(manage.qual).toContain("'admin'");
    expect(manage.qual).toContain("'hr_manager'");
    expect(own.cmd).toBe('SELECT');
    expect(own.qual).toContain('e.user_id = auth.uid()');
    expect(own.qual).not.toContain('email');
  });

  it('does not expose the table to anonymous users', () => {
    const [access] = query("SELECT has_table_privilege('anon','public.employee_reminders','SELECT') AS anon_select,has_table_privilege('authenticated','public.employee_reminders','INSERT') AS authenticated_insert");
    expect(access.anon_select).toBe(false);
    expect(access.authenticated_insert).toBe(true);
  });

  it('attaches metadata preparation before both inserts and updates', () => {
    const [trigger] = query("SELECT pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='employee_reminders' AND t.tgname='trg_prepare_employee_reminder'");
    expect(trigger.definition).toContain('BEFORE INSERT OR UPDATE');
    expect(trigger.definition).toMatch(/(public\.)?prepare_employee_reminder\(\)/);
  });

  it('resets delivery tracking when due time or status changes', () => {
    const [fn] = query("SELECT pg_get_functiondef('public.prepare_employee_reminder()'::regprocedure) AS definition");
    expect(fn.definition).toContain('NEW.remind_at IS DISTINCT FROM OLD.remind_at OR NEW.status IS DISTINCT FROM OLD.status');
    expect(fn.definition).toContain('NEW.notification_sent_at := NULL');
  });
});
