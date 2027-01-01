import type { Page } from "../../docs/content/types";

export default {
  title: "Privacy policy",
  description: "What information PRESNAP collects, why, and how it is used.",
  lead: "Effective date: December 31, 2026",
  blocks: [
    { type: "text", text: "This Privacy Policy explains what information Rajvir Singh (“PRESNAP”, “we”, “us”) collects when you use https://presnap.dev and the hosted API at `https://api.presnap.dev/api/v1`, and how we use it.\n\nThis policy does not cover copies of PRESNAP that other people host themselves. The operator of a self-hosted copy is responsible for that copy." },
    { type: "section", title: "What We Collect" },
    { type: "section", small: true, title: "Website and API logs", text: "When you visit the website or call the hosted API, our servers and infrastructure providers may record technical information, including your IP address, the request path and parameters, the time of the request, the response status and basic browser or client information. We record this information to operate the Service, enforce rate limits and protect against abuse." },
    { type: "section", small: true, title: "Website analytics", text: "We use **Vercel Web Analytics** to understand aggregate website traffic, such as page views, referring pages, and general device or country information. Vercel Web Analytics is privacy-focused and does not use tracking cookies or store persistent visitor identifiers." },
    { type: "section", small: true, title: "Accounts, API keys and billing", text: "Free Starter API keys are available now, and you don’t need an account to get one. When you get a key:" },
    {
      type: "list",
      items: [
        "We collect your email address to create and manage your key and to contact you about the Service.",
        "We store a hash of your key, its first 12 characters, your plan and your request counts, to check requests and measure usage. We do not keep the key itself.",
      ],
    },
    { type: "text", text: "When accounts and paid plans become available:" },
    {
      type: "list",
      items: [
        "We will use your email address to create and manage your account.",
        "A payment processor will handle payments. It will collect the payment and billing information needed to process a transaction, and we will receive the information needed to manage your plan, such as your subscription and payment status.",
      ],
    },
    { type: "text", text: "For hosted API access, we store your email address, hashed API keys, plan tier, and request counts. **Stripe** will process all paid-plan transactions; PRESNAP does not see or store full credit card numbers." },
    { type: "section", small: true, title: "Messages you send us", text: "If you contact us, we receive your email address or other contact details and the content of your message. Issues posted in our public GitHub repository are visible to the public. Do not post private information there." },
    { type: "section", title: "How We Use It", text: "We use information to:" },
    {
      type: "list",
      items: [
        "Provide, maintain and troubleshoot the website and hosted API.",
        "Enforce rate limits, create and manage API keys and, when paid plans are available, manage accounts and billing.",
        "Detect and prevent abuse, security incidents and violations of our [Terms of Use].",
        "Understand how visitors use the website, if analytics are enabled.",
        "Respond to your messages and send notices about the Service.",
        "Comply with legal obligations.",
      ],
    },
    { type: "text", text: "We do not sell or share your personal information, and we do not use it for cross-context behavioral advertising." },
    { type: "section", title: "Data Retention", text: "We keep information for as long as needed for the purposes described in this policy, or as required by law." },
    {
      type: "table", plain: true,
      columns: ["Information", "Retention period"],
      widths: [230],
      rows: [
        ["Website and API logs", "Up to 30 days"],
        ["Backups", "Up to 30 days"],
        ["Website analytics", "Aggregated, non-personal metrics retained per Vercel Web Analytics defaults"],
        ["Account, API key and usage information", "While your key or account is active, and up to 30 days after deletion"],
        ["Billing records", "As required for tax and accounting compliance (when paid plans launch)"],
        ["Support messages", "Up to 2 years after the conversation closes, or until you request deletion"],
      ],
    },
    { type: "section", title: "Third-Party Infrastructure", text: "We use these providers to run PRESNAP:" },
    {
      type: "list",
      items: [
        "**Vercel** hosts the website and provides privacy-friendly Vercel Web Analytics.",
        "**Cloudflare** routes DNS, protects traffic and handles email routing for `presnap.dev`.",
        "**Amazon Web Services (AWS)** hosts the API and database on AWS Lightsail in the United States.",
        "**Google (Gmail)** receives forwarded support, privacy and security emails.",
      ],
    },
    { type: "text", text: "These providers process information to deliver their services, and they handle information under their own terms and privacy policies. GitHub hosts the PRESNAP source code repository. If you visit or post to that repository, GitHub’s privacy policy applies.\n\nWe may also disclose information if required by law, or when necessary to protect the Service, our users or others from abuse or harm.\n\nOur primary infrastructure is located in the United States, though Cloudflare and Vercel operate global edge networks to route traffic quickly. By using the Service from outside the United States, you understand that request data may be processed in the United States or routed through edge locations." },
    { type: "section", title: "Cookies", text: "PRESNAP does not set advertising or analytics cookies. Vercel Web Analytics operates without cookies. Our infrastructure provider (Cloudflare) may set strictly necessary security cookies to protect against bots and abuse. You can control or block cookies through your browser settings.\n\nIf accounts are added later, we will update this section to describe any cookies needed for signing in." },
    { type: "section", title: "Your Rights and Contact", text: "You can contact us to ask what personal information we hold about you, or to request that we correct or delete it. Depending on where you live, you may have additional privacy rights under applicable law, such as the right to request a copy of your data or to opt out of certain uses. We may need to verify your identity before completing a request.\n\nIf you are a Virginia resident or live in another jurisdiction with consumer privacy laws (such as the Virginia Consumer Data Protection Act), you have the right to confirm whether we process your personal data, access or correct it, request deletion and obtain a copy of it. We do not sell personal data or process it for targeted advertising.\n\nFor privacy questions or requests, contact [privacy@presnap.dev]." },
    { type: "section", title: "Children’s Privacy", text: "PRESNAP is intended for a general audience and is not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, contact us at [privacy@presnap.dev], and we will delete it." },
    { type: "section", title: "Changes to This Policy", text: "We may update this Privacy Policy, for example when we add analytics, accounts or paid plans. We will post the updated policy on this page and change the effective date. For significant changes, we will post a prominent notice on the website and, if you have an account, notify you by email." },
  ],
} satisfies Page;
