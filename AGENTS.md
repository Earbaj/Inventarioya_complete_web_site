# AGENTS.md — Inventarioya Web Frontend Rules

Concise engineering guide for AI agents and contributors working in this Next.js 14 (App Router) + TypeScript + Tailwind codebase.

## 1. Mandatory Quality Gate
Before finishing **any** code change, run:
```bash
npm run check
```
`npm run check` runs `tsc --noEmit` → `next lint` → `vitest run` → `next build`. Do not skip failing checks or suppress errors to make it pass.

## 2. Folder & Modularity Conventions
- `src/app/` — thin route orchestrators (target **≤ 250 lines** per `page.tsx`). Keep complex UI and state in feature modules.
- `src/components/<feature>/` — feature-scoped UI components and modals (target **≤ 250 lines**).
- `src/hooks/use<Feature>.ts` — stateful React hooks coordinating UI & API calls.
- `src/lib/domain/` — **pure, framework-free business logic** (`money.ts`, `csv.ts`, `cartCalc.ts`, `returnCalc.ts`, `ledgerCalc.ts`). Every change here **must** include Vitest unit tests in `src/__tests__/`.
- `src/lib/api/` — HTTP client, endpoints (`endpoints.ts`), auth session (`authSession.ts`), and domain services (do not add more bulk to `client.ts`; split new services into `src/lib/api/services/` and re-export from `client.ts` for backward compatibility).
- `src/context/` — app-wide contexts (`ThemeContext`, `LanguageContext`, `SidebarContext`; future `AuthContext`, `BranchContext`, `ToastContext`).
- `src/__tests__/` — Vitest unit and API contract tests.

## 3. Non-Negotiable Architecture Rules
1. **No fake/mock fallbacks in production paths.** Never swallow API errors and return hardcoded fake KPIs, telemetry, AI advice, or stale dummy arrays. Surface real error states to the UI.
2. **Respect backend sign & DTO conventions.**
   - Customer ledger/balance: **negative = DUE (`Dr`)**, **positive = ADVANCE (`Cr`)**, `0 = SETTLED`.
   - Use `toMoney()` (2 decimals) for currency and `toQty()` (3 decimals) for item quantities to avoid IEEE-754 float drift.
   - Always check `src/lib/api/endpoints.ts` and backend DTOs before adding or changing request payloads.
3. **Auth & Branch state.** Prefer centralized contexts (`useAuth()`, `useBranch()`) once introduced. Do not scatter direct `localStorage` reads for `inventarioya_user` or `selected_branch_id` or ad-hoc `window.dispatchEvent(...)` calls.
4. **User feedback.** Prefer non-blocking toast banners and confirmation modals over `window.alert()` / `window.confirm()`.
5. **Security & RBAC.**
   - Always guard external image/logo URLs with `isSafeImageUrl()`.
   - Always sanitize CSV cells with `sanitizeCsvCell()` and omit restricted fields (e.g., `CostPrice`) when `canViewBuyPrice === false`.
   - Scope tenant `localStorage` cache keys by `shopId` / `userId`.
   - Never print third-party/placeholder business names, phones, or addresses on real invoices or PDFs.
6. **UI & Accessibility.** Ensure light/dark mode contrast (especially text on `bg-amber-*`, `bg-indigo-*`, and print views), wrap tables in `overflow-x-auto` without clipping row action dropdowns, and test narrow mobile layouts (375px).

## 4. Testing Rules
- Run `npm run test` for fast feedback while editing `src/lib/domain/*` or `src/lib/api/*`.
- Never commit `.env.local` or hardcode credentials/tokens in code or tests.
- Keep diffs minimal and strictly scoped to the task; do not refactor unrelated files without explicit approval.
