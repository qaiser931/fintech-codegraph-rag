"use client"

import { useMemo, useState } from "react"
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  FileCode2,
  FilterX,
  FolderGit2,
  GitPullRequest,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react"
import { download } from "@/lib/stackwise/api"
import type {
  Finding,
  Portfolio,
  Repository,
  Review,
} from "@/lib/stackwise/types"

export type AnalyticsDateRange = "all" | "7" | "30" | "90"
export type AnalyticsSeverityFilter =
  | "all"
  | "critical"
  | "high"
  | "medium"
  | "low"

export type SeverityBucket = {
  key: "critical" | "high" | "medium" | "low" | "other"
  label: string
  open: number
  total: number
  color: string
}

export type ReviewOutcomeBucket = {
  key: string
  label: string
  count: number
  color: string
}

export type RepoComparisonRow = {
  repoId: string
  repoName: string
  workspaceId: string
  workspaceName: string
  status: string
  fileCount: number
  openFindings: number
  totalFindings: number
  reviewCount: number
  dependencyRisks: number
}

export type WorkspaceComparisonRow = {
  workspaceId: string
  workspaceName: string
  repoCount: number
  indexedRepos: number
  fileCount: number
  openFindings: number
  reviewCount: number
  dependencyRisks: number
}

export type ActivityDayPoint = {
  date: string
  reviews: number
  findings: number
  jobs: number
  total: number
}

export type AnalyticsMetrics = {
  repos: Repository[]
  reviews: Review[]
  findings: Finding[]
  openFindings: Finding[]
  repoCount: number
  indexedRepoCount: number
  indexingCoveragePct: number
  totalIndexedFiles: number
  openFindingCount: number
  highOrCriticalOpenCount: number
  reviewedPrCount: number
  dependencyRiskPackages: number
  dependencyAdvisoriesCount: number
  severityBuckets: SeverityBucket[]
  reviewOutcomes: ReviewOutcomeBucket[]
  repoComparisons: RepoComparisonRow[]
  workspaceComparisons: WorkspaceComparisonRow[]
  activityTimeline: ActivityDayPoint[]
}

const SEVERITY_META: {
  key: SeverityBucket["key"]
  label: string
  color: string
}[] = [
  { key: "critical", label: "Critical", color: "#9e2f3d" },
  { key: "high", label: "High", color: "#b84b58" },
  { key: "medium", label: "Medium", color: "#c58a2b" },
  { key: "low", label: "Low", color: "#0e8275" },
  { key: "other", label: "Other / Info", color: "#506372" },
]

const OUTCOME_COLORS: Record<string, string> = {
  approved: "#0e8275",
  needs_review: "#c58a2b",
  request_changes: "#b84b58",
}

function toIsoDay(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10)
}

export function computeAnalyticsMetrics({
  data,
  workspaceFilter,
  repoFilter,
  severityFilter,
  dateRange,
  nowMs = Date.now(),
}: {
  data: Portfolio
  workspaceFilter: string
  repoFilter: string
  severityFilter: AnalyticsSeverityFilter
  dateRange: AnalyticsDateRange
  nowMs?: number
}): AnalyticsMetrics {
  const cutoffSec =
    dateRange === "all" ? null : nowMs / 1000 - Number(dateRange) * 86400

  const workspaceNames = new Map(
    data.workspaces.map((w) => [w.id, w.name] as const)
  )

  const workspaceRepos = data.repositories.filter(
    (r) => workspaceFilter === "all" || r.workspace_id === workspaceFilter
  )
  const repos = workspaceRepos.filter(
    (r) => repoFilter === "all" || r.id === repoFilter
  )
  const repoIds = new Set(repos.map((r) => r.id))

  const reviews = data.reviews.filter((r) => {
    if (workspaceFilter !== "all" && r.workspace_id !== workspaceFilter)
      return false
    if (repoFilter !== "all" && r.repo_id !== repoFilter) return false
    if (cutoffSec !== null && r.created < cutoffSec) return false
    return true
  })
  const reviewIdsByRepo = new Map<string, Review[]>()
  for (const rev of reviews) {
    const list = reviewIdsByRepo.get(rev.repo_id) ?? []
    list.push(rev)
    reviewIdsByRepo.set(rev.repo_id, list)
  }
  const reviewRepoById = new Map(data.reviews.map((r) => [r.id, r.repo_id]))

  const findings = data.findings.filter((f) => {
    if (workspaceFilter !== "all" && f.workspace_id !== workspaceFilter)
      return false
    if (repoFilter !== "all") {
      const fRepoId = reviewRepoById.get(f.review_id)
      if (fRepoId && fRepoId !== repoFilter) return false
      if (!fRepoId && !repoIds.has(f.workspace_id)) return false
    }
    if (severityFilter !== "all" && f.severity !== severityFilter) return false
    if (
      cutoffSec !== null &&
      typeof f.created === "number" &&
      f.created < cutoffSec
    ) {
      return false
    }
    return true
  })

  const openFindings = findings.filter((f) => f.status === "open")
  const indexedRepoCount = repos.filter((r) => r.status === "indexed").length
  const indexingCoveragePct = repos.length
    ? Math.round((100 * indexedRepoCount) / repos.length)
    : 0
  const totalIndexedFiles = repos.reduce(
    (sum, r) => sum + (r.file_count || 0),
    0
  )

  let dependencyRiskPackages = 0
  let dependencyAdvisoriesCount = 0
  for (const r of repos) {
    for (const pkg of r.dependencies?.packages ?? []) {
      if (pkg.advisories?.length) {
        dependencyRiskPackages++
        dependencyAdvisoriesCount += pkg.advisories.length
      }
    }
  }

  const knownSeverities = new Set(["critical", "high", "medium", "low"])
  const severityBuckets: SeverityBucket[] = SEVERITY_META.map((meta) => {
    const matchFn = (f: Finding) =>
      meta.key === "other"
        ? !knownSeverities.has(f.severity)
        : f.severity === meta.key
    return {
      key: meta.key,
      label: meta.label,
      color: meta.color,
      open: openFindings.filter(matchFn).length,
      total: findings.filter(matchFn).length,
    }
  })

  const outcomeCounts = new Map<string, number>()
  for (const rev of reviews) {
    const key = rev.status || "unknown"
    outcomeCounts.set(key, (outcomeCounts.get(key) ?? 0) + 1)
  }
  const reviewOutcomes: ReviewOutcomeBucket[] = Array.from(
    outcomeCounts.entries()
  ).map(([key, count]) => ({
    key,
    label: key.replaceAll("_", " "),
    count,
    color: OUTCOME_COLORS[key] ?? "#193e50",
  }))

  const findingsByRepo = new Map<string, Finding[]>()
  for (const f of findings) {
    const fRepoId = reviewRepoById.get(f.review_id)
    if (!fRepoId) continue
    const list = findingsByRepo.get(fRepoId) ?? []
    list.push(f)
    findingsByRepo.set(fRepoId, list)
  }

  const repoComparisons: RepoComparisonRow[] = repos.map((r) => {
    const rFindings = findingsByRepo.get(r.id) ?? []
    const rOpen = rFindings.filter((f) => f.status === "open").length
    const rRisks = (r.dependencies?.packages ?? []).filter(
      (p) => p.advisories?.length
    ).length
    return {
      repoId: r.id,
      repoName: r.full_name,
      workspaceId: r.workspace_id,
      workspaceName: workspaceNames.get(r.workspace_id) || "Workspace",
      status: r.status,
      fileCount: r.file_count || 0,
      openFindings: rOpen,
      totalFindings: rFindings.length,
      reviewCount: (reviewIdsByRepo.get(r.id) ?? []).length,
      dependencyRisks: rRisks,
    }
  })

  const workspaceMap = new Map<string, WorkspaceComparisonRow>()
  for (const w of data.workspaces) {
    if (workspaceFilter !== "all" && w.id !== workspaceFilter) continue
    workspaceMap.set(w.id, {
      workspaceId: w.id,
      workspaceName: w.name,
      repoCount: 0,
      indexedRepos: 0,
      fileCount: 0,
      openFindings: 0,
      reviewCount: 0,
      dependencyRisks: 0,
    })
  }
  for (const row of repoComparisons) {
    const ws = workspaceMap.get(row.workspaceId)
    if (!ws) continue
    ws.repoCount++
    if (row.status === "indexed") ws.indexedRepos++
    ws.fileCount += row.fileCount
    ws.openFindings += row.openFindings
    ws.reviewCount += row.reviewCount
    ws.dependencyRisks += row.dependencyRisks
  }
  const workspaceComparisons = Array.from(workspaceMap.values())

  // Build historical activity only from actual timestamped records.
  const dayMap = new Map<string, ActivityDayPoint>()
  const ensureDay = (day: string) => {
    const existing = dayMap.get(day)
    if (existing) return existing
    const created: ActivityDayPoint = {
      date: day,
      reviews: 0,
      findings: 0,
      jobs: 0,
      total: 0,
    }
    dayMap.set(day, created)
    return created
  }

  for (const rev of reviews) {
    if (typeof rev.created === "number" && rev.created > 0) {
      const point = ensureDay(toIsoDay(rev.created))
      point.reviews++
      point.total++
    }
  }
  for (const f of findings) {
    if (typeof f.created === "number" && f.created > 0) {
      const point = ensureDay(toIsoDay(f.created))
      point.findings++
      point.total++
    }
  }
  for (const job of data.jobs ?? []) {
    if (workspaceFilter !== "all" && job.workspace_id !== workspaceFilter)
      continue
    if (repoFilter !== "all" && job.repo_id !== repoFilter) continue
    if (cutoffSec !== null && job.created < cutoffSec) continue
    if (typeof job.created === "number" && job.created > 0) {
      const point = ensureDay(toIsoDay(job.created))
      point.jobs++
      point.total++
    }
  }

  const activityTimeline = Array.from(dayMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  )

  return {
    repos,
    reviews,
    findings,
    openFindings,
    repoCount: repos.length,
    indexedRepoCount,
    indexingCoveragePct,
    totalIndexedFiles,
    openFindingCount: openFindings.length,
    highOrCriticalOpenCount: openFindings.filter(
      (f) => f.severity === "critical" || f.severity === "high"
    ).length,
    reviewedPrCount: reviews.length,
    dependencyRiskPackages,
    dependencyAdvisoriesCount,
    severityBuckets,
    reviewOutcomes,
    repoComparisons,
    workspaceComparisons,
    activityTimeline,
  }
}

export function formatCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value)
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replaceAll('"', '""')}"`
  }
  return raw
}

export function buildAnalyticsCsv({
  metrics,
  demo,
  workspaceLabel,
  repoLabel,
  severityFilter,
  dateRange,
}: {
  metrics: AnalyticsMetrics
  demo: boolean
  workspaceLabel: string
  repoLabel: string
  severityFilter: AnalyticsSeverityFilter
  dateRange: AnalyticsDateRange
}): string {
  const lines: string[] = []
  const pushRow = (cells: (string | number | null | undefined)[]) => {
    lines.push(cells.map(formatCsvCell).join(","))
  }

  pushRow(["Section", "Metric", "Value", "Notes"])
  pushRow([
    "Scope",
    "Mode",
    demo ? "Demo (Illustrative)" : "Live",
    "Workspace analytics export",
  ])
  pushRow(["Scope", "Workspace", workspaceLabel, ""])
  pushRow(["Scope", "Repository", repoLabel, ""])
  pushRow(["Scope", "Severity filter", severityFilter, ""])
  pushRow([
    "Scope",
    "Date filter",
    dateRange === "all" ? "All time" : `Last ${dateRange} days`,
    "",
  ])
  pushRow(["KPI", "Repositories", metrics.repoCount, `${metrics.indexedRepoCount} indexed`])
  pushRow(["KPI", "Indexed files", metrics.totalIndexedFiles, `${metrics.indexingCoveragePct}% repo coverage`])
  pushRow(["KPI", "Open findings", metrics.openFindingCount, `${metrics.highOrCriticalOpenCount} critical/high`])
  pushRow(["KPI", "Reviewed pull requests", metrics.reviewedPrCount, ""])
  pushRow(["KPI", "Dependency risk packages", metrics.dependencyRiskPackages, `${metrics.dependencyAdvisoriesCount} advisories`])
  lines.push("")

  pushRow([
    "Repository",
    "Workspace",
    "Status",
    "Indexed files",
    "Open findings",
    "Total findings",
    "Reviewed PRs",
    "Dependency risks",
  ])
  for (const row of metrics.repoComparisons) {
    pushRow([
      row.repoName,
      row.workspaceName,
      row.status,
      row.fileCount,
      row.openFindings,
      row.totalFindings,
      row.reviewCount,
      row.dependencyRisks,
    ])
  }
  lines.push("")

  pushRow(["Finding ID", "Severity", "Status", "Title", "File path"])
  for (const f of metrics.findings) {
    pushRow([f.id, f.severity, f.status, f.title, f.evidence?.path || ""])
  }

  return lines.join("\n")
}

export function AnalyticsDashboard({
  data,
  workspace,
  onWorkspaceChange,
  demo = false,
  loading = false,
  error = "",
  onRefresh,
}: {
  data: Portfolio
  workspace: string
  onWorkspaceChange: (workspaceId: string) => void
  demo?: boolean
  loading?: boolean
  error?: string
  onRefresh?: () => void
}) {
  const [repoFilter, setRepoFilter] = useState("all")
  const [severityFilter, setSeverityFilter] =
    useState<AnalyticsSeverityFilter>("all")
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>("all")
  const [comparisonMode, setComparisonMode] = useState<
    "repositories" | "workspaces"
  >("repositories")
  const [hoveredSeverity, setHoveredSeverity] = useState<string | null>(null)
  const [hoveredOutcome, setHoveredOutcome] = useState<string | null>(null)
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)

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

  const metrics = useMemo(
    () =>
      computeAnalyticsMetrics({
        data,
        workspaceFilter: workspace,
        repoFilter: effectiveRepoFilter,
        severityFilter,
        dateRange,
      }),
    [data, workspace, effectiveRepoFilter, severityFilter, dateRange]
  )

  const hasActiveFilters =
    workspace !== "all" ||
    effectiveRepoFilter !== "all" ||
    severityFilter !== "all" ||
    dateRange !== "all"

  const resetFilters = () => {
    onWorkspaceChange("all")
    setRepoFilter("all")
    setSeverityFilter("all")
    setDateRange("all")
  }

  const handleExportCsv = () => {
    const workspaceLabel =
      workspace === "all"
        ? "All workspaces"
        : data.workspaces.find((w) => w.id === workspace)?.name || workspace
    const repoLabel =
      effectiveRepoFilter === "all"
        ? "All repositories"
        : workspaceRepos.find((r) => r.id === effectiveRepoFilter)?.full_name ||
          effectiveRepoFilter
    const csv = buildAnalyticsCsv({
      metrics,
      demo,
      workspaceLabel,
      repoLabel,
      severityFilter,
      dateRange,
    })
    const dateSlug = new Date().toISOString().slice(0, 10)
    download(csv, `stackwise-analytics-${demo ? "demo-" : ""}${dateSlug}.csv`)
  }

  const maxSeverityTotal = Math.max(
    1,
    ...metrics.severityBuckets.map((b) => b.total)
  )

  const totalOutcomeCount = metrics.reviewOutcomes.reduce(
    (sum, item) => sum + item.count,
    0
  )

  const maxActivityTotal = Math.max(
    1,
    ...metrics.activityTimeline.map((p) => p.total)
  )

  const activeComparisonRows =
    comparisonMode === "repositories"
      ? metrics.repoComparisons
      : metrics.workspaceComparisons

  const maxComparisonFiles = Math.max(
    1,
    ...activeComparisonRows.map((r) => r.fileCount)
  )

  const activeSeverityInfo = metrics.severityBuckets.find(
    (b) => b.key === hoveredSeverity
  )
  const activeOutcomeInfo = metrics.reviewOutcomes.find(
    (o) => o.key === hoveredOutcome
  )
  const activeDayInfo = metrics.activityTimeline.find(
    (d) => d.date === hoveredDay
  )

  return (
    <section
      className="sw-analytics-page"
      aria-label="Repository and workspace analytics"
    >
      {demo && (
        <div
          className="sw-assistant-banner sw-assistant-banner-demo"
          role="note"
        >
          <Sparkles size={15} />
          <span>
            <strong>Demo mode · Illustrative metrics:</strong> Figures below
            reflect the sample workspace dataset, not live production
            repositories.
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

      <div className="sw-analytics-toolbar">
        <div className="sw-analytics-filters" role="group" aria-label="Analytics filters">
          <label className="sw-analytics-filter">
            <span>Workspace</span>
            <select
              aria-label="Analytics workspace filter"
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
              aria-label="Analytics repository filter"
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
              aria-label="Analytics severity filter"
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as AnalyticsSeverityFilter)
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
            <span>Date range</span>
            <select
              aria-label="Analytics date filter"
              value={dateRange}
              onChange={(e) =>
                setDateRange(e.target.value as AnalyticsDateRange)
              }
            >
              <option value="all">All recorded dates</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
        </div>

        <div className="sw-analytics-actions">
          <span
            className={`sw-badge ${demo ? "sw-badge-accent" : "sw-badge-good"}`}
          >
            {demo ? "Illustrative demo data" : "Live workspace metrics"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              className="sw-btn sw-btn-outline sw-btn-small"
              onClick={resetFilters}
            >
              <FilterX size={14} />
              <span>Reset filters</span>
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
          aria-label="Loading analytics metrics"
        >
          <LoaderCircle size={16} className="sw-spin" />
          <span>Refreshing portfolio analytics…</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="sw-analytics-kpis" aria-label="Key performance indicators">
        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Repositories</span>
            <FolderGit2 size={16} />
          </div>
          <strong>{metrics.repoCount}</strong>
          <small>
            {metrics.indexedRepoCount} indexed ·{" "}
            {metrics.repoCount - metrics.indexedRepoCount} unindexed
          </small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Indexed files</span>
            <FileCode2 size={16} />
          </div>
          <strong>{metrics.totalIndexedFiles.toLocaleString("en")}</strong>
          <small>{metrics.indexingCoveragePct}% repository coverage</small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Open findings</span>
            <ShieldAlert size={16} />
          </div>
          <strong>{metrics.openFindingCount}</strong>
          <small>
            {metrics.highOrCriticalOpenCount} critical/high open
          </small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Reviewed PRs</span>
            <GitPullRequest size={16} />
          </div>
          <strong>{metrics.reviewedPrCount}</strong>
          <small>
            {
              metrics.reviews.filter((r) => r.status === "approved").length
            }{" "}
            approved in scope
          </small>
        </article>

        <article className="sw-analytics-kpi">
          <div className="sw-analytics-kpi-head">
            <span>Dependency risks</span>
            <AlertCircle size={16} />
          </div>
          <strong>{metrics.dependencyRiskPackages}</strong>
          <small>
            {metrics.dependencyAdvisoriesCount} known advisories matched
          </small>
        </article>
      </div>

      {/* Primary Charts Grid */}
      <div className="sw-analytics-grid">
        {/* 1. Security Findings by Severity */}
        <article
          className="sw-analytics-card"
          aria-label="Security findings by severity"
        >
          <header className="sw-analytics-card-head">
            <div>
              <h3>Security findings by severity</h3>
              <p>Open vs. total findings in the selected scope.</p>
            </div>
            <BarChart3 size={16} />
          </header>

          {metrics.findings.length === 0 ? (
            <div className="sw-analytics-empty">
              <CheckCircle2 size={18} />
              <p>No findings match the current workspace, repository, severity, or date filters.</p>
            </div>
          ) : (
            <>
              <div
                className="sw-analytics-bars"
                role="img"
                aria-label="Bar chart of findings by severity"
              >
                {metrics.severityBuckets.map((bucket) => {
                  const totalPct = Math.round(
                    (100 * bucket.total) / maxSeverityTotal
                  )
                  const openPct = bucket.total
                    ? Math.round((100 * bucket.open) / bucket.total)
                    : 0
                  return (
                    <div
                      key={bucket.key}
                      className="sw-analytics-bar-row"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredSeverity(bucket.key)}
                      onMouseLeave={() => setHoveredSeverity(null)}
                      onFocus={() => setHoveredSeverity(bucket.key)}
                      onBlur={() => setHoveredSeverity(null)}
                      aria-label={`${bucket.label}: ${bucket.open} open, ${bucket.total} total`}
                    >
                      <span className="sw-analytics-bar-label">
                        {bucket.label}
                      </span>
                      <div className="sw-analytics-bar-track">
                        <div
                          className="sw-analytics-bar-total"
                          style={{
                            width: `${totalPct}%`,
                            backgroundColor: `${bucket.color}33`,
                          }}
                        >
                          <div
                            className="sw-analytics-bar-open"
                            style={{
                              width: `${openPct}%`,
                              backgroundColor: bucket.color,
                            }}
                          />
                        </div>
                      </div>
                      <span className="sw-analytics-bar-val">
                        {bucket.open}/{bucket.total}
                      </span>
                    </div>
                  )
                })}
              </div>

              <div className="sw-analytics-tooltip" role="status">
                {activeSeverityInfo ? (
                  <span>
                    <strong>{activeSeverityInfo.label}:</strong>{" "}
                    {activeSeverityInfo.open} open of{" "}
                    {activeSeverityInfo.total} total findings
                  </span>
                ) : (
                  <span>
                    Hover or focus a severity bar to inspect open/total counts.
                  </span>
                )}
              </div>

              <div className="sw-analytics-legend" aria-label="Severity legend">
                <span>
                  <i style={{ backgroundColor: "#0e8275" }} /> Solid: Open
                </span>
                <span>
                  <i style={{ backgroundColor: "#0e827544" }} /> Tinted: Total
                </span>
              </div>
            </>
          )}
        </article>

        {/* 2. Repository Indexing Coverage */}
        <article
          className="sw-analytics-card"
          aria-label="Repository indexing coverage"
        >
          <header className="sw-analytics-card-head">
            <div>
              <h3>Repository indexing coverage</h3>
              <p>Snapshot readiness and recorded file counts.</p>
            </div>
            <FolderGit2 size={16} />
          </header>

          {metrics.repos.length === 0 ? (
            <div className="sw-analytics-empty">
              <FolderGit2 size={18} />
              <p>No repositories in the selected workspace or repository filter.</p>
            </div>
          ) : (
            <div className="sw-analytics-coverage">
              <svg
                viewBox="0 0 120 120"
                className="sw-analytics-donut"
                role="img"
                aria-label={`${metrics.indexingCoveragePct}% of repositories indexed (${metrics.indexedRepoCount} of ${metrics.repoCount})`}
              >
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#e1e8ec"
                  strokeWidth="12"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke="#0e8275"
                  strokeWidth="12"
                  strokeDasharray={`${(2 * Math.PI * 46 * metrics.indexingCoveragePct) / 100} ${2 * Math.PI * 46}`}
                  strokeLinecap="round"
                  transform="rotate(-90 60 60)"
                />
                <text
                  x="60"
                  y="57"
                  textAnchor="middle"
                  className="sw-analytics-donut-pct"
                >
                  {metrics.indexingCoveragePct}%
                </text>
                <text
                  x="60"
                  y="73"
                  textAnchor="middle"
                  className="sw-analytics-donut-sub"
                >
                  indexed
                </text>
              </svg>

              <div className="sw-analytics-coverage-list">
                {metrics.repos.map((r) => (
                  <div key={r.id} className="sw-analytics-coverage-item">
                    <div>
                      <strong>{r.full_name}</strong>
                      <small>
                        {r.file_count || 0} files · {r.branch || "main"}
                      </small>
                    </div>
                    <span
                      className={`sw-badge ${
                        r.status === "indexed"
                          ? "sw-badge-good"
                          : "sw-badge-warn"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* 3. Pull Request Review Outcomes */}
        <article
          className="sw-analytics-card"
          aria-label="Pull request review outcomes"
        >
          <header className="sw-analytics-card-head">
            <div>
              <h3>Pull request review outcomes</h3>
              <p>Human review decisions across filtered PRs.</p>
            </div>
            <GitPullRequest size={16} />
          </header>

          {metrics.reviews.length === 0 ? (
            <div className="sw-analytics-empty">
              <GitPullRequest size={18} />
              <p>No pull request reviews match the current filters.</p>
            </div>
          ) : (
            <>
              <div
                className="sw-analytics-stacked"
                role="img"
                aria-label="Pull request outcomes distribution"
              >
                {metrics.reviewOutcomes.map((bucket) => {
                  const pct = totalOutcomeCount
                    ? (100 * bucket.count) / totalOutcomeCount
                    : 0
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      className="sw-analytics-stacked-seg"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: bucket.color,
                      }}
                      onMouseEnter={() => setHoveredOutcome(bucket.key)}
                      onMouseLeave={() => setHoveredOutcome(null)}
                      onFocus={() => setHoveredOutcome(bucket.key)}
                      onBlur={() => setHoveredOutcome(null)}
                      aria-label={`${bucket.label}: ${bucket.count} reviews (${Math.round(pct)}%)`}
                    />
                  )
                })}
              </div>

              <div className="sw-analytics-outcome-list">
                {metrics.reviewOutcomes.map((bucket) => {
                  const pct = totalOutcomeCount
                    ? Math.round((100 * bucket.count) / totalOutcomeCount)
                    : 0
                  return (
                    <div
                      key={bucket.key}
                      className="sw-analytics-outcome-row"
                    >
                      <span>
                        <i style={{ backgroundColor: bucket.color }} />
                        {bucket.label}
                      </span>
                      <b>
                        {bucket.count} ({pct}%)
                      </b>
                    </div>
                  )
                })}
              </div>

              <div className="sw-analytics-tooltip" role="status">
                {activeOutcomeInfo ? (
                  <span>
                    <strong>{activeOutcomeInfo.label}:</strong>{" "}
                    {activeOutcomeInfo.count} of {totalOutcomeCount} reviews
                  </span>
                ) : (
                  <span>
                    Hover or focus a segment to inspect review outcome counts.
                  </span>
                )}
              </div>
            </>
          )}
        </article>
      </div>

      {/* Comparison & Historical Activity */}
      <div className="sw-analytics-bottom-grid">
        {/* 4. Repository & Workspace Comparison */}
        <article
          className="sw-analytics-card"
          aria-label="Repository and workspace comparison"
        >
          <header className="sw-analytics-card-head">
            <div>
              <h3>Repository &amp; workspace comparison</h3>
              <p>Compare indexed files, open findings, PRs, and dependency risks.</p>
            </div>
            <div className="sw-analytics-toggle" role="group" aria-label="Comparison grouping">
              <button
                type="button"
                className={comparisonMode === "repositories" ? "is-active" : ""}
                onClick={() => setComparisonMode("repositories")}
              >
                Repositories
              </button>
              <button
                type="button"
                className={comparisonMode === "workspaces" ? "is-active" : ""}
                onClick={() => setComparisonMode("workspaces")}
              >
                Workspaces
              </button>
            </div>
          </header>

          {activeComparisonRows.length === 0 ? (
            <div className="sw-analytics-empty">
              <BarChart3 size={18} />
              <p>No records available to compare for the selected filters.</p>
            </div>
          ) : (
            <div className="sw-analytics-table-wrap">
              <table className="sw-analytics-table">
                <thead>
                  <tr>
                    <th>
                      {comparisonMode === "repositories"
                        ? "Repository"
                        : "Workspace"}
                    </th>
                    <th>Files</th>
                    <th>Open findings</th>
                    <th>PRs</th>
                    <th>Dep. risks</th>
                  </tr>
                </thead>
                <tbody>
                  {activeComparisonRows.map((row) => {
                    const key =
                      "repoId" in row ? row.repoId : row.workspaceId
                    const title =
                      "repoName" in row ? row.repoName : row.workspaceName
                    const sub =
                      "repoName" in row
                        ? row.workspaceName
                        : `${row.indexedRepos}/${row.repoCount} indexed`
                    const filePct = Math.round(
                      (100 * row.fileCount) / maxComparisonFiles
                    )
                    return (
                      <tr key={key}>
                        <td>
                          <strong>{title}</strong>
                          <small>{sub}</small>
                        </td>
                        <td>
                          <div className="sw-analytics-inline-bar">
                            <span>{row.fileCount}</span>
                            <div>
                              <i style={{ width: `${filePct}%` }} />
                            </div>
                          </div>
                        </td>
                        <td>{row.openFindings}</td>
                        <td>{row.reviewCount}</td>
                        <td>{row.dependencyRisks}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>

        {/* 5. Historical Activity Trends (Strict Real-Timestamp Only) */}
        <article
          className="sw-analytics-card"
          aria-label="Historical activity trends"
        >
          <header className="sw-analytics-card-head">
            <div>
              <h3>Historical activity trends</h3>
              <p>
                Plotted strictly from recorded timestamps (reviews, findings,
                and jobs).
              </p>
            </div>
            <Activity size={16} />
          </header>

          {metrics.activityTimeline.length === 0 ? (
            <div className="sw-analytics-empty">
              <Activity size={18} />
              <p>
                Historical trend data is unavailable for the selected filters.
                Stackwise only plots recorded timestamped events.
              </p>
            </div>
          ) : (
            <>
              <div
                className="sw-analytics-timeline"
                role="img"
                aria-label={`Activity timeline across ${metrics.activityTimeline.length} recorded days`}
              >
                {metrics.activityTimeline.map((point) => {
                  const heightPct = Math.max(
                    10,
                    Math.round((100 * point.total) / maxActivityTotal)
                  )
                  return (
                    <button
                      key={point.date}
                      type="button"
                      className="sw-analytics-timeline-col"
                      onMouseEnter={() => setHoveredDay(point.date)}
                      onMouseLeave={() => setHoveredDay(null)}
                      onFocus={() => setHoveredDay(point.date)}
                      onBlur={() => setHoveredDay(null)}
                      aria-label={`${point.date}: ${point.total} events (${point.reviews} reviews, ${point.findings} findings, ${point.jobs} jobs)`}
                    >
                      <span className="sw-analytics-timeline-count">
                        {point.total}
                      </span>
                      <div className="sw-analytics-timeline-bar-wrap">
                        <div
                          className="sw-analytics-timeline-bar"
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="sw-analytics-timeline-date">
                        {point.date.slice(5)}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="sw-analytics-tooltip" role="status">
                {activeDayInfo ? (
                  <span>
                    <strong>{activeDayInfo.date}:</strong>{" "}
                    {activeDayInfo.reviews} reviews · {activeDayInfo.findings}{" "}
                    findings · {activeDayInfo.jobs} jobs
                  </span>
                ) : (
                  <span>
                    Hover or focus a day bar to inspect recorded event counts.
                  </span>
                )}
              </div>
            </>
          )}
        </article>
      </div>
    </section>
  )
}
