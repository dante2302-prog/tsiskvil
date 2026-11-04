import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src'), 'npm:zod@3.25.76': path.resolve(__dirname, 'node_modules/zod/index.js') } },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'supabase/functions/_shared/tbilisiTime.test.ts', 'supabase/functions/_shared/cronRunLog.test.ts', 'supabase/functions/_shared/notifyOnce.test.ts', 'supabase/functions/auto-checkout/decide.test.ts'], pool: 'forks', poolOptions: { forks: { singleFork: true } } },
});