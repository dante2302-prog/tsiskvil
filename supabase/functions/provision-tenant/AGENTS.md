# First-run setup
- Validate frontend and edge requests with schema.ts; the first-admin password minimum is enforced on both sides so copies retain it.
- Run optional starter seeding only inside first-run provisioning through a service-only RPC; never copy personal records or call demo seeding.
- Existing-admin and serialized bootstrap checks remain mandatory; never unlock setup or provision a second company to test the source project.
- Preserve the legacy two-argument seed RPC; use the explicit three-argument variant for the setup choice so existing callers do not change.