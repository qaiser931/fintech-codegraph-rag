"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  AlertCircle,
  Bot,
  Check,
  ChevronDown,
  Copy,
  FileCode2,
  GitBranch,
  History,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react"
import { api } from "@/lib/stackwise/api"
import type { Evidence, Finding, Repository } from "@/lib/stackwise/types"

export type AssistantMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: number
  status?: string
  citations?: Evidence[]
  demo?: boolean
  error?: boolean
}

export type AssistantConversation = {
  id: string
  repoId: string
  title: string
  createdAt: number
  updatedAt: number
  messages: AssistantMessage[]
}

type StoredAssistantState = {
  conversationsByRepo: Record<string, AssistantConversation[]>
  activeConversationByRepo: Record<string, string>
}

type AskResponse = {
  answer: string
  status: string
  citations: Evidence[]
}

type SuggestedPrompt = {
  category: "Analysis" | "Security" | "Architecture" | "Debugging"
  label: string
  prompt: string
}

const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    category: "Analysis",
    label: "Core modules & entry points",
    prompt: "Summarize the core modules and entry points in this repository.",
  },
  {
    category: "Security",
    label: "Auth & ownership checks",
    prompt: "How is account ownership and authorization checked across routes?",
  },
  {
    category: "Architecture",
    label: "Request-to-store data flow",
    prompt: "Trace how requests flow from route handlers to services and storage.",
  },
  {
    category: "Debugging",
    label: "External I/O & error handling",
    prompt: "Where are external network requests and error-prone I/O calls handled?",
  },
]

const STATUS_LABELS: Record<string, string> = {
  cited: "Cited",
  insufficient_evidence: "Insufficient evidence",
  unavailable: "AI unavailable",
  authored_demo: "Simulated demo",
  error: "Error",
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function formatTimestamp(ms: number): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(ms)
}

function formatShortDate(ms: number): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(ms)
}

function createEmptyConversation(repoId: string): AssistantConversation {
  const now = Date.now()
  return {
    id: makeId("conv"),
    repoId,
    title: "New conversation",
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

function storageKey(demo: boolean): string {
  return `stackwise:ai-assistant:v1:${demo ? "demo" : "live"}`
}

function loadStoredState(demo: boolean): StoredAssistantState {
  if (typeof window === "undefined") {
    return { conversationsByRepo: {}, activeConversationByRepo: {} }
  }
  try {
    const raw = window.localStorage.getItem(storageKey(demo))
    if (!raw) return { conversationsByRepo: {}, activeConversationByRepo: {} }
    const parsed = JSON.parse(raw) as Partial<StoredAssistantState>
    return {
      conversationsByRepo:
        parsed && typeof parsed.conversationsByRepo === "object" && parsed.conversationsByRepo
          ? parsed.conversationsByRepo
          : {},
      activeConversationByRepo:
        parsed &&
        typeof parsed.activeConversationByRepo === "object" &&
        parsed.activeConversationByRepo
          ? parsed.activeConversationByRepo
          : {},
    }
  } catch {
    return { conversationsByRepo: {}, activeConversationByRepo: {} }
  }
}

function saveStoredState(demo: boolean, state: StoredAssistantState) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(storageKey(demo), JSON.stringify(state))
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  return false
}

function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className = "sw-assistant-copy-btn",
}: {
  text: string
  label?: string
  copiedLabel?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    const ok = await copyText(text)
    if (ok) {
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void handleCopy()}
      aria-label={copied ? copiedLabel : label}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  )
}

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="sw-assistant-markdown">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return <>{children}</>
          },
          code({ className, children, ...props }) {
            const match = /language-([\w-]+)/.exec(className || "")
            const raw = String(children).replace(/\n$/, "")
            const isBlock = Boolean(match) || raw.includes("\n")
            if (!isBlock) {
              return (
                <code className="sw-assistant-inline-code" {...props}>
                  {children}
                </code>
              )
            }
            const lang = match?.[1] || "code"
            return (
              <div className="sw-assistant-codeblock">
                <div className="sw-assistant-codeblock-header">
                  <span>{lang}</span>
                  <CopyButton text={raw} label="Copy code" copiedLabel="Copied" />
                </div>
                <pre>
                  <code className={className} {...props}>
                    {raw}
                  </code>
                </pre>
              </div>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

function CitationList({ citations }: { citations: Evidence[] }) {
  if (!citations.length) return null
  return (
    <div className="sw-assistant-citations" aria-label="Source code citations">
      <div className="sw-assistant-citations-title">
        <FileCode2 size={14} />
        <span>Source citations ({citations.length})</span>
      </div>
      <div className="sw-assistant-citations-list">
        {citations.map((ev, index) => (
          <details
            key={`${ev.path}:${ev.start}:${ev.end}:${index}`}
            className="sw-evidence-block sw-assistant-citation-card"
          >
            <summary>
              <FileCode2 size={14} />
              <span className="sw-assistant-citation-loc">
                {ev.path}:{ev.start}–{ev.end}
              </span>
              {ev.symbol && (
                <span className="sw-assistant-citation-symbol">{ev.symbol}</span>
              )}
              <ChevronDown size={12} />
            </summary>
            <div className="sw-assistant-citation-meta">
              <small>
                Symbol {ev.symbol || "unknown"} · SHA {ev.sha || "n/a"}
              </small>
              <CopyButton
                text={`${ev.path}:${ev.start}-${ev.end}\n${ev.text}`}
                label="Copy snippet"
                copiedLabel="Copied"
              />
            </div>
            <pre>{ev.text}</pre>
          </details>
        ))}
      </div>
    </div>
  )
}

function buildDemoAnswer(
  repo: Repository,
  question: string,
  findings: Finding[]
): AskResponse {
  const repoFindings = findings.filter((f) => f.workspace_id === repo.workspace_id)
  const citations = (repoFindings.length ? repoFindings : findings)
    .slice(0, 2)
    .map((f) => f.evidence)
    .filter(Boolean)

  const leadCitation = citations[0]
  const refNote = leadCitation
    ? `\`${leadCitation.path}\` (lines ${leadCitation.start}–${leadCitation.end}, symbol \`${leadCitation.symbol}\`)`
    : "the indexed sample snapshot"

  const snippet = leadCitation?.text
    ? `\n\n\`\`\`python\n${leadCitation.text.trim()}\n\`\`\``
    : ""

  return {
    answer:
      `**Simulated Demo Response** for **${repo.full_name}** (no live AI request was sent).\n\n` +
      `Regarding *"${question}"*: in this illustrative workspace, inspect ${refNote}. ` +
      `Live mode queries \`POST /api/repositories/${repo.id}/ask\` against the indexed commit snapshot and returns verified CodeRAG citations.${snippet}`,
    status: "authored_demo",
    citations,
  }
}

export function AiAssistant({
  repos,
  selectedRepoId,
  onSelectRepo,
  demo = false,
  canWrite = true,
  csrf,
  demoFindings = [],
}: {
  repos: Repository[]
  selectedRepoId: string
  onSelectRepo: (repoId: string) => void
  demo?: boolean
  canWrite?: boolean
  csrf?: string
  demoFindings?: Finding[]
}) {
  const activeRepo = useMemo(
    () => repos.find((r) => r.id === selectedRepoId) ?? repos[0] ?? null,
    [repos, selectedRepoId]
  )
  const repoId = activeRepo?.id ?? ""

  const [store, setStore] = useState<StoredAssistantState>(() =>
    loadStoredState(demo)
  )
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [historyOpen, setHistoryOpen] = useState(true)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const requestVersionRef = useRef(0)

  // Persist conversation state per mode.
  useEffect(() => {
    saveStoredState(demo, store)
  }, [demo, store])

  // Abort any in-flight request on unmount or repository switch.
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const repoConversations = useMemo(() => {
    if (!repoId) return []
    const existing = store.conversationsByRepo[repoId]
    return existing && existing.length > 0 ? existing : []
  }, [repoId, store.conversationsByRepo])

  const activeConversation = useMemo(() => {
    if (!repoId) return null
    const activeId = store.activeConversationByRepo[repoId]
    return (
      repoConversations.find((c) => c.id === activeId) ??
      repoConversations[0] ??
      null
    )
  }, [repoId, repoConversations, store.activeConversationByRepo])

  const messages = activeConversation?.messages ?? []

  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === "function") {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" })
    }
  }, [messages.length, loading])

  const cancelInFlight = useCallback(() => {
    requestVersionRef.current++
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    setLoading(false)
  }, [])

  const handleSelectRepo = (nextRepoId: string) => {
    cancelInFlight()
    setError("")
    onSelectRepo(nextRepoId)
  }

  const handleNewConversation = () => {
    if (!repoId) return
    cancelInFlight()
    setError("")
    const fresh = createEmptyConversation(repoId)
    setStore((prev) => {
      const existing = prev.conversationsByRepo[repoId] ?? []
      return {
        conversationsByRepo: {
          ...prev.conversationsByRepo,
          [repoId]: [fresh, ...existing],
        },
        activeConversationByRepo: {
          ...prev.activeConversationByRepo,
          [repoId]: fresh.id,
        },
      }
    })
    inputRef.current?.focus()
  }

  const handleSelectConversation = (conversationId: string) => {
    if (!repoId) return
    cancelInFlight()
    setError("")
    setStore((prev) => ({
      ...prev,
      activeConversationByRepo: {
        ...prev.activeConversationByRepo,
        [repoId]: conversationId,
      },
    }))
  }

  const handleClearConversation = () => {
    if (!repoId || !activeConversation) return
    cancelInFlight()
    setError("")
    setStore((prev) => {
      const existing = prev.conversationsByRepo[repoId] ?? []
      const updated = existing.map((c) =>
        c.id === activeConversation.id
          ? { ...c, title: "New conversation", messages: [], updatedAt: Date.now() }
          : c
      )
      return {
        ...prev,
        conversationsByRepo: {
          ...prev.conversationsByRepo,
          [repoId]: updated,
        },
      }
    })
  }

  const handleDeleteConversation = (conversationId: string) => {
    if (!repoId) return
    if (activeConversation?.id === conversationId) {
      cancelInFlight()
      setError("")
    }
    setStore((prev) => {
      const remaining = (prev.conversationsByRepo[repoId] ?? []).filter(
        (c) => c.id !== conversationId
      )
      const nextActive =
        prev.activeConversationByRepo[repoId] === conversationId
          ? remaining[0]?.id ?? ""
          : prev.activeConversationByRepo[repoId] ?? ""
      return {
        conversationsByRepo: {
          ...prev.conversationsByRepo,
          [repoId]: remaining,
        },
        activeConversationByRepo: {
          ...prev.activeConversationByRepo,
          [repoId]: nextActive,
        },
      }
    })
  }

  const appendMessages = useCallback(
    (targetRepoId: string, convId: string, newMsgs: AssistantMessage[], titleHint?: string) => {
      setStore((prev) => {
        const list = prev.conversationsByRepo[targetRepoId] ?? []
        const exists = list.some((c) => c.id === convId)
        const now = Date.now()
        const updatedList = exists
          ? list.map((c) => {
              if (c.id !== convId) return c
              const nextTitle =
                c.messages.length === 0 && titleHint
                  ? titleHint.slice(0, 56) + (titleHint.length > 56 ? "…" : "")
                  : c.title
              return {
                ...c,
                title: nextTitle,
                updatedAt: now,
                messages: [...c.messages, ...newMsgs],
              }
            })
          : [
              {
                id: convId,
                repoId: targetRepoId,
                title: titleHint
                  ? titleHint.slice(0, 56) + (titleHint.length > 56 ? "…" : "")
                  : "Conversation",
                createdAt: now,
                updatedAt: now,
                messages: newMsgs,
              },
              ...list,
            ]
        return {
          conversationsByRepo: {
            ...prev.conversationsByRepo,
            [targetRepoId]: updatedList,
          },
          activeConversationByRepo: {
            ...prev.activeConversationByRepo,
            [targetRepoId]: convId,
          },
        }
      })
    },
    []
  )

  const submitQuestion = async (rawQuestion?: string) => {
    const questionText = (rawQuestion ?? input).trim()
    if (!activeRepo || loading || questionText.length < 3) return
    if (!demo && !canWrite) return

    setError("")
    const targetRepo = activeRepo
    const convId = activeConversation?.id ?? makeId("conv")
    const userMessage: AssistantMessage = {
      id: makeId("msg"),
      role: "user",
      content: questionText,
      timestamp: Date.now(),
    }

    appendMessages(targetRepo.id, convId, [userMessage], questionText)
    setInput("")

    if (demo) {
      const simulated = buildDemoAnswer(targetRepo, questionText, demoFindings)
      const assistantMessage: AssistantMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: simulated.answer,
        timestamp: Date.now(),
        status: simulated.status,
        citations: simulated.citations,
        demo: true,
      }
      appendMessages(targetRepo.id, convId, [assistantMessage])
      return
    }

    const version = ++requestVersionRef.current
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)

    try {
      const response = await api<AskResponse>(
        `repositories/${encodeURIComponent(targetRepo.id)}/ask`,
        {
          method: "POST",
          body: { question: questionText },
          csrf,
          signal: controller.signal,
        }
      )
      if (version !== requestVersionRef.current || controller.signal.aborted) {
        return
      }
      const assistantMessage: AssistantMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: response.answer,
        timestamp: Date.now(),
        status: response.status,
        citations: Array.isArray(response.citations) ? response.citations : [],
      }
      appendMessages(targetRepo.id, convId, [assistantMessage])
    } catch (err: unknown) {
      if (version !== requestVersionRef.current || controller.signal.aborted) {
        return
      }
      const message =
        err instanceof Error ? err.message : "Unable to reach the AI assistant."
      setError(message)
      const errorMessage: AssistantMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: `Request could not be completed: ${message}`,
        timestamp: Date.now(),
        status: "error",
        citations: [],
        error: true,
      }
      appendMessages(targetRepo.id, convId, [errorMessage])
    } finally {
      if (version === requestVersionRef.current) {
        setLoading(false)
        abortRef.current = null
      }
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void submitQuestion()
    }
  }

  const handlePromptClick = (promptText: string) => {
    setInput(promptText)
    inputRef.current?.focus()
  }

  if (!activeRepo) {
    return (
      <div className="sw-empty">
        <strong>No repositories available</strong>
        <p>
          Select a workspace containing an indexed repository, or connect a
          repository in Workspaces to start asking questions.
        </p>
      </div>
    )
  }

  const repoNotIndexed = !demo && !activeRepo.indexed

  return (
    <section
      className="sw-assistant-shell"
      aria-label="AI Assistant workspace"
    >
      <div className="sw-assistant-topbar">
        <div className="sw-assistant-repo-picker">
          <label htmlFor="sw-assistant-repository">Repository</label>
          <div className="sw-assistant-repo-select-row">
            <select
              id="sw-assistant-repository"
              aria-label="Assistant repository"
              value={activeRepo.id}
              onChange={(e) => handleSelectRepo(e.target.value)}
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.full_name}
                </option>
              ))}
            </select>
            <span className="sw-assistant-repo-meta">
              <GitBranch size={13} />
              {activeRepo.branch || "main"}
              {activeRepo.sha ? ` · ${activeRepo.sha.slice(0, 7)}` : ""}
            </span>
          </div>
        </div>

        <div className="sw-assistant-toolbar-actions">
          <button
            type="button"
            className="sw-btn sw-btn-outline sw-btn-small"
            onClick={() => setHistoryOpen((v) => !v)}
            aria-expanded={historyOpen}
            aria-controls="sw-assistant-history-panel"
          >
            <History size={14} />
            <span>History ({repoConversations.length})</span>
          </button>
          <button
            type="button"
            className="sw-btn sw-btn-outline sw-btn-small"
            onClick={handleClearConversation}
            disabled={!messages.length || loading}
          >
            <Trash2 size={14} />
            <span>Clear conversation</span>
          </button>
          <button
            type="button"
            className="sw-btn sw-btn-green sw-btn-small"
            onClick={handleNewConversation}
          >
            <MessageSquarePlus size={14} />
            <span>New conversation</span>
          </button>
        </div>
      </div>

      {demo && (
        <div className="sw-assistant-banner sw-assistant-banner-demo" role="note">
          <Sparkles size={15} />
          <span>
            <strong>Demo mode active:</strong> Responses are simulated using
            illustrative citations from the sample workspace — no live AI
            request is made.
          </span>
        </div>
      )}

      {repoNotIndexed && (
        <div className="sw-assistant-banner sw-assistant-banner-warn" role="note">
          <AlertCircle size={15} />
          <span>
            This repository has not been indexed yet. Index it in Workspaces
            before asking questions.
          </span>
        </div>
      )}

      <div
        className={`sw-assistant-layout ${historyOpen ? "has-history" : ""}`}
      >
        {historyOpen && (
          <aside
            id="sw-assistant-history-panel"
            className="sw-assistant-history"
            aria-label={`Conversation history for ${activeRepo.full_name}`}
          >
            <div className="sw-assistant-history-header">
              <h2>History</h2>
              <span>{activeRepo.full_name}</span>
            </div>
            {repoConversations.length === 0 ? (
              <p className="sw-assistant-history-empty">
                No conversations yet for this repository. Ask a question to
                start one.
              </p>
            ) : (
              <ul className="sw-assistant-history-list">
                {repoConversations.map((conv) => {
                  const isActive = conv.id === activeConversation?.id
                  return (
                    <li
                      key={conv.id}
                      className={`sw-assistant-history-item ${
                        isActive ? "is-active" : ""
                      }`}
                    >
                      <button
                        type="button"
                        className="sw-assistant-history-select"
                        onClick={() => handleSelectConversation(conv.id)}
                        aria-current={isActive ? "true" : undefined}
                      >
                        <strong>{conv.title}</strong>
                        <span>
                          {conv.messages.length} msg
                          {conv.messages.length === 1 ? "" : "s"} ·{" "}
                          {formatShortDate(conv.updatedAt)}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="sw-assistant-history-delete"
                        onClick={() => handleDeleteConversation(conv.id)}
                        aria-label={`Delete conversation ${conv.title}`}
                        title="Delete conversation"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </aside>
        )}

        <div className="sw-assistant-main">
          <div
            className="sw-assistant-thread"
            role="log"
            aria-label="Conversation messages"
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <div className="sw-assistant-welcome">
                <div className="sw-assistant-welcome-icon">
                  <Sparkles size={20} />
                </div>
                <h3>Ask about {activeRepo.full_name}</h3>
                <p>
                  {demo
                    ? "Select a prompt below or type a question to preview simulated CodeRAG responses and source citations."
                    : "Questions are answered using retrieved source evidence from the selected repository’s indexed snapshot."}
                </p>
                <div
                  className="sw-assistant-prompts"
                  aria-label="Suggested prompts"
                >
                  {SUGGESTED_PROMPTS.map((item) => (
                    <button
                      key={item.category}
                      type="button"
                      className="sw-assistant-prompt-card"
                      onClick={() => handlePromptClick(item.prompt)}
                    >
                      <span className="sw-assistant-prompt-cat">
                        {item.category}
                      </span>
                      <strong>{item.label}</strong>
                      <small>{item.prompt}</small>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <article
                    key={msg.id}
                    className={`sw-assistant-msg sw-assistant-msg-${msg.role} ${
                      msg.error ? "is-error" : ""
                    }`}
                  >
                    <header className="sw-assistant-msg-header">
                      <div className="sw-assistant-msg-author">
                        <span className="sw-assistant-msg-avatar">
                          {msg.role === "user" ? (
                            <UserIcon size={14} />
                          ) : (
                            <Bot size={14} />
                          )}
                        </span>
                        <strong>
                          {msg.role === "user"
                            ? "You"
                            : msg.demo
                              ? "Stackwise AI (Demo)"
                              : "Stackwise AI"}
                        </strong>
                        {msg.status && (
                          <span
                            className={`sw-badge sw-badge-${
                              msg.status === "cited"
                                ? "good"
                                : msg.status === "error" ||
                                    msg.status === "unavailable"
                                  ? "bad"
                                  : msg.status === "authored_demo"
                                    ? "accent"
                                    : "warn"
                            }`}
                          >
                            {STATUS_LABELS[msg.status] || msg.status}
                          </span>
                        )}
                      </div>
                      <div className="sw-assistant-msg-meta">
                        <time dateTime={new Date(msg.timestamp).toISOString()}>
                          {formatTimestamp(msg.timestamp)}
                        </time>
                        {msg.role === "assistant" && !msg.error && (
                          <CopyButton
                            text={msg.content}
                            label="Copy"
                            copiedLabel="Copied"
                          />
                        )}
                      </div>
                    </header>

                    <div className="sw-assistant-msg-body">
                      {msg.role === "user" ? (
                        <p className="sw-assistant-user-text">{msg.content}</p>
                      ) : (
                        <MarkdownMessage content={msg.content} />
                      )}
                    </div>

                    {msg.role === "assistant" &&
                      msg.citations &&
                      msg.citations.length > 0 && (
                        <CitationList citations={msg.citations} />
                      )}
                  </article>
                ))}
                {loading && (
                  <div
                    className="sw-assistant-loading"
                    role="status"
                    aria-label="Generating AI response"
                  >
                    <LoaderCircle size={16} className="sw-spin" />
                    <span>
                      Retrieving code evidence and generating response…
                    </span>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div className="sw-assistant-error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <form
            className="sw-assistant-composer"
            onSubmit={(e) => {
              e.preventDefault()
              void submitQuestion()
            }}
          >
            {messages.length > 0 && (
              <div
                className="sw-assistant-quick-prompts"
                aria-label="Quick suggested prompts"
              >
                {SUGGESTED_PROMPTS.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    className="sw-assistant-chip"
                    onClick={() => handlePromptClick(item.prompt)}
                  >
                    {item.category}: {item.label}
                  </button>
                ))}
              </div>
            )}
            <div className="sw-assistant-input-row">
              <textarea
                ref={inputRef}
                aria-label="Ask AI Assistant"
                rows={2}
                minLength={3}
                maxLength={1500}
                required
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  demo
                    ? `Ask a simulated question about ${activeRepo.full_name}… (Enter to send)`
                    : `Ask about ${activeRepo.full_name}… (Enter to send, Shift+Enter for new line)`
                }
                disabled={loading || (!demo && !canWrite)}
              />
              <button
                type="submit"
                className="sw-btn sw-btn-green sw-assistant-send-btn"
                disabled={
                  loading ||
                  input.trim().length < 3 ||
                  (!demo && !canWrite)
                }
              >
                {loading ? (
                  <>
                    <LoaderCircle size={15} className="sw-spin" />
                    <span>Asking…</span>
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    <span>Send</span>
                  </>
                )}
              </button>
            </div>
            {!demo && !canWrite && (
              <p className="sw-assistant-readonly-note">
                Read-only viewer role: asking AI questions requires reviewer or
                owner permissions.
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  )
}
