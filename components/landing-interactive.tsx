"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  FileCode2,
  GitBranch,
  Menu,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react"
import { StackwiseBrand } from "@/components/stackwise-brand"

export function GitHubIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  )
}

const NAV_LINKS = [
  { href: "#product", label: "Product" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#security", label: "Security" },
  { href: "#pricing", label: "Pricing" },
]

export function LandingNav() {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen])

  return (
    <header className="sw-lp-nav-wrap">
      <div className="sw-lp-nav">
        <Link href="/" aria-label="Stackwise home">
          <StackwiseBrand />
        </Link>

        <nav className="sw-lp-nav-links" aria-label="Main navigation">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="sw-lp-nav-actions">
          <Link
            className="sw-btn sw-btn-outline sw-btn-small"
            href="/dashboard?demo=1"
          >
            Explore Demo
          </Link>
          <a
            className="sw-btn sw-btn-github sw-btn-small"
            href="/api/auth/github"
            aria-label="Sign in with GitHub"
          >
            <GitHubIcon size={15} />
            <span>Sign in with GitHub</span>
          </a>
        </div>

        <button
          type="button"
          className="sw-lp-mobile-toggle"
          aria-expanded={mobileOpen}
          aria-controls="sw-lp-mobile-menu"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="sw-lp-mobile-menu" className="sw-lp-mobile-menu">
          <nav aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="sw-lp-mobile-actions">
            <Link
              className="sw-btn sw-btn-outline"
              href="/dashboard?demo=1"
              onClick={() => setMobileOpen(false)}
            >
              Explore Demo
            </Link>
            <a
              className="sw-btn sw-btn-github"
              href="/api/auth/github"
              onClick={() => setMobileOpen(false)}
            >
              <GitHubIcon size={16} />
              <span>Sign in with GitHub</span>
            </a>
          </div>
        </div>
      )}
    </header>
  )
}

type ShowcaseTabId = "codegraph" | "assistant" | "analytics" | "security"

const SHOWCASE_TABS: {
  id: ShowcaseTabId
  label: string
  icon: typeof GitBranch
  title: string
  summary: string
  bullets: string[]
}[] = [
  {
    id: "codegraph",
    label: "CodeGraph",
    icon: GitBranch,
    title: "Explore static file & symbol relationships",
    summary:
      "Inspect Python imports and function call graphs extracted directly from your indexed commit snapshot, with interactive node focus and filtering.",
    bullets: [
      "Filter by file path or symbol name",
      "Click any symbol to trace callers & callees",
      "Honest static-analysis boundaries",
    ],
  },
  {
    id: "assistant",
    label: "AI Assistant",
    icon: Sparkles,
    title: "Ask technical questions backed by source citations",
    summary:
      "Query any indexed repository in natural language. Responses include formatted code blocks and expandable file-and-line citations isolated per repository.",
    bullets: [
      "Repository-isolated conversation history",
      "Exact file path, symbol, and line citations",
      "Categorized prompts for security & debugging",
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
    title: "Track indexing coverage, findings & review outcomes",
    summary:
      "Filter KPIs, severity distributions, repository comparisons, and timestamped activity trends across workspaces—with RFC-4180 CSV export.",
    bullets: [
      "Workspace, repository, severity & date filters",
      "Plotted strictly from recorded timestamps",
      "One-click CSV export for client reporting",
    ],
  },
  {
    id: "security",
    label: "Security Center",
    icon: ShieldAlert,
    title: "Triage code findings & OSV dependency advisories",
    summary:
      "Review secret-redacted evidence, CVE/OSV references, and remediation guidance with role-scoped human approval and formula-safe CSV exports.",
    bullets: [
      "Secret redaction on snippets & exports",
      "Direct exact-version OSV advisory matching",
      "Human-approved Resolve & Dismiss workflows",
    ],
  },
]

export function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>("codegraph")
  const current =
    SHOWCASE_TABS.find((t) => t.id === activeTab) ?? SHOWCASE_TABS[0]

  return (
    <div className="sw-lp-showcase">
      <div
        className="sw-lp-showcase-tabs"
        role="tablist"
        aria-label="Stackwise product modules"
      >
        {SHOWCASE_TABS.map((tab) => {
          const Icon = tab.icon
          const selected = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`sw-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`sw-panel-${tab.id}`}
              className={`sw-lp-showcase-tab ${selected ? "is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`sw-panel-${current.id}`}
        aria-labelledby={`sw-tab-${current.id}`}
        className="sw-lp-showcase-panel"
      >
        <div className="sw-lp-showcase-copy">
          <span className="sw-badge sw-badge-accent">
            Illustrative demo preview
          </span>
          <h3>{current.title}</h3>
          <p>{current.summary}</p>
          <ul className="sw-lp-check-list">
            {current.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <div className="sw-lp-showcase-cta">
            <Link className="sw-btn sw-btn-green" href="/dashboard?demo=1">
              Open {current.label} in Demo <ArrowRight size={15} />
            </Link>
            <Link className="sw-text-link" href="/dashboard">
              Launch workspace <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>

        <div className="sw-lp-showcase-visual" aria-label={`${current.label} illustrative preview`}>
          {current.id === "codegraph" && (
            <div className="sw-lp-mock-card">
              <div className="sw-lp-mock-head">
                <strong>CodeGraph · acme/api-service</strong>
                <span>4 symbols · static Python</span>
              </div>
              <svg
                viewBox="0 0 360 190"
                className="sw-lp-svg-graph"
                role="img"
                aria-label="Illustrative call graph from auth/routes.py to accounts/service.py"
              >
                <line x1="72" y1="95" x2="180" y2="52" stroke="#789ba6" strokeWidth="2" />
                <line x1="180" y1="52" x2="290" y2="52" stroke="#789ba6" strokeWidth="2" />
                <line x1="72" y1="95" x2="180" y2="142" stroke="#90e1d4" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="72" cy="95" r="22" fill="#0e8275" stroke="#90e1d4" strokeWidth="2" />
                <text x="72" y="99" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">route</text>
                <text x="72" y="132" textAnchor="middle" fill="#193341" fontSize="9.5">auth/routes.py</text>

                <circle cx="180" cy="52" r="22" fill="#193e50" stroke="#90e1d4" strokeWidth="2" />
                <text x="180" y="56" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">fetch</text>
                <text x="180" y="88" textAnchor="middle" fill="#193341" fontSize="9.5">accounts/service.py</text>

                <circle cx="290" cy="52" r="22" fill="#193e50" stroke="#90e1d4" strokeWidth="2" />
                <text x="290" y="56" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">load</text>
                <text x="290" y="88" textAnchor="middle" fill="#193341" fontSize="9.5">accounts/store.py</text>

                <circle cx="180" cy="142" r="20" fill="#193e50" stroke="#90e1d4" strokeWidth="2" />
                <text x="180" y="146" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="600">client</text>
                <text x="180" y="176" textAnchor="middle" fill="#193341" fontSize="9.5">payments/client.py</text>
              </svg>
            </div>
          )}

          {current.id === "assistant" && (
            <div className="sw-lp-mock-card">
              <div className="sw-lp-mock-head">
                <strong>AI Assistant · acme/api-service</strong>
                <span className="sw-badge sw-badge-good">Cited</span>
              </div>
              <div className="sw-lp-mock-q">
                How is account ownership checked in the account route?
              </div>
              <div className="sw-lp-mock-a">
                <p>
                  <code>get_account</code> forwards <code>user_id</code> directly
                  to <code>fetch_account(user_id)</code> without validating the
                  caller&apos;s session identity.
                </p>
                <div className="sw-lp-mock-cite">
                  <FileCode2 size={14} />
                  <span>auth/routes.py:7–9 · get_account</span>
                </div>
              </div>
            </div>
          )}

          {current.id === "analytics" && (
            <div className="sw-lp-mock-card">
              <div className="sw-lp-mock-head">
                <strong>Portfolio Analytics</strong>
                <span>Illustrative sample</span>
              </div>
              <div className="sw-lp-mock-kpis">
                <div>
                  <small>Coverage</small>
                  <strong>100%</strong>
                </div>
                <div>
                  <small>Open findings</small>
                  <strong>4</strong>
                </div>
                <div>
                  <small>Reviewed PRs</small>
                  <strong>3</strong>
                </div>
              </div>
              <div className="sw-lp-mock-bars">
                <div>
                  <span>High</span>
                  <div><i style={{ width: "68%", background: "#b84b58" }} /></div>
                  <b>2</b>
                </div>
                <div>
                  <span>Medium</span>
                  <div><i style={{ width: "42%", background: "#c58a2b" }} /></div>
                  <b>1</b>
                </div>
                <div>
                  <span>Low</span>
                  <div><i style={{ width: "30%", background: "#0e8275" }} /></div>
                  <b>1</b>
                </div>
              </div>
            </div>
          )}

          {current.id === "security" && (
            <div className="sw-lp-mock-card">
              <div className="sw-lp-mock-head">
                <strong>Security Center</strong>
                <span className="sw-badge sw-badge-bad">2 High</span>
              </div>
              <div className="sw-lp-mock-sec-row">
                <div>
                  <strong>TLS certificate verification disabled</strong>
                  <small>auth/routes.py:14–16 · Static analysis</small>
                </div>
                <span className="sw-badge sw-badge-warn">Open</span>
              </div>
              <div className="sw-lp-mock-sec-row">
                <div>
                  <strong>requests@2.31.0 · OSV Advisory</strong>
                  <small>requirements.txt · Secret redaction active</small>
                </div>
                <span className="sw-badge sw-badge-bad">GHSA-9wx4</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const FAQ_ITEMS = [
  {
    q: "Does Stackwise execute or modify my repository code?",
    a: "No. Stackwise stores indexed source snapshots in the workspace database (up to 350 files and 3 MB per repository) without running repository scripts, and never pushes commits, merges pull requests, or modifies source code automatically.",
  },
  {
    q: "Can I explore Stackwise without connecting a GitHub account?",
    a: "Yes. Click Explore Demo to open the interactive dashboard with clearly labeled illustrative workspaces, CodeGraph, AI Assistant, Analytics, and Security Center.",
  },
  {
    q: "How does Stackwise keep client workspaces isolated?",
    a: "Each client workspace has its own scoped access keys, role permissions (owner, reviewer, viewer), encrypted repository tokens, and server-side workspace ownership checks on every API request.",
  },
  {
    q: "What are the limits of CodeGraph and dependency scanning?",
    a: "CodeGraph extracts static Python imports and function calls (dynamic dispatch and non-Python call graphs are not represented). Dependency scanning checks exact pinned versions against OSV advisories rather than resolving full transitive trees.",
  },
]

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <div className="sw-lp-faq-list">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx
        return (
          <div
            key={item.q}
            className={`sw-lp-faq-item ${isOpen ? "is-open" : ""}`}
          >
            <button
              type="button"
              className="sw-lp-faq-q"
              aria-expanded={isOpen}
              aria-controls={`sw-faq-ans-${idx}`}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
            >
              <span>{item.q}</span>
              <ChevronDown size={18} />
            </button>
            {isOpen && (
              <div id={`sw-faq-ans-${idx}`} className="sw-lp-faq-a">
                <p>{item.a}</p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
