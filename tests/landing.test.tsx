import { afterEach, expect, test, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import HomePage from "@/app/page"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test("Landing page renders without backend calls and links to live, demo, and GitHub auth", () => {
  const fetchMock = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  render(<HomePage />)

  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
    "Understand every repository."
  )
  expect(
    screen
      .getByRole("link", { name: "Open your workspace" })
      .getAttribute("href")
  ).toBe("/dashboard")
  expect(
    screen.getByRole("link", { name: "Explore the demo" }).getAttribute("href")
  ).toBe("/dashboard?demo=1")

  const githubLinks = screen.getAllByRole("link", { name: /GitHub/i })
  expect(githubLinks.length).toBeGreaterThanOrEqual(2)
  expect(githubLinks[0].getAttribute("href")).toBe("/api/auth/github")

  expect(screen.getByText("Illustrative sample · no client data")).toBeTruthy()
  expect(fetchMock).not.toHaveBeenCalled()
})

test("Navigation, mobile menu toggle, interactive showcase tabs, and FAQ accordion work", async () => {
  render(<HomePage />)

  const mainNav = screen.getByRole("navigation", { name: "Main navigation" })
  expect(within(mainNav).getByRole("link", { name: "Product" })).toBeTruthy()
  expect(within(mainNav).getByRole("link", { name: "Features" })).toBeTruthy()
  expect(
    within(mainNav).getByRole("link", { name: "How It Works" })
  ).toBeTruthy()
  expect(within(mainNav).getByRole("link", { name: "Security" })).toBeTruthy()

  // Mobile menu toggle
  const menuBtn = screen.getByRole("button", { name: "Open menu" })
  await userEvent.click(menuBtn)
  expect(
    screen.getByRole("navigation", { name: "Mobile navigation" })
  ).toBeTruthy()
  await userEvent.click(screen.getByRole("button", { name: "Close menu" }))

  // Interactive product showcase tabs
  await userEvent.click(screen.getByRole("tab", { name: /AI Assistant/ }))
  expect(
    screen.getByText("Ask technical questions backed by source citations")
  ).toBeTruthy()

  await userEvent.click(screen.getByRole("tab", { name: /Security Center/ }))
  expect(
    screen.getByText("Triage code findings & OSV dependency advisories")
  ).toBeTruthy()

  // FAQ accordion interaction
  const secondFaq = screen.getByRole("button", {
    name: /Can I explore Stackwise without connecting a GitHub account\?/,
  })
  expect(secondFaq.getAttribute("aria-expanded")).toBe("false")
  await userEvent.click(secondFaq)
  expect(secondFaq.getAttribute("aria-expanded")).toBe("true")
})

test("Target audience, workflow, security boundaries, and footer links are truthful and complete", () => {
  render(<HomePage />)

  expect(screen.getByText("Software agencies")).toBeTruthy()
  expect(screen.getByText("Engineering teams")).toBeTruthy()
  expect(screen.getByText("Startups")).toBeTruthy()
  expect(screen.getByText("Fintech development teams")).toBeTruthy()

  expect(screen.getByText("Connect a repository")).toBeTruthy()
  expect(screen.getByText("Index and analyze code")).toBeTruthy()
  expect(screen.getByText("Review evidence-backed findings")).toBeTruthy()
  expect(
    screen.getByText("Approve improvements and monitor progress")
  ).toBeTruthy()

  expect(screen.getByText(/Human-in-the-loop approval/)).toBeTruthy()
  expect(
    screen.getByRole("link", { name: /View source/ }).getAttribute("href")
  ).toBe("https://github.com/qaiser931/fintech-codegraph-rag")
})

test("Each report inquiry opens a matching draft without submitting an order", () => {
  render(<HomePage />)
  expect(
    screen.getByRole("link", { name: "Pricing" }).getAttribute("href")
  ).toBe("#pricing")
  for (const [name, amount] of [
    ["Repository guide", "$29 USD"],
    ["Architecture review", "$69 USD"],
    ["Developer handover", "$149 USD"],
  ]) {
    const link = (channel: string) =>
      new URL(
        screen
          .getByRole("link", { name: channel + " about " + name })
          .getAttribute("href")!
      )
    const chat = link("WhatsApp")
    const mail = link("Email")
    expect(chat.origin + chat.pathname).toBe("https://wa.me/923338591931")
    expect(mail.protocol + mail.pathname).toBe(
      "mailto:qaiserrehman98@gmail.com"
    )
    expect(mail.searchParams.get("subject")).toContain(name)
    const body = mail.searchParams.get("body")
    expect(body).toContain(name)
    expect(screen.getByText(amount)).toBeTruthy()
    expect(body).toContain(amount)
    expect(chat.searchParams.get("text")).toBe(body)
  }
})
