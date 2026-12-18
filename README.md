<div align="center">

<img src="app/icon.svg" alt="Stackwise logo" width="48" height="48" />

# Stackwise

**AI-powered repository intelligence, security analysis, and software maintenance platform**

[Live Application](https://fintech-codegraph-rag.vercel.app) · [Interactive Demo](https://fintech-codegraph-rag.vercel.app/dashboard?demo=1) · [Repository](https://github.com/qaiser931/fintech-codegraph-rag)

[![CI](https://github.com/qaiser931/fintech-codegraph-rag/actions/workflows/ci.yml/badge.svg)](https://github.com/qaiser931/fintech-codegraph-rag/actions/workflows/ci.yml)
![Next.js 16.5.1](https://img.shields.io/badge/Next.js-16.5.1-0B1F2A?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19.2-102D3C?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-173B48?style=flat-square&logo=typescript&logoColor=white)
![Python 3.12](https://img.shields.io/badge/Python-3.12-193E50?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.143-0E8275?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-087E73?style=flat-square&logo=postgresql&logoColor=white)

[Overview](#01--overview) · [Capabilities](#02--platform-capabilities) · [Architecture](#03--system-architecture) · [Pipeline](#04--intelligence-pipeline) · [Security](#06--security-and-privacy) · [Validation](#07--production-validation) · [Getting Started](#08--getting-started)

</div>

---

## 01 — Overview

Software agencies, engineering teams, and startups maintaining multiple codebases often review pull requests, triage dependency advisories, and answer architectural questions across disconnected tools. Stackwise consolidates repository indexing, static relationship mapping, citation-grounded AI Q&A, security triage, and portfolio analytics into a single workspace-isolated platform.

Stackwise stores indexed source snapshots in the workspace database and inspects commit-pinned copies without executing untrusted repository code or modifying source branches. Findings and AI answers cite exact files, symbols, and line ranges, while human reviewers retain explicit control over all review and remediation decisions.

---

## 02 — Platform Capabilities

| Capability | Description |
|---|---|
| **Repository Intelligence** | Connects GitHub repositories, pins snapshots to commit SHAs, and indexes supported UTF-8 source files (up to 350 files / 3 MB per repository). |
| **Interactive CodeGraph** | Extracts static Python imports and function call graphs (`src/stackwise/codegraph.py`) with interactive SVG exploration, symbol filtering, node focus, and zoom controls (`components/code-graph.tsx`). |
| **Citation-Grounded AI Assistant** | Conversational interface (`components/ai-assistant.tsx`) backed by `POST /api/repositories/{repo_id}/ask` with repository-isolated `localStorage` history, categorized prompts, markdown code blocks, and expandable file/line citations. |
| **Hybrid RAG Retrieval** | Combines lexical BM25 scoring, static CodeGraph neighbor expansion, and optional local semantic embeddings (`src/stackwise/semantic.py`) via reciprocal rank fusion. |
| **Security Center** | Centralized triage workspace (`components/security-center.tsx`) with severity KPIs, interactive breakdown filters, redacted evidence inspection, authorized human actions (`Resolve`, `Dismiss`, `Acknowledge`, `Reopen`), and formula-safe CSV export. |
| **Dependency Intelligence** | Queries OSV (`https://api.osv.dev/v1/querybatch`) for direct exact-version matches across pinned npm and PyPI manifests, reporting matched advisories and unresolved declarations. |
| **Analytics and Reporting** | Dedicated analytics dashboard (`components/analytics-dashboard.tsx`) with KPIs, severity distributions, indexing coverage, PR outcome breakdowns, timestamped activity timelines, RFC-4180 CSV export, and weekly Markdown reports. |
| **AI-Assisted Pull Request Reviews** | Combines static pattern checks (`eval`, `verify=False`, `shell=True`, interpolated SQL) with bounded Groq review synthesis, source-validated diff previews, and explicit human review decisions (`Needs review`, `Approved`, `Changes requested`). |
| **Multi-Tenant Workspace Architecture** | Isolates repositories, reviews, findings, jobs, and reports by workspace with scoped access keys and role-based permissions (`owner`, `reviewer`, `viewer`). |
| **GitHub Authentication** | Supports GitHub OAuth (`/api/auth/github`, `/api/auth/github/callback`) alongside owner/workspace access keys, provisioning an isolated personal workspace per GitHub login and optional `GITHUB_ADMIN_USERS` elevation. |
| **Background Job Processing** | Dispatches repository indexing and review jobs through Vercel Queues (`api/queue_worker.py`) with runnable-stage fallback and scheduled daily cron maintenance (`/api/cron`). |

---

## 03 — System Architecture

```mermaid
flowchart TB
    Browser["Browser (Next.js 16 / React 19 UI)"]
    Demo["Demo Fallback (tests/stackwise-demo.json)"]
    API["FastAPI Backend (api/index.py -> /api/*)"]
    Auth["GitHub OAuth & Workspace AuthZ (security.py)"]
    Index["In-Memory Snapshot & AST Indexer (github.py / analysis.py)"]
    Graph["Static CodeGraph Engine (codegraph.py)"]
    RAG["Hybrid Retrieval Engine (BM25 + Graph + Optional Semantic)"]
    Groq["Groq Inference API"]
    OSV["OSV Advisory Batch API"]
    DB[("Neon PostgreSQL (SQLAlchemy)")]
    Queue["Vercel Queues & Cron (api/queue_worker.py)"]

    Browser -->|"Same-origin /api/* + CSRF"| API
    Browser -.->|"?demo=1"| Demo
    API --> Auth
    Auth --> DB
    API --> Index
    Index --> Graph
    Index --> OSV
    API --> RAG
    Graph --> RAG
    RAG -->|"Secret-redacted context"| Groq
    API --> DB
    Queue -->|"Async index & review jobs"| API
    Queue --> DB
```

---

## 04 — Intelligence Pipeline

1. **Snapshot Ingestion**: Fetches repository archives at the pinned commit SHA without executing scripts, rejecting symlinks, path traversal, and sensitive filenames (`.env`, `credentials.json`).
2. **AST & Text Windowing**: Parses Python files via `ast` to extract symbol spans and static import/call edges (`codegraph.py`); chunks non-Python and module-level code into deterministic line windows.
3. **Hybrid Retrieval**: Scores excerpts with BM25 (`analysis.py`), optionally fuses local embedding cosine scores (`semantic.py`) using reciprocal rank fusion, and expands up to one directly related `graph_neighbor` excerpt from `CodeGraph`.
4. **Secret Redaction**: Applies regex-based redaction (`redact()` and `_redact_payload()`) across stored snapshots, UI snippets, CSV exports, and outbound Groq payloads.
5. **Grounded Synthesis**: Instructs Groq to treat repository text as untrusted data and return `{answer, citations, sufficient}`. Responses without valid retrieved citation IDs are rejected and returned as `insufficient_evidence` (`not_configured` if `GROQ_API_KEY` is absent).

---

## 05 — Technology Stack

| Layer | Technologies & Verified Versions |
|---|---|
| **Frontend** | Next.js `16.5.1` (Turbopack), React `19.2.4`, TypeScript `5`, `lucide-react`, `react-markdown`, `remark-gfm`, Tailwind CSS `4` |
| **Backend** | Python `3.12`, FastAPI `0.143.0`, SQLAlchemy `2.0.54`, `httpx 0.28.1`, `cryptography 50.0.2` (Fernet) |
| **Database** | Managed PostgreSQL on Neon (`psycopg[binary] 3.3.6`); SQLite in-memory for isolated tests |
| **AI & Advisories** | Groq Chat Completions API (`LLM_MODEL`, default `openai/gpt-oss-120b`), OSV `v1/querybatch` |
| **Hosting & Jobs** | Vercel Serverless Functions & Cron, `vercel-queue 0.9.1` |
| **CI & Testing** | GitHub Actions (`ubuntu-latest`, Node.js `22`, Python `3.12`), `pnpm 11.25.0`, ESLint `9`, Vitest `5.0.3`, Testing Library, `pytest 9.1.1` |

---

## 06 — Security and Privacy

- **Workspace & Ownership Isolation**: Database queries filter through `accessible_workspaces_query()` and `owned()` (`src/stackwise/store.py`, `src/stackwise/security.py`). Unlisted GitHub OAuth users are confined to their own `github:<login>` workspace.
- **Encrypted Credential Storage**: Workspace GitHub tokens and webhook secrets are encrypted at rest with Fernet (`STACKWISE_ENCRYPTION_KEY`) and never returned in API responses.
- **Session, CSRF & Origin Validation**: Sessions use `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production); state-changing requests enforce `check_origin()` against `STACKWISE_APP_URL` and constant-time `X-CSRF-Token` verification.
- **Secret Redaction & CSV Sanitization**: Both `src/stackwise/security.py` and `components/security-center.tsx` mask PEM private keys, GitHub/Stripe/AWS/Slack/npm/PyPI/JWT tokens, and credential URLs. CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Human Approval Boundaries**: Stackwise never commits, pushes, opens fix branches, or merges pull requests automatically.
- **Rate & Resource Bounds**: AI Assistant enforces a durable 30-questions/hour per-workspace limit via the `Audit` table; request bodies are capped at 256 KB.

> [!NOTE]
> Security controls reduce risk within the documented scope but do not constitute a guarantee of security or compliance certification.

---

## 07 — Production Validation

| Check | Status | Observed Evidence |
|---|---|---|
| **GitHub Actions CI** | **Passed** | Frontend (`pnpm install --frozen-lockfile`, `lint`, `typecheck`, `vitest run`, `next build`) and Backend (`pytest`) passed on PR #5 prior to merge. |
| **Production Deployment** | **Ready** | Live at `https://fintech-codegraph-rag.vercel.app` on Node.js `22.x` with zero data loss across existing workspaces, reviews, and weekly reports. |
| **Production Environment Flags** | **Active** | `GET /api/session` confirmed `database: true`, `owner_key: true`, `application_url: true`, `encryption: true`, `ai: true`, `queue: true`, `github_oauth: true`. |
| **Repository Indexing & CodeGraph** | **Verified** | Re-indexed `qaiser931/fintech-codegraph-rag` at commit `b0353e6c245f` (`75` supported files, `182` CodeGraph relationships). |
| **Dependency Scanning** | **Verified** | Evaluated `25` exact package versions (`0` advisory matches; `18` unresolved declarations) in the indexed `b0353e6c24` snapshot. |
| **Live AI & Citations** | **Verified** | Live Groq queries returned `Cited` responses with exact file/line citations (`src/stackwise/store.py:184–190`, `components/security-center.tsx`). |
| **Client Runtime Health** | **Verified** | `0` browser console errors and `0` failed HTTP requests (`>= 400`) observed during the final verification session. |

> [!IMPORTANT]
> The counts above (`75` files, `182` edges, `25` exact versions, `0` advisories, `0` console/HTTP errors) are snapshot-specific observations from verifying `qaiser931/fintech-codegraph-rag` at `b0353e6c245f`, not general performance or security guarantees.

---

## 08 — Getting Started

### Prerequisites

- Node.js `>=22.13 <25` and `pnpm@11.25.0`
- Python `3.12`
- PostgreSQL (Neon or local Postgres) for live backend persistence

### Environment Configuration

Copy `.env.example` to `.env` and populate server-only values (never commit `.env`):

```sh
cp .env.example .env
python scripts/stackwise_private_settings.py
```

Key variables: `DATABASE_URL`, `STACKWISE_APP_URL`, `STACKWISE_ADMIN_TOKEN` (`>= 32` chars), `STACKWISE_ENCRYPTION_KEY` (44-char Fernet key), `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GROQ_API_KEY` (optional `GITHUB_ADMIN_USERS`, `CRON_SECRET`, `STACKWISE_QUEUE_ENABLED`, `STACKWISE_LOCAL=1` for local dev only).

### Installation & Local Execution

```sh
python -m venv .venv-stackwise
# Activate the virtual environment, then install Python dependencies:
python -m pip install -r requirements.txt -r requirements-test.txt -c requirements-vercel.lock

# Install frontend dependencies:
pnpm install --frozen-lockfile

# Run full-stack locally (Next.js + FastAPI):
vercel dev

# Or run frontend + demo mode only:
pnpm run dev:ui
```

### Testing & Verification Commands

```sh
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run build
python -m pytest --confcutdir=tests/stackwise tests/stackwise --basetemp=.pytest_temp -q -p no:cacheprovider
```

For production deployment configuration on Vercel, see [docs/STACKWISE_DEPLOY.md](docs/STACKWISE_DEPLOY.md).

---

## 09 — Repository Structure

```text
.
├── api/                  # Vercel Python entrypoints (index.py, queue_worker.py)
├── app/                  # Next.js App Router pages, layout, icon, and stackwise.css
├── components/           # Dashboard, CodeGraph, AI Assistant, Analytics, Security Center, Landing
├── docs/                 # Deployment, scope, architecture, and verification documentation
├── lib/stackwise/        # Typed API client (api.ts) and domain models (types.ts)
├── scripts/              # Evaluation, private settings generator, and Vercel install helpers
├── src/stackwise/        # FastAPI app, SQLAlchemy store, security, retrieval, CodeGraph, worker
├── tests/                # Vitest UI suites and Python pytest boundary/retrieval suites
├── .env.example          # Environment variable template
├── .github/workflows/    # GitHub Actions CI workflow (ci.yml)
├── package.json          # Node.js scripts and frontend dependencies
├── pnpm-lock.yaml        # Canonical pnpm lockfile
└── vercel.json           # Vercel functions, queue triggers, rewrites, and cron config
```

---

## 10 — Current Limitations and Roadmap

- **Implemented vs. Planned**: CodeGraph, citation-grounded AI Assistant, Analytics, Security Center, PR reviews, OSV direct dependency checks, and GitHub OAuth are live. Billing, global per-user AI/indexing quotas across multiple self-created workspaces, self-service account deletion, and a transitive dependency solver are not implemented.
- **Static Analysis & Indexing Limits**: Snapshots cap at `350` files / `3 MB` (`100 KB` per file); PR diffs cap at `60` changed files. CodeGraph represents static Python imports/calls only; dynamic dispatch and non-Python call graphs are excluded.
- **Dependency Scan Scope**: OSV checks exact pinned npm/PyPI versions only; `18` unpinned/unresolved declarations in the verified snapshot were reported as unresolved rather than cleared.
- **Pending Live Verification**: Private-repository token storage (`encryption: true`) and concurrent second-account GitHub logins are verified in backend CI (`test_boundaries.py`), while live interactive browser verification with a private repository and a second GitHub account remains unexecuted.

---

## 11 — License and Contribution

No `LICENSE` file is currently included in this repository.

Contributions should be opened via pull requests against `main` so the GitHub Actions CI workflow (`.github/workflows/ci.yml`) validates ESLint, TypeScript, Vitest, Next.js build, and `pytest` prior to review. Additional reference documentation is available in [docs/STACKWISE_SCOPE.md](docs/STACKWISE_SCOPE.md), [docs/STACKWISE_LIVE_VERIFICATION.md](docs/STACKWISE_LIVE_VERIFICATION.md), [docs/phase2-graph.md](docs/phase2-graph.md), and [docs/REPOSITORY_LAYOUT.md](docs/REPOSITORY_LAYOUT.md).
