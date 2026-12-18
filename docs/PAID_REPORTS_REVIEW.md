# Stackwise technical review and first paid service

Reviewed baseline a99c02f on branch codex/paid-reports. This is a local source and test review with a public demo walkthrough. It does not certify the hosted system. No live customer data, OAuth account, payment, private repository or production database was used.

## Launch decision

Start with one small public Python project whose owner authorizes the review. Use the one-time inquiry flow. Defer private projects until the storage, identity and data handling checks below are resolved. Defer subscription sales until access and usage can be enforced. Confirm commercial hosting terms and operating costs before public launch.

## Findings in priority order

| Priority | Evidence | Decision and acceptance check |
| --- | --- | --- |
| Before private work | src/stackwise/github.py filters and redacts files. service.py persists snapshots and temporarily keeps job payloads. store.py declares the JSON snapshot. | Corrected the homepage, FAQ and README. Define retention, backup expiry and deletion for snapshots, reviews, reports and jobs. Demonstrate deletion using a test workspace. Redaction can miss secrets. |
| Before private work | analysis.py sends selected code context and questions to Groq when enabled. | Disclose processing and obtain client authorization before connecting. Provide a provider-disabled workflow and test it. Keep credentials out of email and chat. |
| Before relying on hosted accounts | application.py derives ownership from GitHub login names. security.py checks workspace ownership. | Plan a verified migration to immutable GitHub account IDs. Test account renaming and workspace continuity before changing existing identifiers. Verify owner and viewer roles on staging. |
| Before selling subscriptions | application.py limits questions to 30/hour and jobs to 100/day per workspace. A user may own multiple workspaces. | Add atomic per-account quotas and provider spending limits. Verify concurrent requests, renewals and cancellations. There is no checkout, verified payment webhook or paid entitlement ledger. |
| Before promising scheduled delivery | application.py cron processes up to 20 workspaces and five repositories per invocation. vercel.json schedules it daily. | Add fair pagination and overdue job monitoring. Test a portfolio above both limits and confirm every workspace receives its weekly report. |
| Before quoting | github.py caps indexing at 350 supported files and 3 MB, skips files above 100 KB and caps archive size. CodeGraph analyzes static Python relationships. | Verify file coverage and list exclusions. Never promise runtime correctness, a complete audit or automatic fixes. |
| Before release | package.json expects Node 22.13 through 24. Local Node was 26.13.1. | Repeat CI on Node 24 and Python 3.12. Verify database, OAuth redirects, encryption key, queue, cron and AI configuration on a staging deployment. Check the two draft links from a real phone without sending. |

## Service workflow

1. The pricing link opens the homepage section at /#pricing. Three packages have separate email and WhatsApp drafts. No customer information is stored by this new UI. The external app receives the template when opened. A draft does not mean an order or payment.
2. Confirm project goal, size, authorization, deliverables, date, currency and payment terms in writing. Quote only after checking coverage. Track requests privately with date, package, quoted amount, payment status and deadline.
3. Record the commit SHA. Verify each path and line manually. For the guide, explain entry points and reading order. For the review, add a diagram and a traced feature. For handover, add two more flows and a maintenance checklist, then allow one revision.
4. service.py report_for generates weekly maintenance metrics. It does not produce the paid deliverables automatically. Deliver reviewed Markdown privately and follow the agreed deletion schedule.

## Local verification

- Python 3.12 isolated environment with requirements-vercel.lock and requirements-test.txt. All 88 backend tests passed.
- Frozen pnpm install, Vitest 27 tests across five files passed, including all six draft destinations and prices. jsdom reported a navigation limitation. External sending was not exercised.
- ESLint produced no diagnostics. TypeScript and Next 16.5.1 production build passed. No live deployment or load test.
- Before publishing, verify the intended USD prices and public contacts in components/report-pricing.tsx. Reverting the feature requires removing the pricing component, its navigation links and related styles and tests. No database migration is involved.
