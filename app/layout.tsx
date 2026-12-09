import type { Metadata, Viewport } from "next"
import "./globals.css"
import "./stackwise.css"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
}

export const metadata: Metadata = {
  title: "Stackwise — AI-Powered Repository Intelligence & Evidence-Led Code Review",
  description:
    "Analyze repositories, explore CodeGraph dependencies, query code with cited AI, and triage security findings across isolated workspaces.",
  openGraph: {
    title: "Stackwise — Repository Intelligence Backed by Source Evidence",
    description:
      "CodeGraph dependency exploration, cited AI Assistant, portfolio Analytics, and Security Center for software agencies and engineering teams.",
    type: "website",
  },
}
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="antialiased">
      <body>{children}</body>
    </html>
  )
}
