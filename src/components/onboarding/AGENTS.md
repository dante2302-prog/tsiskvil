# Onboarding guide
- Keep the setup guide as a personal, user-scoped localStorage checklist under the app-level provider; it must never write business records or execute form actions.
- Gate the guide to verified Admin/HR roles and prevent HR navigation/completion for admin-only steps; skipping must remain distinct from completion.
- Use the static bilingual step catalog with LanguageContext and existing controls; reserve space for floating assistance so the guide never obstructs page forms.- NewOnboardingDialog is the employee-onboarding workflow (not the guide): Admin/HR create records via RLS-scoped inserts and seed task rows from the chosen template.
