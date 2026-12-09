"use client"

import { Fragment, useCallback, useMemo, useState } from "react"
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileCode2,
  FilterX,
  Info,
  LoaderCircle,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react"
import { download } from "@/lib/stackwise/api"
import type {
  Dependency,
  Finding,
  Portfolio,
  Repository,
} from "@/lib/stackwise/types"

export type SecuritySeverityFilter =
  | "all"
  | "critical"
  | "high"
  | "medium"
  | "low"

export type SecurityStatusFilter = "all" | "open" | "resolved" | "dismissed"

export type SecurityCategory =
  | "secret_exposure"
  | "static_analysis"
  | "ai_review"
  | "code_security"

export type SecurityCategoryFilter = "all" | SecurityCategory

export type VulnerableDependencyRow = Dependency & {
  repoId: string
  repoName: string
  workspaceId: string
  workspaceName: string
}

export type SecuritySummary = {
  criticalOpen: number
  highOpen: number
  openCount: number
  resolvedCount: number
  dismissedCount: number
  vulnerableDepCount: number
  totalAdvisoryCount: number
  severityCounts: {
    key: "critical" | "high" | "medium" | "low" | "other"
    label: string
    open: number
    total: number
    color: string
  }[]
}

const CATEGORY_LABELS: Record<SecurityCategory, string> = {
  secret_exposure: "Secret exposure",
  static_analysis: "Static analysis",
  ai_review: "AI code review",
  code_security: "Code security",
}

const SEVERITY_META: {
  key: "critical" | "high" | "medium" | "low" | "other"
  label: string
  color: string
}[] = [
  { key: "critical", label: "Critical", color: "#9e2f3d" },
  { key: "high", label: "High", color: "#b84b58" },
  { key: "medium", label: "Medium", color: "#c58a2b" },
  { key: "low", label: "Low", color: "#0e8275" },
  { key: "other", label: "Other / Info", color: "#506372" },
]

/**
 * Redact common credentials, tokens, JWTs, connection strings, and PEM keys
 * before rendering or exporting untrusted repository content.
 */
export function redactSecrets(text: string): string {
  if (!text) return ""
  let out = text.replace(
    /-----BEGIN [^-\n]*PRIVATE KEY-----[\s\S]*?-----END [^-\n]*PRIVATE KEY-----/g,
    (block) =>
      block
        .split("\n")
        .map(() => "[REDACTED PRIVATE KEY]")
        .join("\n")
  )
  const tokenPatterns = [
    /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
    /\b(?:gsk_|sk-|sk_live_|sk_test_|pk_live_|pk_test_|rk_live_|rk_test_)[A-Za-z0-9_-]{16,}\b/g,
    /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
    /\b(?:xox[baprs]-[A-Za-z0-9-]{10,}|AIza[A-Za-z0-9_-]{35}|npm_[A-Za-z0-9]{20,}|pypi-[A-Za-z0-9_-]{20,})\b/g,
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    /(?<=\bbearer )[A-Za-z0-9._~+/=-]{12,}/gi,
    /(?<=\bbasic )[A-Za-z0-9+/=]{12,}/gi,
  ]
  for (const pattern of tokenPatterns) {
    out = out.replace(pattern, "[REDACTED]")
  }
  out = out.replace(
    /((?:[\w-]*(?:password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret|signing[_-]?secret|webhook[_-]?secret)[\w-]*)\s*[=:]\s*)(["'])([^\n"']{6,})\2/gim,
    "$1$2[REDACTED]$2"
  )
  out = out.replace(
    /^(\s*(?:export\s+)?[A-Z0-9_]*(?:PASSWORD|PASSWD|SECRET|API_KEY|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_TOKEN|CLIENT_SECRET|SIGNING_SECRET|WEBHOOK_SECRET)[A-Z0-9_]*\s*=\s*)([^\s"'#$][^\s#]{5,})/gim,
    "$1[REDACTED]"
  )
  out = out.replace(
    /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/g,
    "$1[REDACTED]@"
  )
  return out
}

/**
 * Prevent CSV formula injection (=, +, -, @, tab, CR) and apply RFC-4180 quoting.
 */
export function sanitizeCsvCell(
  value: string | number | null | undefined
): string {
  const raw = value === null || value === undefined ? "" : String(value)
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replaceAll('"', '""')}"`
  }
  return formulaSafe
}

export function classifyFindingCategory(finding: Finding): SecurityCategory {
  const text = `${finding.title} ${finding.detail}`.toLowerCase()
  if (
    /\b(secret|token|password|credential|private key|api[_ ]?key)\b/.test(text)
  ) {
    return "secret_exposure"
  }
  if (finding.origin === "static") return "static_analysis"
  if (finding.origin === "ai") return "ai_review"
  return "code_security"
}

export function extractAdvisoryRefs(text: string): string[] {
  if (!text) return []
  const matches =
    text.match(
      /\b(?:CVE-\d{4}-\d{4,}|GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}|(?:OSV|PYSEC|RUSTSEC|GO)-\d{4}-\d+)\b/gi
    ) ?? []
  return Array.from(new Set(matches.map((m) => m.toUpperCase())))
}

export function computeSecuritySummary(
  findings: Finding[],
  vulnerableDeps: VulnerableDependencyRow[]
): SecuritySummary {
  const open = findings.filter((f) => f.status === "open")
  const known = new Set(["critical", "high", "medium", "low"])
  const severityCounts = SEVERITY_META.map((meta) => {
    const match = (f: Finding) =>
      meta.key === "other" ? !known.has(f.severity) : f.severity === meta.key
    return {
      ...meta,
      open: open.filter(match).length,
      total: findings.filter(match).length,
    }
  })

  return {
    criticalOpen: open.filter((f) => f.severity === "critical").length,
    highOpen: open.filter((f) => f.severity === "high").length,
    openCount: open.length,
    resolvedCount: findings.filter((f) => f.status === "resolved").length,
    dismissedCount: findings.filter((f) => f.status === "dismissed").length,
    vulnerableDepCount: vulnerableDeps.length,
    totalAdvisoryCount: vulnerableDeps.reduce(
      (sum, d) => sum + d.advisories.length,
      0
    ),
    severityCounts,
  }
}

export function buildSecurityCsv({
  findings,
  vulnerableDeps,
  repoNameByFinding,
  workspaceName,
  demo,
}: {
  findings: Finding[]
  vulnerableDeps: VulnerableDependencyRow[]
  repoNameByFinding: Map<string, string>
  workspaceName: (id: string) => string
  demo: boolean
}): string {
  const lines: string[] = []
  const push = (cells: (string | number | null | undefined)[]) => {
    lines.push(cells.map(sanitizeCsvCell).join(","))
  }

  push(["Section", "Mode", demo ? "Demo (Simulated)" : "Live", "Security Center export"])
  push([
    "Finding ID",
    "Workspace",
    "Repository",
    "Category",
    "Severity",
    "Status",
    "Title",
    "File",
    "Lines",
    "Advisory Refs",
    "Remediation",
  ])
  for (const f of findings) {
    const refs = extractAdvisoryRefs(`${f.title} ${f.detail} ${f.next_step}`)
    push([
      f.id,
      workspaceName(f.workspace_id),
      repoNameByFinding.get(f.id) || "Repository",
      CATEGORY_LABELS[classifyFindingCategory(f)],
      f.severity,
      f.status,
      redactSecrets(f.title),
      f.evidence?.path || "",
      f.evidence ? `${f.evidence.start}-${f.evidence.end}` : "",
      refs.join("; "),
      redactSecrets(f.next_step),
    ])
  }

  lines.push("")
  push([
    "Dependency Package",
    "Version",
    "Ecosystem",
    "Repository",
    "Workspace",
    "Manifest Path",
    "Advisory IDs",
  ])
  for (const dep of vulnerableDeps) {
    push([
      dep.name,
      dep.version,
      dep.ecosystem,
      dep.repoName,
      dep.workspaceName,
      dep.path,
      dep.advisories.map((a) => a.id).join("; "),
    ])
  }

  return lines.join("\n")
}

export function SecurityCenter({
  data,
  workspace,
  onWorkspaceChange,
  demo = false,
  canWrite = false,
  loading = false,
  error = "",
  onRefresh,
  onDecision,
}: {
  data: Portfolio
  workspace: string
  onWorkspaceChange: (workspaceId: string) => void
  demo?: boolean
  canWrite?: boolean
  loading?: boolean
  error?: string
  onRefresh?: () => void
  onDecision: (
    finding: Finding,
    status: string,
    feedback?: string | null
  ) => Promise<void>
}) {
  const [searchQuery, setSearchQuery] = useState("")
  const [repoFilter, setRepoFilter] = useState("all")
  const [severityFilter, setSeverityFilter] =
    useState<SecuritySeverityFilter>("all")
  const [categoryFilter, setCategoryFilter] =
    useState<SecurityCategoryFilter>("all")
  const [statusFilter, setStatusFilter] = useState<SecurityStatusFilter>("all")
  const [expandedId, setExpandedId] = useState<string>("")

  const workspaceName = useCallback(
    (id: string) =>
      data.workspaces.find((w) => w.id === id)?.name || "Workspace",
    [data.workspaces]
  )

  const workspaceRepos = useMemo(
    () =>
      data.repositories.filter(
        (r) => workspace === "all" || r.workspace_id === workspace
      ),
    [data.repositories, workspace]
  )

  const effectiveRepoFilter = useMemo(
    () =>
      repoFilter === "all" || workspaceRepos.some((r) => r.id === repoFilter)
        ? repoFilter
        : "all",
    [repoFilter, workspaceRepos]
  )

  const reviewById = useMemo(
    () => new Map(data.reviews.map((r) => [r.id, r])),
    [data.reviews]
  )
  const repoById = useMemo(
    () => new Map(data.repositories.map((r) => [r.id, r])),
    [data.repositories]
  )

  const findingRepo = useCallback(
    (f: Finding): Repository | undefined => {
      const rev = reviewById.get(f.review_id)
      return rev ? repoById.get(rev.repo_id) : undefined
    },
    [reviewById, repoById]
  )

  const scopedFindings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.findings.filter((f) => {
      if (workspace !== "all" && f.workspace_id !== workspace) return false
      const repo = findingRepo(f)
      if (effectiveRepoFilter !== "all" && repo?.id !== effectiveRepoFilter)
        return false
      if (severityFilter !== "all" && f.severity !== severityFilter)
        return false
      if (
        categoryFilter !== "all" &&
        classifyFindingCategory(f) !== categoryFilter
      ) {
        return false
      }
      if (statusFilter !== "all" && f.status !== statusFilter) return false
      if (q) {
        const haystack = [
          f.title,
          f.detail,
          f.next_step,
          f.evidence?.path,
          f.evidence?.symbol,
          repo?.full_name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [
    data.findings,
    workspace,
    effectiveRepoFilter,
    severityFilter,
    categoryFilter,
    statusFilter,
    searchQuery,
    findingRepo,
  ])

  const vulnerableDeps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const rows: VulnerableDependencyRow[] = []
    for (const r of workspaceRepos) {
      if (effectiveRepoFilter !== "all" && r.id !== effectiveRepoFilter)
        continue
      for (const pkg of r.dependencies?.packages ?? []) {
        if (!pkg.advisories?.length) continue
        if (q) {
          const hay = `${pkg.name} ${pkg.path} ${r.full_name} ${pkg.advisories.map((a) => a.id).join(" ")}`.toLowerCase()
          if (!hay.includes(q)) continue
        }
        rows.push({
          ...pkg,
          repoId: r.id,
          repoName: r.full_name,
          workspaceId: r.workspace_id,
          workspaceName: workspaceName(r.workspace_id),
        })
      }
    }
    return rows
  }, [workspaceRepos, effectiveRepoFilter, searchQuery, workspaceName])

  const summary = useMemo(
    () => computeSecuritySummary(scopedFindings, vulnerableDeps),
    [scopedFindings, vulnerableDeps]
  )

  const repoNameByFinding = useMemo(() => {
    const map = new Map<string, string>()
    for (const f of scopedFindings) {
      map.set(f.id, findingRepo(f)?.full_name || "Repository")
    }
    return map
  }, [scopedFindings, findingRepo])

  const maxSeverityTotal = Math.max(
    1,
    ...summary.severityCounts.map((b) => b.total)
  )

  const hasActiveFilters =
    workspace !== "all" ||
    effectiveRepoFilter !== "all" ||
    severityFilter !== "all" ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    searchQuery.trim().length > 0

  const resetFilters = () => {
    onWorkspaceChange("all")
    setRepoFilter("all")
    setSeverityFilter("all")
    setCategoryFilter("all")
    setStatusFilter("all")
    setSearchQuery("")
  }

  const handleExportCsv = () => {
    const csv = buildSecurityCsv({
      findings: scopedFindings,
      vulnerableDeps,
      repoNameByFinding,
      workspaceName,
      demo,
    })
    const dateSlug = new Date().toISOString().slice(0, 10)
    download(csv, `stackwise-security-${demo ? "demo-" : ""}${dateSlug}.csv`)
  }

  const filteredReposForDeps = workspaceRepos.filter(
    (r) => effectiveRepoFilter === "all" || r.id === effectiveRepoFilter
  )

  return (
    <section
      className="sw-security-page"
      aria-label="Security Center"
    >
      {demo ? (
        <div
          className="sw-assistant-banner sw-assistant-banner-demo"
          role="note"
        >
          <Sparkles size={15} />
          <span>
            <strong>Demo mode · Simulated security findings:</strong> Findings
            and advisories below are illustrative samples. Actions update this
            browser session only and are not persisted to a backend.
          </span>
        </div>
      ) : (
        <div className="sw-security-trust-note" role="note">
          <Info size={15} />
          <span>
            Repository content is untrusted data. Secret redaction is applied to
            displayed snippets and exports. Passing a scan does not guarantee a
            secure application; remediation requires human approval.
          </span>
        </div>
      )}

      {error && (
        <div className="sw-assistant-error" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
          {onRefresh && (
            <button
              type="button"
              className="sw-btn sw-btn-outline sw-btn-small"
              onClick={onRefresh}
            >
              <RefreshCw size={13} /> Retry
            </button>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="sw-security-kpis" aria-label="Security key metrics">
        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Critical risks</span>
            <ShieldAlert size={16} />
          </div>
          <strong>{summary.criticalOpen}</strong>
          <small>Open critical findings</small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>High-priority risks</span>
            <AlertCircle size={16} />
          </div>
          <strong>{summary.highOpen}</strong>
          <small>Open high-severity findings</small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Open findings</span>
            <FileCode2 size={16} />
          </div>
          <strong>{summary.openCount}</strong>
          <small>Across filtered repositories</small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Vulnerable deps</span>
            <PackageCheck size={16} />
          </div>
          <strong>{summary.vulnerableDepCount}</strong>
          <small>{summary.totalAdvisoryCount} OSV/CVE advisories</small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Resolved findings</span>
            <ShieldCheck size={16} />
          </div>
          <strong>{summary.resolvedCount}</strong>
          <small>{summary.dismissedCount} dismissed</small>
        </article>
      </div>

      {/* Filters & Export Toolbar */}
      <div className="sw-security-toolbar">
        <div className="sw-security-filters" role="group" aria-label="Security filters">
          <label className="sw-analytics-filter sw-security-search">
            <span>Search findings</span>
            <div className="sw-security-search-box">
              <Search size={14} />
              <input
                aria-label="Search security findings"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, file, symbol, CVE…"
              />
            </div>
          </label>

          <label className="sw-analytics-filter">
            <span>Workspace</span>
            <select
              aria-label="Security workspace filter"
              value={workspace}
              onChange={(e) => {
                onWorkspaceChange(e.target.value)
                setRepoFilter("all")
              }}
            >
              <option value="all">All workspaces</option>
              {data.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>

          <label className="sw-analytics-filter">
            <span>Repository</span>
            <select
              aria-label="Security repository filter"
              value={effectiveRepoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
            >
              <option value="all">All repositories</option>
              {workspaceRepos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name}
                </option>
              ))}
            </select>
          </label>

          <label className="sw-analytics-filter">
            <span>Severity</span>
            <select
              aria-label="Security severity filter"
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as SecuritySeverityFilter)
              }
            >
              <option value="all">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>

          <label className="sw-analytics-filter">
            <span>Category</span>
            <select
              aria-label="Security category filter"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as SecurityCategoryFilter)
              }
            >
              <option value="all">All categories</option>
              <option value="secret_exposure">Secret exposure</option>
              <option value="static_analysis">Static analysis</option>
              <option value="ai_review">AI code review</option>
              <option value="code_security">Code security</option>
            </select>
          </label>

          <label className="sw-analytics-filter">
            <span>Status</span>
            <select
              aria-label="Security status filter"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as SecurityStatusFilter)
              }
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </label>
        </div>

        <div className="sw-analytics-actions">
          <span
            className={`sw-badge ${demo ? "sw-badge-accent" : "sw-badge-good"}`}
          >
            {demo ? "Simulated findings" : "Workspace findings"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              className="sw-btn sw-btn-outline sw-btn-small"
              onClick={resetFilters}
            >
              <FilterX size={14} />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            className="sw-btn sw-btn-green sw-btn-small"
            onClick={handleExportCsv}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {loading && (
        <div
          className="sw-assistant-loading"
          role="status"
          aria-label="Refreshing security findings"
        >
          <LoaderCircle size={16} className="sw-spin" />
          <span>Refreshing security findings…</span>
        </div>
      )}

      {/* Interactive Severity Breakdown */}
      <article
        className="sw-analytics-card"
        aria-label="Interactive severity breakdown"
      >
        <header className="sw-analytics-card-head">
          <div>
            <h3>Severity breakdown</h3>
            <p>Click a severity level to filter the findings table below.</p>
          </div>
          {severityFilter !== "all" && (
            <button
              type="button"
              className="sw-btn sw-btn-outline sw-btn-small"
              onClick={() => setSeverityFilter("all")}
            >
              Show all severities
            </button>
          )}
        </header>

        <div className="sw-security-severity-grid">
          {summary.severityCounts.map((bucket) => {
            const pct = Math.round((100 * bucket.total) / maxSeverityTotal)
            const isSelected = severityFilter === bucket.key
            const clickable = bucket.key !== "other"
            return (
              <button
                key={bucket.key}
                type="button"
                disabled={!clickable}
                className={`sw-security-sev-btn ${isSelected ? "is-selected" : ""}`}
                onClick={() => {
                  if (!clickable) return
                  setSeverityFilter((prev) =>
                    prev === bucket.key
                      ? "all"
                      : (bucket.key as SecuritySeverityFilter)
                  )
                }}
                aria-pressed={clickable ? isSelected : undefined}
              >
                <div className="sw-security-sev-top">
                  <span>{bucket.label}</span>
                  <b>
                    {bucket.open} open / {bucket.total}
                  </b>
                </div>
                <div className="sw-analytics-bar-track">
                  <div
                    className="sw-analytics-bar-open"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: bucket.color,
                    }}
                  />
                </div>
              </button>
            )
          })}
        </div>
      </article>

      {/* Searchable Security Findings Table */}
      <article
        className="sw-analytics-card"
        aria-label="Security findings table"
      >
        <header className="sw-analytics-card-head">
          <div>
            <h3>Security findings ({scopedFindings.length})</h3>
            <p>
              Select a finding to inspect redacted evidence, remediation
              guidance, and authorization-scoped actions.
            </p>
          </div>
          {!demo && !canWrite && (
            <span className="sw-badge sw-badge-warn">Read-only access</span>
          )}
        </header>

        {scopedFindings.length === 0 ? (
          <div className="sw-analytics-empty">
            <CheckCircle2 size={18} />
            <p>
              No security findings match your current filters. Try clearing
              filters or running a code review.
            </p>
          </div>
        ) : (
          <div className="sw-analytics-table-wrap">
            <table className="sw-analytics-table sw-security-table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Finding</th>
                  <th>Repository &amp; File</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {scopedFindings.map((f) => {
                  const isExpanded = expandedId === f.id
                  const repoName = repoNameByFinding.get(f.id) || "Repository"
                  const category = classifyFindingCategory(f)
                  const safeTitle = redactSecrets(f.title)
                  const safeDetail = redactSecrets(f.detail)
                  const safeRemediation = redactSecrets(f.next_step)
                  const safeEvidence = redactSecrets(f.evidence?.text || "")
                  const advisoryRefs = extractAdvisoryRefs(
                    `${f.title} ${f.detail} ${f.next_step}`
                  )
                  const canAct = demo || canWrite

                  return (
                    <Fragment key={f.id}>
                      <tr className={isExpanded ? "is-expanded" : ""}>
                        <td>
                          <span
                            className={`sw-badge sw-badge-${
                              f.severity === "critical" || f.severity === "high"
                                ? "bad"
                                : f.severity === "medium"
                                  ? "warn"
                                  : "good"
                            }`}
                          >
                            {f.severity}
                          </span>
                        </td>
                        <td>
                          <strong>{safeTitle}</strong>
                          <small>{workspaceName(f.workspace_id)}</small>
                        </td>
                        <td>
                          <strong>{repoName}</strong>
                          <small>
                            {f.evidence?.path
                              ? `${f.evidence.path}:${f.evidence.start}–${f.evidence.end}`
                              : "Location unavailable"}
                          </small>
                        </td>
                        <td>{CATEGORY_LABELS[category]}</td>
                        <td>
                          <span
                            className={`sw-badge sw-badge-${
                              f.status === "resolved"
                                ? "good"
                                : f.status === "dismissed"
                                  ? "neutral"
                                  : "warn"
                            }`}
                          >
                            {f.status}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sw-btn sw-btn-outline sw-btn-small"
                            aria-expanded={isExpanded}
                            aria-controls={`sw-finding-detail-${f.id}`}
                            onClick={() =>
                              setExpandedId((prev) =>
                                prev === f.id ? "" : f.id
                              )
                            }
                          >
                            {isExpanded ? (
                              <>
                                <ChevronDown size={14} />
                                <span>Hide</span>
                              </>
                            ) : (
                              <>
                                <ChevronRight size={14} />
                                <span>Inspect</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr
                          id={`sw-finding-detail-${f.id}`}
                          className="sw-security-detail-row"
                        >
                          <td colSpan={6}>
                            <div className="sw-security-detail-box">
                              <div className="sw-security-detail-grid">
                                <div>
                                  <h4>Vulnerability description</h4>
                                  <p>{safeDetail}</p>

                                  <h4>Recommended remediation</h4>
                                  <p>{safeRemediation}</p>
                                  <p className="sw-security-approval-note">
                                    Human approval required: Stackwise never
                                    modifies repository source code
                                    automatically.
                                  </p>
                                </div>

                                <div>
                                  <h4>Affected location &amp; references</h4>
                                  <p>
                                    <strong>Repository:</strong> {repoName}
                                  </p>
                                  <p>
                                    <strong>File &amp; lines:</strong>{" "}
                                    {f.evidence?.path || "unknown"}:
                                    {f.evidence?.start ?? 0}–
                                    {f.evidence?.end ?? 0}
                                    {f.evidence?.symbol
                                      ? ` (${f.evidence.symbol})`
                                      : ""}
                                  </p>
                                  {f.evidence?.sha && (
                                    <p>
                                      <strong>Commit SHA:</strong>{" "}
                                      <code>{f.evidence.sha}</code>
                                    </p>
                                  )}
                                  {advisoryRefs.length > 0 && (
                                    <p>
                                      <strong>Advisory references:</strong>{" "}
                                      {advisoryRefs.join(", ")}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {safeEvidence && (
                                <div className="sw-security-evidence">
                                  <h4>Supporting evidence (secret-redacted)</h4>
                                  <pre>{safeEvidence}</pre>
                                </div>
                              )}

                              <div className="sw-security-detail-actions">
                                {demo && (
                                  <span className="sw-security-session-label">
                                    Session-only demo action (no backend
                                    persistence)
                                  </span>
                                )}
                                <div className="sw-security-action-buttons">
                                  {f.status !== "resolved" && (
                                    <button
                                      type="button"
                                      className="sw-btn sw-btn-green sw-btn-small"
                                      disabled={!canAct || loading}
                                      onClick={() =>
                                        void onDecision(
                                          f,
                                          "resolved",
                                          f.feedback || "useful"
                                        )
                                      }
                                    >
                                      <Check size={14} />
                                      <span>Resolve</span>
                                    </button>
                                  )}
                                  {f.status !== "dismissed" && (
                                    <button
                                      type="button"
                                      className="sw-btn sw-btn-outline sw-btn-small"
                                      disabled={!canAct || loading}
                                      onClick={() =>
                                        void onDecision(
                                          f,
                                          "dismissed",
                                          f.feedback || "false_positive"
                                        )
                                      }
                                    >
                                      <XCircle size={14} />
                                      <span>Dismiss</span>
                                    </button>
                                  )}
                                  {f.status === "open" &&
                                    f.feedback !== "useful" && (
                                      <button
                                        type="button"
                                        className="sw-btn sw-btn-outline sw-btn-small"
                                        disabled={!canAct || loading}
                                        onClick={() =>
                                          void onDecision(f, "open", "useful")
                                        }
                                      >
                                        <CheckCircle2 size={14} />
                                        <span>Acknowledge</span>
                                      </button>
                                    )}
                                  {f.status !== "open" && (
                                    <button
                                      type="button"
                                      className="sw-btn sw-btn-outline sw-btn-small"
                                      disabled={!canAct || loading}
                                      onClick={() =>
                                        void onDecision(f, "open", f.feedback)
                                      }
                                    >
                                      <RefreshCw size={14} />
                                      <span>Reopen</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>

      {/* Dependency Vulnerability Scan Integration */}
      <article
        className="sw-analytics-card"
        aria-label="Dependency vulnerability scan"
      >
        <header className="sw-analytics-card-head">
          <div>
            <h3>Dependency vulnerability scan (OSV)</h3>
            <p>
              Direct exact-version matches from repository manifests. Transitive
              dependencies and unpinned ranges are not resolved.
            </p>
          </div>
          <PackageCheck size={16} />
        </header>

        {vulnerableDeps.length === 0 ? (
          <div className="sw-analytics-empty">
            <PackageCheck size={18} />
            <p>
              {filteredReposForDeps.length === 0
                ? "No repositories in the selected filter scope."
                : "No direct OSV advisory matches recorded in the selected scope. Passing a scan does not guarantee zero transitive risk."}
            </p>
          </div>
        ) : (
          <div className="sw-analytics-table-wrap">
            <table className="sw-analytics-table">
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Ecosystem</th>
                  <th>Repository &amp; Manifest</th>
                  <th>Advisories</th>
                </tr>
              </thead>
              <tbody>
                {vulnerableDeps.map((dep, idx) => (
                  <tr key={`${dep.repoId}:${dep.path}:${dep.name}:${idx}`}>
                    <td>
                      <strong>
                        {dep.name}@{dep.version}
                      </strong>
                      <small>{dep.workspaceName}</small>
                    </td>
                    <td>{dep.ecosystem}</td>
                    <td>
                      <strong>{dep.repoName}</strong>
                      <small>{dep.path}</small>
                    </td>
                    <td>
                      <div className="sw-security-advisories">
                        {dep.advisories.map((adv) => (
                          <span key={adv.id} className="sw-badge sw-badge-bad">
                            {adv.id}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  )
}
