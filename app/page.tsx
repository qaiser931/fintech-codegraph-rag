import { ReportPricing } from "@/components/report-pricing"
import Link from "next/link"
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  Code2,
  Cpu,
  FileCheck2,
  GitBranch,
  GitPullRequest,
  Landmark,
  Layers3,
  LockKeyhole,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"
import { StackwiseBrand } from "@/components/stackwise-brand"
import {
  FaqAccordion,
  GitHubIcon,
  LandingNav,
  ProductShowcase,
} from "@/components/landing-interactive"

export default function HomePage() {
  return (
    <div className="sw-site sw-lp">
      <a className="sw-skip" href="#main">
        Skip to content
      </a>

      <LandingNav />

      <main id="main" tabIndex={-1}>
        {/* HERO SECTION */}
        <section className="sw-lp-hero">
          <div className="sw-lp-hero-inner">
            <div className="sw-lp-hero-copy">
              <div className="sw-eyebrow">
                <span className="sw-live-dot" /> REPOSITORY INTELLIGENCE &amp;
                EVIDENCE-LED CODE REVIEW
              </div>
              <h1>
                Understand every repository.
                <span> Ship with verified evidence.</span>
              </h1>
              <p className="sw-lp-hero-lead">
                Stackwise brings CodeGraph dependency exploration, cited AI Q&amp;A,
                pull request reviews, portfolio analytics, and security triage into
                isolated client workspaces—without executing or altering your code.
              </p>

              <div className="sw-lp-hero-actions">
                <a
                  className="sw-btn sw-btn-github"
                  href="/api/auth/github"
                  aria-label="Continue with GitHub"
                >
                  <GitHubIcon size={17} />
                  <span>Continue with GitHub</span>
                </a>
                <Link className="sw-btn sw-btn-green" href="/dashboard">
                  Open your workspace <ArrowRight size={16} />
                </Link>
                <Link
                  className="sw-btn sw-btn-outline sw-lp-btn-demo"
                  href="/dashboard?demo=1"
                  aria-label="Explore the demo"
                >
                  Explore Demo <ArrowUpRight size={15} />
                </Link>
              </div>

              <div className="sw-lp-hero-trust">
                <span>
                  <Check size={14} /> Line-level source citations
                </span>
                <span>
                  <Check size={14} /> Human approval required
                </span>
                <span>
                  <Check size={14} /> Read-only GitHub access
                </span>
              </div>
            </div>

            <div
              className="sw-lp-hero-preview"
              aria-label="Illustrative Stackwise review preview"
            >
              <div className="sw-lp-preview-card">
                <div className="sw-lp-preview-top">
                  <StackwiseBrand small />
                  <span className="sw-badge sw-badge-good">Review ready</span>
                </div>
                <div className="sw-lp-preview-meta">
                  <span>CLIENT ALPHA / API-SERVICE</span>
                  <span>PR #128 · main</span>
                </div>
                <div className="sw-lp-preview-code">
                  <div className="sw-lp-code-bar">
                    <Code2 size={13} />
                    <span>auth/routes.py</span>
                    <span>Lines 7–9</span>
                  </div>
                  <pre>
                    <code>
                      {"07  @router.get(\"/account\")\n08  def get_account(user_id: str):\n09      return fetch_account(user_id)"}
                    </code>
                  </pre>
                </div>
                <div className="sw-lp-preview-finding">
                  <div className="sw-lp-finding-head">
                    <span className="sw-badge sw-badge-bad">HIGH</span>
                    <strong>Verify caller ownership</strong>
                  </div>
                  <p>
                    Route passes <code>user_id</code> directly to{" "}
                    <code>fetch_account</code> without checking session
                    ownership.
                  </p>
                </div>
                <div className="sw-lp-preview-foot">
                  <Link href="/dashboard?demo=1" className="sw-text-link">
                    Inspect in interactive demo <ArrowRight size={14} />
                  </Link>
                  <small>Illustrative sample · no client data</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE PRODUCT SHOWCASE */}
        <section id="product" className="sw-lp-section">
          <div className="sw-lp-section-head">
            <span className="sw-eyebrow">INSIDE THE WORKSPACE</span>
            <h2>Four dedicated modules built for engineering clarity</h2>
            <p>
              Switch between modules below to preview how Stackwise turns
              indexed repositories into actionable, cited insights.
            </p>
          </div>
          <ProductShowcase />
        </section>

        {/* CORE FEATURES */}
        <section id="features" className="sw-lp-section sw-lp-section-alt">
          <div className="sw-lp-section-head">
            <span className="sw-eyebrow">CAPABILITIES</span>
            <h2>Everything required for practical repository maintenance</h2>
            <p>
              Every capability below runs directly in the Stackwise dashboard—no
              fabricated metrics, no silent code modifications.
            </p>
          </div>

          <div className="sw-lp-features-grid">
            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <Sparkles size={20} />
              </div>
              <h3>AI-powered repository intelligence</h3>
              <p>
                Ask natural-language questions against indexed snapshots via the
                AI Assistant. Receive markdown answers with code blocks and
                verifiable file-and-line citations isolated per repository.
              </p>
            </article>

            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <GitBranch size={20} />
              </div>
              <h3>Interactive dependency visualization</h3>
              <p>
                Explore static Python imports and call relationships in
                CodeGraph. Filter by file or symbol, inspect callers and callees,
                and review exact line locations.
              </p>
            </article>

            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <GitPullRequest size={20} />
              </div>
              <h3>Evidence-backed code reviews</h3>
              <p>
                Combine static pattern checks and AI review context with
                source-validated patch previews, explicit human decisions, and
                full audit history.
              </p>
            </article>

            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <ShieldAlert size={20} />
              </div>
              <h3>Security and dependency monitoring</h3>
              <p>
                Triage findings in the Security Center with secret-redacted
                evidence, OSV advisory matching for pinned packages, and
                formula-safe CSV exports.
              </p>
            </article>

            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <Layers3 size={20} />
              </div>
              <h3>Multi-client workspace management</h3>
              <p>
                Partition repositories, reviews, and findings by client
                workspace with scoped access keys, role permissions (owner,
                reviewer, viewer), and encrypted tokens.
              </p>
            </article>

            <article className="sw-lp-feature-card">
              <div className="sw-lp-feature-icon">
                <BarChart3 size={20} />
              </div>
              <h3>Analytics and reporting</h3>
              <p>
                Monitor indexing coverage, severity distributions, PR outcomes,
                and recorded activity timelines in Analytics, plus generate
                structured Markdown client reports.
              </p>
            </article>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="sw-lp-section">
          <div className="sw-lp-section-head">
            <span className="sw-eyebrow">WORKFLOW</span>
            <h2>From repository connection to human-approved action</h2>
            <p>
              A transparent four-step workflow designed to keep engineers in
              control of every decision.
            </p>
          </div>

          <div className="sw-lp-steps-grid">
            {[
              {
                n: "01",
                icon: GitPullRequest,
                title: "Connect a repository",
                body: "Sign in with GitHub OAuth or configure workspace-scoped read-only tokens to connect client or internal repositories.",
              },
              {
                n: "02",
                icon: Cpu,
                title: "Index and analyze code",
                body: "Stackwise stores indexed snapshots in the database (up to 350 files / 3 MB), builds static Python CodeGraph relationships, and checks pinned OSV advisories.",
              },
              {
                n: "03",
                icon: FileCheck2,
                title: "Review evidence-backed findings",
                body: "Inspect findings, query the AI Assistant with line citations, and examine source-validated diff previews without leaving the desk.",
              },
              {
                n: "04",
                icon: ShieldCheck,
                title: "Approve improvements and monitor progress",
                body: "Record human review decisions (Resolve, Dismiss, Approve), export sanitized CSV or Markdown reports, and track progress in Analytics.",
              },
            ].map((step) => {
              const Icon = step.icon
              return (
                <article key={step.n} className="sw-lp-step-card">
                  <div className="sw-lp-step-top">
                    <span className="sw-lp-step-num">{step.n}</span>
                    <Icon size={20} />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </article>
              )
            })}
          </div>
        </section>

        {/* TARGET AUDIENCE */}
        <section id="audience" className="sw-lp-section sw-lp-section-alt">
          <div className="sw-lp-section-head">
            <span className="sw-eyebrow">WHO IT&apos;S FOR</span>
            <h2>Built for teams accountable for code quality</h2>
            <p>
              Whether you maintain twenty client repositories or ship a core
              product, Stackwise keeps context clear and boundaries strict.
            </p>
          </div>

          <div className="sw-lp-audience-grid">
            <article className="sw-lp-audience-card">
              <div className="sw-lp-audience-head">
                <Building2 size={22} />
                <h3>Software agencies</h3>
              </div>
              <p>
                Keep client retainers organized in isolated workspaces with
                scoped access keys and client-ready Markdown and CSV reports.
              </p>
            </article>

            <article className="sw-lp-audience-card">
              <div className="sw-lp-audience-head">
                <Users size={22} />
                <h3>Engineering teams</h3>
              </div>
              <p>
                Review pull requests alongside caller graphs, static checks,
                and cited Q&amp;A so reviewers never inspect diffs in a vacuum.
              </p>
            </article>

            <article className="sw-lp-audience-card">
              <div className="sw-lp-audience-head">
                <Rocket size={22} />
                <h3>Startups</h3>
              </div>
              <p>
                Catch risky patterns and outdated direct dependencies early
                while keeping engineers focused on shipping product features.
              </p>
            </article>

            <article className="sw-lp-audience-card">
              <div className="sw-lp-audience-head">
                <Landmark size={22} />
                <h3>Fintech development teams</h3>
              </div>
              <p>
                Prioritize authorization checks, TLS verification, secret
                redaction, and auditable human review sign-offs on every change.
              </p>
            </article>
          </div>
        </section>

        {/* SECURITY & TRUST */}
        <section id="security" className="sw-lp-section">
          <div className="sw-lp-security-box">
            <div className="sw-lp-security-copy">
              <span className="sw-eyebrow">SECURITY &amp; BOUNDARIES</span>
              <h2>Verifiable controls. Honest coverage limits.</h2>
              <p>
                Stackwise treats all repository content as untrusted data. We
                prioritize practical safeguards and transparent boundaries over
                empty compliance claims.
              </p>
              <div className="sw-lp-security-cta">
                <Link className="sw-btn sw-btn-green" href="/dashboard?demo=1">
                  Inspect Security Center in Demo <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            <div className="sw-lp-security-grid">
              <div className="sw-lp-security-item">
                <LockKeyhole size={18} />
                <div>
                  <strong>Stored snapshots and read-only analysis</strong>
                  <p>
                    Indexed source is stored in the workspace database. Stackwise
                    does not run repository scripts or tests.
                  </p>
                </div>
              </div>

              <div className="sw-lp-security-item">
                <ShieldCheck size={18} />
                <div>
                  <strong>Human-in-the-loop approval</strong>
                  <p>
                    Stackwise never merges pull requests, pushes commits, or
                    modifies repository source code automatically.
                  </p>
                </div>
              </div>

              <div className="sw-lp-security-item">
                <ShieldAlert size={18} />
                <div>
                  <strong>Secret redaction &amp; CSV sanitization</strong>
                  <p>
                    Tokens, keys, and credentials are redacted from AI context,
                    displayed snippets, and formula-safe CSV exports.
                  </p>
                </div>
              </div>

              <div className="sw-lp-security-item">
                <Layers3 size={18} />
                <div>
                  <strong>Workspace isolation &amp; CSRF protection</strong>
                  <p>
                    Every request enforces session authentication, CSRF tokens,
                    role checks (owner, reviewer, viewer), and workspace scoping.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <ReportPricing />

        {/* FAQ */}
        <section id="faq" className="sw-lp-section sw-lp-section-alt">
          <div className="sw-lp-section-head">
            <span className="sw-eyebrow">FAQ</span>
            <h2>Common questions</h2>
            <p>
              Straight answers on how Stackwise accesses, indexes, and analyzes
              your repositories.
            </p>
          </div>
          <FaqAccordion />
        </section>

        {/* FINAL CTA */}
        <section className="sw-lp-final-cta">
          <div className="sw-lp-final-cta-inner">
            <span className="sw-eyebrow">GET STARTED</span>
            <h2>Bring evidence-led clarity to every repository</h2>
            <p>
              Sign in with GitHub to connect your workspace, or explore the
              interactive demo right away with zero setup.
            </p>
            <div className="sw-lp-final-actions">
              <a
                className="sw-btn sw-btn-github"
                href="/api/auth/github"
              >
                <GitHubIcon size={17} />
                <span>Continue with GitHub</span>
              </a>
              <Link className="sw-btn sw-btn-green" href="/dashboard">
                Open workspace <ArrowRight size={16} />
              </Link>
              <Link
                className="sw-btn sw-btn-outline sw-lp-btn-demo"
                href="/dashboard?demo=1"
              >
                Explore Demo <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="sw-lp-footer">
        <div className="sw-lp-footer-inner">
          <div className="sw-lp-footer-brand">
            <Link href="/" aria-label="Stackwise home">
              <StackwiseBrand />
            </Link>
            <p>
              Evidence-led repository intelligence for agencies and engineering
              teams.
            </p>
          </div>

          <div className="sw-lp-footer-links">
            <a href="#product">Product</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#security">Security</a>
            <a href="#pricing">Report pricing</a>
            <Link href="/dashboard">Workspace</Link>
            <Link href="/dashboard?demo=1">Interactive Demo</Link>
            <a
              href="https://github.com/qaiser931/fintech-codegraph-rag"
              target="_blank"
              rel="noreferrer"
            >
              View source <ArrowUpRight size={13} />
            </a>
          </div>

          <a href="#main" className="sw-lp-back-top" aria-label="Back to top">
            <ArrowDown className="sw-up" size={17} />
          </a>
        </div>
      </footer>
    </div>
  )
}
