# Stackwise V2 — Phase 1

This patch improves lexical retrieval without changing the public API, database schema, deployment configuration or model provider.

- Indexes uncovered Python module-level lines and long symbol tails.
- Adds snake_case component tokens and improves camelCase tokenization.
- Sorts query tokens for deterministic score accumulation; handles nonpositive limits.
- Adds three regression tests covering source coverage, citation integrity and tokenization.

Verification: 65 passed and 1 failed in the selected retrieval, boundary and deduplication suites. The failed queue import test requires the unavailable `vercel` package. The full suite, frontend build and live deployment were not verified. The fixture evaluation is synthetic and not a live AI benchmark.

Next: bounded graph-assisted retrieval, semantic retrieval evaluation, security regression tests and UI refactoring. No graph or embedding implementation is included yet.
