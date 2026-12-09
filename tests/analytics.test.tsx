import { afterEach, expect, test, vi } from "vitest"
import {
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import StackwiseApp from "@/components/stackwise-app"
import {
  buildAnalyticsCsv,
  computeAnalyticsMetrics,
  formatCsvCell,
} from "@/components/analytics-dashboard"
import type { Portfolio } from "@/lib/stackwise/types"
import fixture from "./stackwise-demo.json"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, "", "/")
})

function mockDemo(data: typeof fixture = fixture) {
  window.history.replaceState(null, "", "/dashboard?demo=1")
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    void options
    return new Response(
      JSON.stringify(
        url.endsWith("session") ? { user: null, setup: {} } : data
      ),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

async function navigate(name: string) {
  await userEvent.click(
    within(
      screen.getByRole("navigation", { name: "Workspace navigation" })
    ).getByRole("button", { name: new RegExp(name) })
  )
}

test("computeAnalyticsMetrics calculates KPIs, comparisons, and date-filtered timelines accurately", () => {
  const portfolio = fixture as unknown as Portfolio
  const metrics = computeAnalyticsMetrics({
    data: portfolio,
    workspaceFilter: "all",
    repoFilter: "all",
    severityFilter: "all",
    dateRange: "all",
  })

  expect(metrics.repoCount).toBe(portfolio.repositories.length)
  expect(metrics.indexedRepoCount).toBe(
    portfolio.repositories.filter((r) => r.status === "indexed").length
  )
  expect(metrics.openFindingCount).toBe(
    portfolio.findings.filter((f) => f.status === "open").length
  )
  expect(metrics.reviewedPrCount).toBe(portfolio.reviews.length)
  expect(metrics.workspaceComparisons.length).toBe(portfolio.workspaces.length)

  // Filtering by severity narrows findings without fabricating trends
  const highOnly = computeAnalyticsMetrics({
    data: portfolio,
    workspaceFilter: "all",
    repoFilter: "all",
    severityFilter: "high",
    dateRange: "all",
  })
  expect(
    highOnly.findings.every((f) => f.severity === "high")
  ).toBe(true)

  // Empty timestamped portfolio produces an empty timeline (never fabricated)
  const emptyTimeline = computeAnalyticsMetrics({
    data: {
      ...portfolio,
      reviews: [],
      findings: [],
      jobs: [],
    },
    workspaceFilter: "all",
    repoFilter: "all",
    severityFilter: "all",
    dateRange: "all",
  })
  expect(emptyTimeline.activityTimeline).toEqual([])
})

test("buildAnalyticsCsv formats RFC-4180 CSV with KPI, repository, and finding rows", () => {
  expect(formatCsvCell('hello, "world"')).toBe('"hello, ""world"""')

  const portfolio = fixture as unknown as Portfolio
  const metrics = computeAnalyticsMetrics({
    data: portfolio,
    workspaceFilter: "all",
    repoFilter: "all",
    severityFilter: "all",
    dateRange: "all",
  })

  const csv = buildAnalyticsCsv({
    metrics,
    demo: true,
    workspaceLabel: "All workspaces",
    repoLabel: "All repositories",
    severityFilter: "all",
    dateRange: "all",
  })

  expect(csv).toContain("Demo (Illustrative)")
  expect(csv).toContain("KPI,Repositories,")
  expect(csv).toContain("Repository,Workspace,Status,Indexed files")
  expect(csv).toContain("Finding ID,Severity,Status,Title,File path")
})

test("Analytics sidebar view renders KPIs, filters, empty states, and CSV export in demo mode", async () => {
  const tenDaysAgoSec = Math.floor(Date.now() / 1000) - 10 * 86400
  mockDemo({
    ...fixture,
    reviews: fixture.reviews.map((r) => ({ ...r, created: tenDaysAgoSec })),
  })
  const createObjectURL = vi.fn(() => "blob:mock-csv")
  const revokeObjectURL = vi.fn()
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL,
    revokeObjectURL,
  })

  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("Analytics")
  await screen.findByRole("heading", { name: "Analytics" })

  // Demo mode labeling
  expect(screen.getByText(/Demo mode · Illustrative metrics:/)).toBeTruthy()
  expect(screen.getByText("Illustrative demo data")).toBeTruthy()

  // KPI cards present
  const kpiRegion = screen.getByLabelText("Key performance indicators")
  expect(within(kpiRegion).getByText("Repositories")).toBeTruthy()
  expect(within(kpiRegion).getByText("Indexed files")).toBeTruthy()
  expect(within(kpiRegion).getByText("Open findings")).toBeTruthy()
  expect(within(kpiRegion).getByText("Reviewed PRs")).toBeTruthy()
  expect(within(kpiRegion).getByText("Dependency risks")).toBeTruthy()

  // Historical activity chart renders when timestamped records exist
  expect(
    screen.getByRole("img", { name: /Activity timeline across 1 recorded days/ })
  ).toBeTruthy()

  // Toggle comparison mode
  const comparisonToggle = screen.getByRole("group", {
    name: "Comparison grouping",
  })
  await userEvent.click(
    within(comparisonToggle).getByRole("button", { name: "Workspaces" })
  )
  expect(screen.getByRole("columnheader", { name: "Workspace" })).toBeTruthy()

  // Date filter to Last 7 days excludes 10-day-old timestamps and shows honest unavailable state
  await userEvent.selectOptions(
    screen.getByLabelText("Analytics date filter"),
    "7"
  )
  expect(
    screen.getByText(/Historical trend data is unavailable for the selected filters/)
  ).toBeTruthy()

  // Reset filters restores all data and the historical activity chart
  await userEvent.click(screen.getByRole("button", { name: "Reset filters" }))
  expect(
    screen.queryByText(/Historical trend data is unavailable/)
  ).toBeNull()
  expect(
    screen.getByRole("img", { name: /Activity timeline across 1 recorded days/ })
  ).toBeTruthy()

  // Export CSV triggers download
  await userEvent.click(screen.getByRole("button", { name: "Export CSV" }))
  expect(createObjectURL).toHaveBeenCalledTimes(1)
})
