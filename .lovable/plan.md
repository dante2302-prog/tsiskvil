# FindMe consultations next to Smart Academy in Training

## What the user gets
A new "FindMe" tab on the Training page, beside "Smart Academy". There employees can:
1. Browse FindMe specialists, open a profile and see their free time slots.
2. Sign in to FindMe or create a FindMe account (accept the terms, then enter the email confirmation code).
3. Pick a time slot and pay on FindMe's payment page. The slot is held for 30 minutes. FindMe creates the booking and sends the video link by email only after payment succeeds.
4. See their consultation history. Cancelling and joining a session happen on FindMe with the same account.

All text in Georgian and English. Errors show plain messages, for example "this time is already taken" (409) or "too many requests, try again later" (429).

## Security
- The partner key will be stored as a backend secret, never in app code. It currently sits in plain text in the uploaded document. Once the integration is live, ask FindMe to issue a new key.
- The browser never calls FindMe directly. All calls go through one backend function that adds the partner headers.
- The function only accepts signed-in TalentOS users and only allows the documented FindMe paths.
- The user's FindMe login token is kept only in their browser session. It is not saved in our database, and passwords are never stored.

## Technical details
- Secrets: `FINDME_PARTNER_ID`, `FINDME_PARTNER_KEY`.
- New edge function `findme-proxy`: validates the JWT with getClaims, rate-limits requests, and uses a path whitelist: terms, auth/register, auth/verify-email, auth/login, specialists, specialists/:id, specialists/:id/slots, checkout, bookings, bookings/:id. It forwards an optional `X-FindMe-Token` as the Bearer token and passes FindMe status codes through.
- New `src/components/training/FindMeConsultations.tsx` (specialist list, slot picker for the next 14 days in ISO with timezone, auth dialog, history), plus a `TabsTrigger` in `Training.tsx`. The FindMe token lives in sessionStorage.
- Checkout: `window.location.href = checkoutUrl`.
- Only tested in preview. No real payment is made.
