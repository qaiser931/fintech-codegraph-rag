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
  buildSecurityCsv,
  computeSecuritySummary,
  extractAdvisoryRefs,
  redactSecrets,
  sanitizeCsvCell,
} from "@/components/security-center"
import type { Finding, Portfolio } from "@/lib/stackwise/types"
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

test("redactSecrets masks tokens, JWTs, PEM keys, and database URLs", () => {
  const sample = [
    "GITHUB_TOKEN=ghp_1234567890abcdefghij1234567890",
    "STRIPE=sk_live_abcdefghijklmnop1234",
    "JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.signaturepart12345",
    "DB=postgres://admin:supersecretpass@db.example.com:5432/app",
    "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----",
  ].join("\n")

  const redacted = redactSecrets(sample)
  expect(redacted).not.toContain("ghp_1234567890")
  expect(redacted).not.toContain("sk_live_abcdefgh")
  expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9")
  expect(redacted).not.toContain("supersecretpass")
  expect(redacted).not.toContain("MIIEowIBAAKCAQEA")
  expect(redacted).toContain("[REDACTED]")
  expect(redacted).toContain("[REDACTED PRIVATE KEY]")
})

test("sanitizeCsvCell prevents formula injection and buildSecurityCsv redacts secrets", () => {
  expect(sanitizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')")
  expect(sanitizeCsvCell("+1+1")).toBe("'+1+1")
  expect(sanitizeCsvCell("-2+3")).toBe("'-2+3")
  expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)")

  const findings: Finding[] = [
    {
      id: "f-1",
      workspace_id: "ws-1",
      review_id: "rev-1",
      severity: "critical",
      title: "=HYPERLINK(\"http://evil\") leaked sk_live_abcdefghijklmnop1234",
      detail: "Found CVE-2026-12345 in config",
      next_step: "Rotate token immediately",
      evidence: {
        path: "config.py",
        start: 10,
        end: 12,
        sha: "abc1234",
        symbol: "CFG",
        text: "API_KEY = 'supersecretvalue123'",
      },
      patch: "",
      origin: "static",
      status: "open",
      feedback: null,
    },
  ]

  const csv = buildSecurityCsv({
    findings,
    vulnerableDeps: [],
    repoNameByFinding: new Map([["f-1", "acme/app"]]),
    workspaceName: () => "Acme",
    demo: false,
  })

  expect(csv).not.toContain("sk_live_abcdefghijklmnop1234")
  expect(csv).toContain("'=HYPERLINK")
  expect(csv).toContain("CVE-2026-12345")
})

test("computeSecuritySummary and extractAdvisoryRefs compute accurate counts", () => {
  const portfolio = fixture as unknown as Portfolio
  const summary = computeSecuritySummary(portfolio.findings, [])
  expect(summary.openCount).toBe(
    portfolio.findings.filter((f) => f.status === "open").length
  )
  expect(summary.highOpen).toBe(
    portfolio.findings.filter(
      (f) => f.status === "open" && f.severity === "high"
    ).length
  )
  expect(
    extractAdvisoryRefs("Matches CVE-2025-1111 and GHSA-abcd-1234-efgh.")
  ).toEqual(["CVE-2025-1111", "GHSA-ABCD-1234-EFGH"])
})

test("Security Center renders findings, details, filters, and session-only demo actions", async () => {
  const fetchMock = mockDemo()
  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("Security Center")
  await screen.findByRole("heading", { name: "Security Center" })

  expect(
    screen.getByText(/Demo mode · Simulated security findings:/)
  ).toBeTruthy()

  // Inspect first finding
  const inspectButtons = screen.getAllByRole("button", { name: "Inspect" })
  await userEvent.click(inspectButtons[0])
  expect(screen.getByText("Vulnerability description")).toBeTruthy()
  expect(screen.getByText("Recommended remediation")).toBeTruthy()
  expect(screen.getByText(/Session-only demo action/)).toBeTruthy()

  // Resolve in demo mode updates UI without POST
  await userEvent.click(screen.getByRole("button", { name: "Resolve" }))
  expect(
    fetchMock.mock.calls.every(
      ([, options]) => !options || (options as RequestInit).method !== "POST"
    )
  ).toBeTruthy()
})

test("Security Center enforces read-only viewer authorization boundaries", async () => {
  window.history.replaceState(null, "", "/dashboard")
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.endsWith("session")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                name: "Client Viewer",
                role: "viewer",
                csrf: "viewer-csrf",
                workspace_id: "demo-alpha",
              },
              setup: {},
            })
          )
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ ...fixture, demo: false }))
      )
    })
  )

  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("Security Center")
  await screen.findByRole("heading", { name: "Security Center" })

  expect(screen.getByText("Read-only access")).toBeTruthy()
  const inspectButtons = screen.getAllByRole("button", { name: "Inspect" })
  await userEvent.click(inspectButtons[0])

  const resolveBtn = screen.getByRole("button", {
    name: "Resolve",
  }) as HTMLButtonElement
  expect(resolveBtn.disabled).toBe(true)
})
