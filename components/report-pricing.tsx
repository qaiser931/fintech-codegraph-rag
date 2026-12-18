import { Mail, MessageCircle, Check } from "lucide-react"

const offers = [
  {
    name: "Repository guide",
    price: "5,000",
    items: [
      "Project overview and folder map",
      "Key files and entry points",
      "Reading order for new developers",
    ],
  },
  {
    name: "Architecture review",
    price: "10,000",
    items: [
      "Everything in the repository guide",
      "Python dependency diagram",
      "One feature traced across files",
    ],
  },
  {
    name: "Developer handover",
    price: "20,000",
    items: [
      "Everything in the architecture review",
      "Two more feature walkthroughs",
      "Maintenance checklist and one revision",
    ],
  },
]

export function ReportPricing() {
  return (
    <section
      className="sw-lp-section"
      id="pricing"
      aria-labelledby="report-title"
    >
      <div className="sw-lp-section-head">
        <span className="sw-eyebrow">One-time services · Python</span>
        <h2 id="report-title">Give your next developer a map of the code</h2>
        <p>
          Get a human-reviewed Markdown report with file references for one
          Python repository. Up to 350 supported files and 3 MB of source.
        </p>
      </div>
      <div className="sw-offers">
        {offers.map(({ name, price, items }) => {
          const subject = "Stackwise request: " + name
          const body = encodeURIComponent(
            "Hi Qaiser, I’m interested in the " +
              name +
              " for PKR " +
              price +
              ". Could you confirm the scope and delivery date? My project size and goal are: "
          )
          return (
            <article key={name}>
              <h3>{name}</h3>
              <strong>PKR {price}</strong>
              <ul>
                {items.map((item) => (
                  <li key={item}>
                    <Check size={16} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <a
                className="sw-btn sw-btn-green"
                aria-label={"WhatsApp about " + name}
                href={"https://wa.me/923338591931?text=" + body}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} />
                Ask on WhatsApp
              </a>
              <a
                className="sw-btn sw-btn-outline"
                aria-label={"Email about " + name}
                href={
                  "mailto:qaiserrehman98@gmail.com?subject=" +
                  encodeURIComponent(subject) +
                  "&body=" +
                  body
                }
              >
                <Mail size={16} />
                Request by email
              </a>
            </article>
          )
        })}
      </div>
      <p className="sw-report-note">
        Send your goal and approximate project size only. Keep private code and
        tokens out of messages. We’ll agree on scope, timing and payment before
        work starts. Opening a draft places no order.
      </p>
      <details className="sw-report-example">
        <summary>See a sample walkthrough · fictional Python project</summary>
        <p>
          <b>Where does an invoice total come from?</b> The route in{" "}
          <code>api/invoices.py:24</code> reads the line items and calls{" "}
          <code>calculate_total</code> in <code>billing/totals.py:12</code>.
          That function applies discounts before adding tax.
        </p>
        <p>
          To change discount rules, start in the totals function. Check the
          rounding examples in <code>tests/test_totals.py:31</code> before
          changing the route.
        </p>
      </details>
    </section>
  )
}
