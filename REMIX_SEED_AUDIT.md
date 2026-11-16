# Remix seed audit and table classification

Read-only audit, 2026-11-16. Inventory: **213 live public base tables**, all with RLS enabled at inspection. No personal records were fetched, copied, deleted or seeded. This document is a review, not permission to copy live reference rows.

## Findings and limits

- Earlier claims that all migrations contain only reference data, or that there are only 56 relevant tables, were incorrect.
- `20251116112656_…` creates four sample `objectives` and its DO block creates twelve `key_results`. These are tenant operational data, not reference data. An empty-instance guarantee is **blocked** until a reviewed fresh-install-only approach removes those seeds without modifying the original or silently rewriting migration history.
- `20260528123315_…` pre-creates HQ in `branches`. This is an ambiguous organization default, not a universally empty table.
- `20260528035133_…`, `20260922081619_…`, `20260924181539_…` contain auth-user-dependent employee/admin backfills. They do not create auth users and should no-op against empty `auth.users`, but retain original-specific identifiers. Do not execute them as independent provisioning scripts or copy their identifiers to a seed.
- `20260815191818_…` inserts per-diem and hotel limits plus a disabled benchmark preference. These are sample policies, **not verified legal norms**.
- `20260924192400_…` creates three active workflows. `20251212044808_…` seeds cash/leave rewards. SMS defaults include enabled delivery types. These require review rather than classification as automatically safe references.
- `20260922052117_…` inserts an original-instance push endpoint into `private.push_config`. A public-only parity check will not detect copied runtime endpoints. New instances must initialize their own runtime configuration and secrets; no private values are exported here.
- `seed_tenant_defaults` is a service-only function definition, not an immediately executed seed. The existing wizard calls it to create HQ, six leave types, thirteen fixed-date holidays, three schedules, five departments/nine positions and company feature assignments when needed. This audit does not invoke or modify it.
- No migration history, UI, formula, constant, RLS policy, trigger, function, storage policy or original data was changed by this audit. No generic baseline was silently refreshed.
- A real fresh Remix, from-scratch migration replay, function deployment, provider settings, file isolation and publication are still unverified. SQL counts alone are **not** a guarantee of full equivalence.

## Classification policy

- Approved 2026-11-16: wizard-only generic HQ/departments/positions, expense categories, holidays and schedules. Per-diem/hotel rates were not selected. Approval does not authorize copying tenant rows or changing protected migration history; implementation of fresh-only seed relocation remains pending.
- **reference**: only vetted version-controlled generic entries may stay; the table can still contain tenant customizations, so never bulk-copy its live rows.
- **review_required**: no new seed until approved; existing legacy seeds remain unchanged and are explicitly tracked above.
- **empty**: no original rows. Before wizard: zero tenant/person/runtime rows; after wizard, only new-instance records are allowed. Empty runtime tables may later accumulate new-instance job logs/cache/config naturally.

The machine-readable list is `scripts/remix-table-classification.json`; unlisted tables must be reviewed, never automatically treated as reference.

## Every public table

| Table | Classification | Reason / handling |
|---|---|---|
| `academy_progress` | empty | No original-instance rows; new instance creates its own records. |
| `account_lockouts` | empty | No original-instance rows; new instance creates its own records. |
| `advertisements` | empty | No original-instance rows; new instance creates its own records. |
| `ai_document_templates` | review_required | Only vetted generic text with no tenant/user/provider values may qualify as reference. |
| `ai_generated_documents` | empty | No original-instance rows; new instance creates its own records. |
| `ai_response_cache` | empty | No original-instance rows; new instance creates its own records. |
| `announcements` | empty | No original-instance rows; new instance creates its own records. |
| `app_user_connections` | empty | No original-instance rows; new instance creates its own records. |
| `approval_chain_steps` | empty | No original-instance rows; new instance creates its own records. |
| `approval_chains` | empty | No original-instance rows; new instance creates its own records. |
| `approval_requests` | empty | No original-instance rows; new instance creates its own records. |
| `approval_step_decisions` | empty | No original-instance rows; new instance creates its own records. |
| `assets` | empty | No original-instance rows; new instance creates its own records. |
| `attendance` | empty | No original-instance rows; new instance creates its own records. |
| `attendance_archive` | empty | No original-instance rows; new instance creates its own records. |
| `attendance_confirmations` | empty | No original-instance rows; new instance creates its own records. |
| `attendance_devices` | empty | No original-instance rows; new instance creates its own records. |
| `audit_logs` | empty | No original-instance rows; new instance creates its own records. |
| `audit_logs_archive` | empty | No original-instance rows; new instance creates its own records. |
| `background_job_config` | empty | Runtime secrets/instance URLs must not copy; initialize safely in the new instance. |
| `backup_history` | empty | No original-instance rows; new instance creates its own records. |
| `backup_schedules` | empty | No original-instance rows; new instance creates its own records. |
| `badges` | reference | Only versioned generic catalog entries; never copy live rows. |
| `benchmark_opt_in` | empty | Legacy disabled row still includes region/size-band organization defaults. |
| `benefit_plans` | empty | No original-instance rows; new instance creates its own records. |
| `benefit_types` | reference | Only versioned generic catalog entries; never copy live rows. |
| `branch_transfers` | empty | No original-instance rows; new instance creates its own records. |
| `branches` | review_required | Legacy migration pre-creates HQ; wizard also has a fallback. Hold new seed changes for approval. |
| `budget_expenses` | empty | No original-instance rows; new instance creates its own records. |
| `budget_plans` | empty | No original-instance rows; new instance creates its own records. |
| `business_trip_requests` | empty | No original-instance rows; new instance creates its own records. |
| `call_recordings` | empty | No original-instance rows; new instance creates its own records. |
| `candidates` | empty | No original-instance rows; new instance creates its own records. |
| `career_events` | empty | No original-instance rows; new instance creates its own records. |
| `challenge_participants` | empty | No original-instance rows; new instance creates its own records. |
| `changelog_items` | reference | Only versioned generic catalog entries; never copy live rows. |
| `changelog_releases` | reference | Only versioned generic catalog entries; never copy live rows. |
| `chat_messages` | empty | No original-instance rows; new instance creates its own records. |
| `chat_participants` | empty | No original-instance rows; new instance creates its own records. |
| `chat_rooms` | empty | No original-instance rows; new instance creates its own records. |
| `companies` | empty | Must be empty before wizard; wizard creates this instance company only. |
| `company_features` | empty | No original-instance rows; new instance creates its own records. |
| `company_packages` | empty | No original-instance rows; new instance creates its own records. |
| `compensation` | empty | No original-instance rows; new instance creates its own records. |
| `compliance_monitoring` | empty | No original-instance rows; new instance creates its own records. |
| `compliance_reports` | empty | No original-instance rows; new instance creates its own records. |
| `compliance_snapshots` | empty | No original-instance rows; new instance creates its own records. |
| `contacts` | empty | No original-instance rows; new instance creates its own records. |
| `contract_templates` | review_required | Only vetted generic text with no company/signatory/user fields may qualify as reference. |
| `contracts` | empty | No original-instance rows; new instance creates its own records. |
| `cron_run_log` | empty | No original-instance rows; new instance creates its own records. |
| `custom_roles` | empty | No original-instance rows; new instance creates its own records. |
| `data_breaches` | empty | No original-instance rows; new instance creates its own records. |
| `data_classifications` | reference | Only versioned generic catalog entries; never copy live rows. |
| `data_processing_agreements` | empty | No original-instance rows; new instance creates its own records. |
| `data_retention_policies` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `deals` | empty | No original-instance rows; new instance creates its own records. |
| `deduction_types` | reference | Only versioned generic catalog entries; never copy live rows. |
| `departments` | review_required | Wizard creates five departments only if empty; decision pending. |
| `device_tokens` | empty | No original-instance rows; new instance creates its own records. |
| `disciplinary_actions` | empty | No original-instance rows; new instance creates its own records. |
| `document_policies` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `document_signatures` | empty | No original-instance rows; new instance creates its own records. |
| `document_templates` | review_required | Generic text must be reviewed; tenant-owned custom templates must not copy. |
| `documents` | empty | No original-instance rows; new instance creates its own records. |
| `dpia_assessments` | empty | No original-instance rows; new instance creates its own records. |
| `dpo_activities` | empty | No original-instance rows; new instance creates its own records. |
| `dsr_requests` | empty | No original-instance rows; new instance creates its own records. |
| `email_send_log` | empty | No original-instance rows; new instance creates its own records. |
| `email_send_state` | empty | No original-instance rows; new instance creates its own records. |
| `email_unsubscribe_tokens` | empty | No original-instance rows; new instance creates its own records. |
| `employee_badges` | empty | No original-instance rows; new instance creates its own records. |
| `employee_benefit_enrollments` | empty | No original-instance rows; new instance creates its own records. |
| `employee_benefits` | empty | No original-instance rows; new instance creates its own records. |
| `employee_certifications` | empty | No original-instance rows; new instance creates its own records. |
| `employee_deductions` | empty | No original-instance rows; new instance creates its own records. |
| `employee_evaluations` | empty | No original-instance rows; new instance creates its own records. |
| `employee_feedback` | empty | No original-instance rows; new instance creates its own records. |
| `employee_goals` | empty | No original-instance rows; new instance creates its own records. |
| `employee_group_daily_limits` | empty | No original-instance rows; new instance creates its own records. |
| `employee_group_members` | empty | No original-instance rows; new instance creates its own records. |
| `employee_groups` | empty | No original-instance rows; new instance creates its own records. |
| `employee_history` | empty | No original-instance rows; new instance creates its own records. |
| `employee_immigration` | empty | No original-instance rows; new instance creates its own records. |
| `employee_onboarding` | empty | No original-instance rows; new instance creates its own records. |
| `employee_points` | empty | No original-instance rows; new instance creates its own records. |
| `employee_risk_assessments` | empty | No original-instance rows; new instance creates its own records. |
| `employee_role_fit` | empty | No original-instance rows; new instance creates its own records. |
| `employee_schedules` | empty | No original-instance rows; new instance creates its own records. |
| `employee_skills` | empty | No original-instance rows; new instance creates its own records. |
| `employees` | empty | Historical auth-user backfills are conditional, but contain original-instance identifiers; never use them as seed. |
| `encrypted_employee_data` | empty | No original-instance rows; new instance creates its own records. |
| `encryption_access_log` | empty | No original-instance rows; new instance creates its own records. |
| `enterprise_api_keys` | empty | No original-instance rows; new instance creates its own records. |
| `enterprise_inquiries` | empty | No original-instance rows; new instance creates its own records. |
| `enterprise_sync_log` | empty | No original-instance rows; new instance creates its own records. |
| `esim_plans` | reference | Only versioned generic catalog entries; never copy live rows. |
| `esim_requests` | empty | No original-instance rows; new instance creates its own records. |
| `events` | empty | No original-instance rows; new instance creates its own records. |
| `expense_categories` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `expense_requests` | empty | No original-instance rows; new instance creates its own records. |
| `feature_definitions` | reference | Only versioned generic catalog entries; never copy live rows. |
| `feature_packages` | reference | Only versioned generic catalog entries; never copy live rows. |
| `group_capacity_breaches` | empty | No original-instance rows; new instance creates its own records. |
| `herio_candidates` | empty | No original-instance rows; new instance creates its own records. |
| `herio_jobs` | empty | No original-instance rows; new instance creates its own records. |
| `herio_sync_log` | empty | No original-instance rows; new instance creates its own records. |
| `herio_user_credentials` | empty | No original-instance rows; new instance creates its own records. |
| `insurance_companies` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `integration_settings` | empty | No provider credentials or original instance endpoints may copy. |
| `job_board_postings` | empty | No original-instance rows; new instance creates its own records. |
| `job_descriptions` | empty | No original-instance rows; new instance creates its own records. |
| `job_vacancies` | empty | No original-instance rows; new instance creates its own records. |
| `key_results` | empty | Legacy DO block inserts sample results; fresh-empty blocker. |
| `knowledge_base` | empty | No original-instance rows; new instance creates its own records. |
| `lateness_records` | empty | No original-instance rows; new instance creates its own records. |
| `leave_requests` | empty | No original-instance rows; new instance creates its own records. |
| `leave_types` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `load_test_runs` | empty | No original-instance rows; new instance creates its own records. |
| `location_alerts` | empty | No original-instance rows; new instance creates its own records. |
| `login_attempts` | empty | No original-instance rows; new instance creates its own records. |
| `login_history` | empty | No original-instance rows; new instance creates its own records. |
| `medical_checkups` | empty | No original-instance rows; new instance creates its own records. |
| `notifications` | empty | No original-instance rows; new instance creates its own records. |
| `objectives` | empty | Legacy migration inserts four sample objectives and twelve key results; fresh-empty blocker. |
| `offboarding_processes` | empty | No original-instance rows; new instance creates its own records. |
| `offboarding_tasks` | empty | No original-instance rows; new instance creates its own records. |
| `offboarding_templates` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `office_locations` | empty | No original-instance rows; new instance creates its own records. |
| `onboarding_task_completion` | empty | No original-instance rows; new instance creates its own records. |
| `onboarding_tasks` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `onboarding_templates` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `organization_info` | empty | No original-instance rows; new instance creates its own records. |
| `overtime_presence_acknowledgments` | empty | No original-instance rows; new instance creates its own records. |
| `overtime_requests` | empty | No original-instance rows; new instance creates its own records. |
| `password_history` | empty | No original-instance rows; new instance creates its own records. |
| `password_policies` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `payroll` | empty | No original-instance rows; new instance creates its own records. |
| `payroll_components` | empty | No original-instance rows; new instance creates its own records. |
| `payroll_details` | empty | No original-instance rows; new instance creates its own records. |
| `payroll_runs` | empty | No original-instance rows; new instance creates its own records. |
| `pension_payments` | empty | No original-instance rows; new instance creates its own records. |
| `per_diem_rates` | review_required | Legacy 40/50 GEL defaults are not verified statutory rates; decision pending. |
| `performance_reviews` | empty | No original-instance rows; new instance creates its own records. |
| `point_transactions` | empty | No original-instance rows; new instance creates its own records. |
| `positions` | review_required | Wizard creates nine positions with departments; decision pending. |
| `pricing_inquiries` | empty | No original-instance rows; new instance creates its own records. |
| `processing_activities` | empty | No original-instance rows; new instance creates its own records. |
| `profiles` | empty | Auth-linked profile records must be empty before wizard. |
| `projects` | empty | No original-instance rows; new instance creates its own records. |
| `public_holidays` | review_required | Legacy dated seeds and wizard defaults exist; jurisdiction/year/branch-specific, decision pending. |
| `rate_limits` | empty | No original-instance rows; new instance creates its own records. |
| `recognitions` | empty | No original-instance rows; new instance creates its own records. |
| `review_cycles` | empty | No original-instance rows; new instance creates its own records. |
| `reward_catalog` | review_required | Legacy sample cash/leave rewards create organization commitments; not generic system definitions. |
| `reward_redemptions` | empty | No original-instance rows; new instance creates its own records. |
| `role_permissions` | empty | No original-instance rows; new instance creates its own records. |
| `rsge_exports` | empty | No original-instance rows; new instance creates its own records. |
| `safety_training_records` | empty | No original-instance rows; new instance creates its own records. |
| `salary_benchmarks` | empty | No original-instance rows; new instance creates its own records. |
| `salary_history` | empty | No original-instance rows; new instance creates its own records. |
| `schedule_templates` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `security_events` | empty | No original-instance rows; new instance creates its own records. |
| `security_incidents` | empty | No original-instance rows; new instance creates its own records. |
| `sensitive_data_access_log` | empty | No original-instance rows; new instance creates its own records. |
| `service_trips` | empty | No original-instance rows; new instance creates its own records. |
| `shift_schedules` | empty | No original-instance rows; new instance creates its own records. |
| `shift_templates` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `signify_signing_requests` | empty | No original-instance rows; new instance creates its own records. |
| `signify_user_tokens` | empty | No original-instance rows; new instance creates its own records. |
| `skills` | reference | Only versioned generic catalog entries; never copy live rows. |
| `smart_academy_enrollments` | empty | No original-instance rows; new instance creates its own records. |
| `sms_logs` | empty | No original-instance rows; new instance creates its own records. |
| `sms_notification_settings` | review_required | Legacy seeds enable emergency/signature SMS; delivery preference is organization-specific. |
| `support_tickets` | empty | No original-instance rows; new instance creates its own records. |
| `suppressed_emails` | empty | No original-instance rows; new instance creates its own records. |
| `talentos_webhook_events` | empty | No original-instance rows; new instance creates its own records. |
| `task_attachments` | empty | No original-instance rows; new instance creates its own records. |
| `task_comments` | empty | No original-instance rows; new instance creates its own records. |
| `tasks` | empty | No original-instance rows; new instance creates its own records. |
| `team_challenges` | empty | No original-instance rows; new instance creates its own records. |
| `tn_application_sync` | empty | No original-instance rows; new instance creates its own records. |
| `tn_job_sync` | empty | No original-instance rows; new instance creates its own records. |
| `training_courses` | review_required | Tenant-customizable defaults: hold seed changes until reviewed. |
| `training_enrollments` | empty | No original-instance rows; new instance creates its own records. |
| `training_participants` | empty | No original-instance rows; new instance creates its own records. |
| `training_sessions` | empty | No original-instance rows; new instance creates its own records. |
| `travel_bookings` | empty | No original-instance rows; new instance creates its own records. |
| `travel_policy_limits` | review_required | Legacy 200/250 GEL limits are organization policy, not verified statutory norms. |
| `travel_vendors` | empty | No original-instance rows; new instance creates its own records. |
| `ui_texts` | reference | Only versioned generic catalog entries; never copy live rows. |
| `user_branch_access` | empty | No original-instance rows; new instance creates its own records. |
| `user_consents` | empty | No original-instance rows; new instance creates its own records. |
| `user_custom_roles` | empty | No original-instance rows; new instance creates its own records. |
| `user_favorites` | empty | No original-instance rows; new instance creates its own records. |
| `user_presence` | empty | No original-instance rows; new instance creates its own records. |
| `user_roles` | empty | Role enum is schema; role assignments are data and must be empty before wizard. |
| `vehicle_requests` | empty | No original-instance rows; new instance creates its own records. |
| `video_call_participants` | empty | No original-instance rows; new instance creates its own records. |
| `video_calls` | empty | No original-instance rows; new instance creates its own records. |
| `video_tutorials` | reference | Only versioned generic catalog entries; never copy live rows. |
| `webrtc_signals` | empty | No original-instance rows; new instance creates its own records. |
| `wellness_checkins` | empty | No original-instance rows; new instance creates its own records. |
| `wellness_survey_responses` | empty | No original-instance rows; new instance creates its own records. |
| `wellness_surveys` | empty | No original-instance rows; new instance creates its own records. |
| `wiki_page_comments` | empty | No original-instance rows; new instance creates its own records. |
| `wiki_page_versions` | empty | No original-instance rows; new instance creates its own records. |
| `wiki_pages` | empty | No original-instance rows; new instance creates its own records. |
| `wiki_spaces` | review_required | Legacy generic categories exist; customized names/owners must not copy. |
| `work_schedules` | empty | No original-instance rows; new instance creates its own records. |
| `work_time_form_generations` | empty | No original-instance rows; new instance creates its own records. |
| `workflow_runs` | empty | No original-instance rows; new instance creates its own records. |
| `workflows` | review_required | Legacy seeds create three ACTIVE automations; definitions of functions are preserved, activation needs approval. |

## Top-level INSERT inventory

Statements outside dollar-quoted bodies; DO/function-body inserts are separately discussed above. This inventory is not a complete SQL parser or a from-scratch execution proof. Storage bucket definitions are schema/configuration, not stored objects.

| Migration | Target |
|---|---|
| `supabase/migrations/20251022095150_1722994f-9814-4ecd-bf70-b0f07f49e26d.sql` | `storage.buckets` |
| `supabase/migrations/20251023202629_1b629a40-e434-4fcc-a08b-aa851ec369f1.sql` | `storage.buckets` |
| `supabase/migrations/20251029024807_764307bb-1506-431b-8453-540a548a371f.sql` | `public.ui_texts` |
| `supabase/migrations/20251030025153_d946dabb-06bb-4cad-9749-6b1aeacd2c3c.sql` | `storage.buckets` |
| `supabase/migrations/20251031132229_5ba3a390-abad-4d5f-9f4e-0c4f9cf9a6de.sql` | `public.data_classifications` |
| `supabase/migrations/20251101160359_c9b50b51-a1ae-48c8-bd81-080e886ecd3b.sql` | `public.benefit_types` |
| `supabase/migrations/20251101160359_c9b50b51-a1ae-48c8-bd81-080e886ecd3b.sql` | `public.deduction_types` |
| `supabase/migrations/20251111181949_19059b5a-7a41-4ee1-9aae-20b77deea70d.sql` | `public.shift_templates` |
| `supabase/migrations/20251111182806_f183eaea-7ef5-4c10-86c5-6933d88ed4af.sql` | `public.public_holidays` |
| `supabase/migrations/20251112070851_af5f7196-a3e7-4a31-a927-fe43122c8bcf.sql` | `public.sms_notification_settings` |
| `supabase/migrations/20251112082617_d4783049-6341-4043-ac83-6503347eccb7.sql` | `public.schedule_templates` |
| `supabase/migrations/20251112083127_4880d9de-4081-446f-b85e-06cbb531ad7d.sql` | `public.schedule_templates` |
| `supabase/migrations/20251112083257_5bb16089-676a-4366-892b-14ce1ebf1ce8.sql` | `public.schedule_templates` |
| `supabase/migrations/20251112151759_67b4c996-6efe-44a4-8024-54abba117dd0.sql` | `sms_notification_settings` |
| `supabase/migrations/20251114104643_5ef522e1-2e31-433b-8956-f4b4ced87d8d.sql` | `storage.buckets` |
| `supabase/migrations/20251114105934_d4949fc2-afc2-4aac-9dc0-3b05d135ba00.sql` | `public.contract_templates` |
| `supabase/migrations/20251116112656_8c8bd9af-5c1d-4751-b20b-bc842a382a08.sql` | `public.objectives` |
| `supabase/migrations/20251212044808_8255dbbe-b533-4faf-a0ee-a2b44333ec4d.sql` | `public.badges` |
| `supabase/migrations/20251212044808_8255dbbe-b533-4faf-a0ee-a2b44333ec4d.sql` | `public.reward_catalog` |
| `supabase/migrations/20260313111400_07ab9b83-6927-4ebd-8382-c64818fa35e8.sql` | `public.esim_plans` |
| `supabase/migrations/20260314195318_3cea4fac-5620-4684-9ea3-9ea96371d1ae.sql` | `storage.buckets` |
| `supabase/migrations/20260315154532_5fb6ba27-be3c-40ed-9960-21c3b041b9c1.sql` | `public.feature_packages` |
| `supabase/migrations/20260315154532_5fb6ba27-be3c-40ed-9960-21c3b041b9c1.sql` | `public.feature_definitions` |
| `supabase/migrations/20260528035133_63876226-4bb0-4f42-96ea-e97d6438fd75.sql` | `public.employees` |
| `supabase/migrations/20260528123315_f2ea3c98-2f12-4ce9-8888-0d66e8a39b1b.sql` | `public.branches` |
| `supabase/migrations/20260528123315_f2ea3c98-2f12-4ce9-8888-0d66e8a39b1b.sql` | `public.user_branch_access` |
| `supabase/migrations/20260528171839_22114d77-7806-4235-b19e-3f7ae870ccfa.sql` | `public.wiki_spaces` |
| `supabase/migrations/20260528174845_b94e970f-fbd9-4fab-aaf7-92296417f6e6.sql` | `public.ai_document_templates` |
| `supabase/migrations/20260815191818_4deb52f3-dc63-489e-9c86-2c6840ac81f9.sql` | `public.per_diem_rates` |
| `supabase/migrations/20260815191818_4deb52f3-dc63-489e-9c86-2c6840ac81f9.sql` | `public.travel_policy_limits` |
| `supabase/migrations/20260815191818_4deb52f3-dc63-489e-9c86-2c6840ac81f9.sql` | `public.benchmark_opt_in` |
| `supabase/migrations/20260922052117_743f29a4-43dc-48b0-8a93-984d95792f08.sql` | `private.push_config` |
| `supabase/migrations/20260922081619_5aa99727-f219-4cc8-9854-b114a992e4ef.sql` | `public.employees` |
| `supabase/migrations/20260922081619_5aa99727-f219-4cc8-9854-b114a992e4ef.sql` | `public.user_roles` |
| `supabase/migrations/20260924181539_a43c1a2a-b9f2-401a-ba6a-ece347927040.sql` | `public.user_roles` |
| `supabase/migrations/20260924192400_1f81985a-8a92-48e0-8c4a-7b5f8c1dbf4a.sql` | `workflows` |
| `supabase/migrations/20260924192400_1f81985a-8a92-48e0-8c4a-7b5f8c1dbf4a.sql` | `workflows` |
| `supabase/migrations/20260924192400_1f81985a-8a92-48e0-8c4a-7b5f8c1dbf4a.sql` | `workflows` |
| `supabase/migrations/20260924192754_0629b2a3-01f0-4005-a443-f41757b7d53f.sql` | `public.skills` |
