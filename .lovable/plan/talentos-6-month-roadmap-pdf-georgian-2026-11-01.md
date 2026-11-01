# TalentOS — 6-month roadmap PDF (Georgian)

## What you get
A 2–3 page Georgian PDF, `TalentOS_საგზაო_რუკა.pdf`, in the TalentOS look (navy and indigo, Noto Sans Georgian). It covers November 2026 to April 2027.

## Contents
1. **Cover and where we are now**: the core HR, payroll, attendance, immigration, Enterprise API and security work that's already finished, plus load-test results.
2. **Timeline in 3 phases** (one row per two months):
   - **Nov–Dec 2026: Stability and trust.** Full testing of branch access with separate user accounts, an outside penetration test (Aikido), clearing the remaining security-scanner warnings, and checks on how much the app can handle.
   - **Jan–Feb 2027: Integrations.** Signing in with Microsoft (Entra ID), connectors for SAP SuccessFactors and Oracle built on the Enterprise API, bank payroll-transfer files, and the SOLO Bank partnership pilot.
   - **Mar–Apr 2027: Growth and AI.** Smarter AI reminders and analytics, a better mobile app, more ready-made industry templates, and the first enterprise customers.
3. **Goals and KPIs** for each phase: number of customers, uptime, how many users the app can handle at once, and security certification steps.
4. **Risks and what's needed**: team, budget and partner approvals.

## Technical details
- Built from HTML and rendered to PDF with Playwright, then saved to `/mnt/documents`.
- Every page is converted to an image and checked for clipped Georgian text before delivery.
- No changes to the app itself.
