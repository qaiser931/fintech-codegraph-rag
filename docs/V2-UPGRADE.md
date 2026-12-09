# Stackwise V2 — cumulative upgrade

This archive contains phases 1 and 2 and the following additional changes. It is a candidate release, not a verified production release.

## Features
- Optional local embedding retrieval, reciprocal-rank fusion with BM25, and existing static Python graph expansion. No extra hosted embedding provider or automatic model download. Default behavior remains BM25 + graph expansion. Semantic search is disabled without a configured local model, or if model loading/inference fails or the document count exceeds 1,500. Scores are ranking signals, not confidence probabilities.
- Graph endpoint at `GET /api/repositories/{repo_id}/graph` with the existing session and workspace authorization. Returns a bounded sample of up to 250 static Python import/call edges, no source excerpts. It is not a complete dependency graph or dynamic impact analyzer.
- Dashboard relationship explorer under Ask your codebase (authenticated mode), with file/symbol filter and direct-neighbor selection. Existing dashboard is retained. This is an interactive relationship list, not a force-directed network renderer.
- Extra heuristic secret redaction (including unquoted environment assignments, AWS temporary key IDs, Slack/Google patterns), recursive AI payload redaction, frame and permissions headers for normal API responses. Redaction is not exhaustive. Groq still receives selected redacted code for AI answers/reviews; obtain repository owner authorization before connecting private code.
- Small BM25 performance improvement: compute document length once rather than once per matched term. No scalability benchmark or large-repository indexing upgrade has been performed.

## Local setup
Use Node 22.13–24 and the repository-pinned pnpm version. Configure Python and dependencies as documented in the original README. Run `corepack enable`, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. Install Python requirements and test requirements, then run `pnpm test:python`. Use `.env.example` as a template; never commit actual credentials. For deployment, follow the existing Vercel README and deploy a preview branch first.

### Optional semantic search (self-hosted only unless explicitly provisioned)
Install `sentence-transformers` in an isolated compatible Python environment, provision a trusted local embedding model (e.g. a compatible SentenceTransformer model), and set `STACKWISE_EMBEDDING_MODEL_PATH` to its directory. Model weights and optional dependencies are not bundled. Model loading requests local files only and disables remote model code. Use only trusted weights. The Vercel requirements and lockfile are unchanged. Embeddings are computed per query; evaluate latency and memory before production use. Live embedding model inference has not been tested in this environment.

## Validation and known limitations
- Python tests: 73 passed, one existing test failed due to missing `vercel` Python package; `test_queue_delivery.py` excluded because it requires that dependency.
- New hybrid rank fusion tested with simulated embedding scores; local actual embeddings not validated.
- Static authored fixtures 9/9; retrieval questions 3/3. This does not establish real-world AI accuracy.
- Frontend dependency installation/build/test/typecheck unavailable: registry access failed when Corepack attempted to obtain the pinned pnpm version. New frontend component is unverified at runtime.
- No live database, Groq inference, browser QA, production queue, deployment, full dashboard redesign, multi-language parser, or billing verification performed. No production changes were made.
- Before deployment: install dependencies, complete tests, review auth/tenant boundaries and secret handling, verify graph/AI on a test repository, and test a preview deployment. Do not deploy unverified source directly to production.
