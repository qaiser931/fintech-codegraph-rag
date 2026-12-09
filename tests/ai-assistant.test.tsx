import { afterEach, expect, test, vi } from "vitest"
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import StackwiseApp from "@/components/stackwise-app"
import fixture from "./stackwise-demo.json"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.localStorage.clear()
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

test("Sidebar navigates to AI Assistant in demo mode with labeled simulated responses", async () => {
  const fetchMock = mockDemo()
  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("AI Assistant")
  await screen.findByRole("heading", { name: "AI Assistant" })

  expect(screen.getByText(/Demo mode active:/)).toBeTruthy()
  expect(screen.getByLabelText("Assistant repository")).toBeTruthy()

  // Suggested prompt populates input
  await userEvent.click(
    screen.getByRole("button", { name: /Auth & ownership checks/ })
  )
  const composer = screen.getByLabelText("Ask AI Assistant") as HTMLTextAreaElement
  expect(composer.value).toContain("account ownership")

  await userEvent.click(screen.getByRole("button", { name: "Send" }))

  expect(await screen.findByText(/Stackwise AI \(Demo\)/)).toBeTruthy()
  expect(screen.getByText("Simulated demo")).toBeTruthy()
  expect(screen.getByText(/Source citations/)).toBeTruthy()

  // Demo mode must not issue POST requests
  expect(
    fetchMock.mock.calls.every(
      ([, options]) => !options || (options as RequestInit).method !== "POST"
    )
  ).toBeTruthy()
})

test("Live AI Assistant renders loading state, citations, code blocks, copy controls, and isolates history by repository", async () => {
  window.history.replaceState(null, "", "/dashboard")
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  })

  let resolveAsk: (value: Response) => void = () => {}
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith("session")) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            user: {
              name: "Agency",
              role: "owner",
              csrf: "csrf-token",
              workspace_id: null,
            },
            setup: {},
          })
        )
      )
    }
    if (url.endsWith("portfolio")) {
      return Promise.resolve(
        new Response(JSON.stringify({ ...fixture, demo: false }))
      )
    }
    if (url.includes("/ask")) {
      return new Promise<Response>((resolve) => {
        resolveAsk = resolve
      })
    }
    return Promise.resolve(new Response(JSON.stringify({})))
  })
  vi.stubGlobal("fetch", fetchMock)

  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("AI Assistant")
  await screen.findByRole("heading", { name: "AI Assistant" })

  const repoSelect = screen.getByLabelText("Assistant repository") as HTMLSelectElement
  const firstRepoId = repoSelect.value
  const secondRepo = fixture.repositories.find((r) => r.id !== firstRepoId)!
  expect(secondRepo).toBeTruthy()

  await userEvent.type(
    screen.getByLabelText("Ask AI Assistant"),
    "How is get_account implemented?"
  )
  await userEvent.click(screen.getByRole("button", { name: "Send" }))

  // Loading state visible while request is pending
  expect(screen.getByRole("status", { name: "Generating AI response" })).toBeTruthy()

  resolveAsk(
    new Response(
      JSON.stringify({
        answer:
          "The route delegates to `fetch_account`:\n\n```python\ndef get_account(user_id):\n    return fetch_account(user_id)\n```",
        status: "cited",
        citations: fixture.findings.slice(0, 1).map((f) => f.evidence),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  )

  expect(await screen.findByText("Cited")).toBeTruthy()
  expect(screen.getByText(/auth\/routes\.py:7–9/)).toBeTruthy()

  // Copy code block works
  await userEvent.click(screen.getByRole("button", { name: "Copy code" }))
  expect(writeText).toHaveBeenCalledWith(
    "def get_account(user_id):\n    return fetch_account(user_id)"
  )

  const thread = () => screen.getByRole("log", { name: "Conversation messages" })

  // Switch repository: conversation history is isolated
  await userEvent.selectOptions(repoSelect, secondRepo.id)
  expect(
    within(thread()).queryByText("How is get_account implemented?")
  ).toBeNull()
  expect(
    screen.getByText(/No conversations yet for this repository/)
  ).toBeTruthy()

  // Switch back: original repository conversation is preserved
  await userEvent.selectOptions(repoSelect, firstRepoId)
  expect(
    within(thread()).getByText("How is get_account implemented?")
  ).toBeTruthy()

  // New conversation and Clear conversation controls
  await userEvent.click(
    screen.getByRole("button", { name: "New conversation" })
  )
  expect(
    within(thread()).queryByText("How is get_account implemented?")
  ).toBeNull()

  // Select the first conversation from history and clear it
  const historyPanel = screen.getByRole("complementary", {
    name: /Conversation history/,
  })
  await userEvent.click(
    within(historyPanel).getByRole("button", {
      name: /^How is get_account implemented\?/,
    })
  )
  expect(
    within(thread()).getByText("How is get_account implemented?")
  ).toBeTruthy()
  await userEvent.click(
    screen.getByRole("button", { name: "Clear conversation" })
  )
  expect(
    within(thread()).queryByText("How is get_account implemented?")
  ).toBeNull()
})

test("Live AI Assistant surfaces backend error states cleanly", async () => {
  window.history.replaceState(null, "", "/dashboard")
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.endsWith("session")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              user: {
                name: "Agency",
                role: "owner",
                csrf: "csrf-token",
                workspace_id: null,
              },
              setup: {},
            })
          )
        )
      }
      if (url.endsWith("portfolio")) {
        return Promise.resolve(
          new Response(JSON.stringify({ ...fixture, demo: false }))
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            error: "Index this repository before asking about its code.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      )
    })
  )

  render(<StackwiseApp />)
  await screen.findByRole("heading", { name: "Agency overview" })
  await navigate("AI Assistant")

  await userEvent.type(
    screen.getByLabelText("Ask AI Assistant"),
    "Where is auth handled?"
  )
  await userEvent.click(screen.getByRole("button", { name: "Send" }))

  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Index this repository before asking about its code."
    )
  )
  expect(screen.getByText("Error")).toBeTruthy()
})
