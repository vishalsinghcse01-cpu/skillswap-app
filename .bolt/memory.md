# Project memory

## Product intent & audience

- **SkillSwap**: a skill-exchange marketplace where members offer and book learning sessions using a credit-based economy instead of money.
- Core flows: marketplace discovery → booking → session completion → ratings, plus a mentor publishing flow.
- Audience appears to be students/learners in an academic demo context (a roll number, e.g. `24CS042`, is displayed in the UI; user must replace with their own before submission).

## Brand personality & voice

- Friendly, peer-to-peer, community-oriented tone (skill sharing among members).
- Copy should be honest about outcomes — e.g. cancellation messaging must accurately describe the actual full-vs-half refund rule rather than generic text.

## Visual design & UX direction

- Built with Tailwind CSS classes, React hooks, and `lucide-react` icons (Lucide used for logos).
- Layout patterns: card-based marketplace listings with search, filters, sorting, and rating display.
- Interactive patterns: modals for booking/offer details (modal shows a level badge), responsive layouts throughout, demo member switcher.
- Fully-booked slots and unavailable states need clear handling in the UI.
- Demo mode: a shared no-login dataset with demo member switching; data is server-persisted (Supabase) so it survives refresh.

## Decisions, constraints & rationale

- Stack: Vite + React (JSX), Tailwind, `lucide-react`; Supabase for persistence. No additional UI/icon packages without explicit request.
- Imports use `@/` path alias mapping to `src/` (see `.bolt/prompt` for full global instructions — not restated here).
- Supabase tables are protected by explicit RLS-style policies even under the no-login demo setup.
- Booking is atomic and validates: sufficient credits, no overlapping sessions, booking limits, no past slots, no self-booking.
- Cancellation keeps the booking in history; the same time slot reopens for other learners. Refunds follow a full-vs-half rule depending on timing — refund copy must match the real rule.
- Ratings are one-time per completed session; wallet keeps a transaction ledger of credit movements.
- Wallet must never store sensitive credentials; auth is intentionally absent (demo member switching instead), so no secure credential storage is required yet.

## Open questions & assumptions

- Placeholder roll number (`24CS042`) is shown in the UI; user intends to replace it with their real one before submission — confirm whether it should be configurable via settings instead.
- Refund rule details (exact timing thresholds for full vs. half credit refund) are implemented but thresholds were not explicitly confirmed by the user.
- No login/auth yet — assume acceptable for demo; may need real auth before production.
- Credit economy parameters (initial balance, earning rates per session) are set by demo data; user hasn't specified real values.