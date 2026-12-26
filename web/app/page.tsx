import Image from "next/image";
import Link from "next/link";
import ApiPlayground from "./api-playground";
import CopyButton from "./copy-button";
import { apiUrl, requests } from "./requests";
import { Sky, Stadium } from "./stadium";

function PresnapLogo() {
  return (
    <a className="wordmark" href="#top" aria-label="PRESNAP home">
      <Image
        src="/logo/PRESNAP%20wordmark%2Blogo.svg"
        width={172}
        height={33}
        alt="PRESNAP"
        fetchPriority="high"
        unoptimized
      />
    </a>
  );
}

function PresnapNav() {
  return (
    <header className="site-header" id="top">
      <div className="page-width header-inner">
        <PresnapLogo />
        <nav aria-label="Main navigation">
          <a href="#quickstart">Quickstart</a>
          <a href="#api-reference">API reference</a>
          <a href="#playground">Playground</a>
        </nav>
        <Link className="action header-action" href="/docs">
          Read docs <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </header>
  );
}

function PresnapHero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Sky />
      <div className="hero-copy">
        <p className="eyebrow">2025 / NFL receiving sample</p>
        <h1 id="hero-title">
          NFL receiving data,
          <br />
          <span>one request away.</span>
        </h1>
        <p className="hero-description">
          Search by player name, then get weekly stats and season totals in JSON.
        </p>
        <div className="hero-actions">
          <a className="action primary" href="#playground">
            Try the API <span aria-hidden="true">↓</span>
          </a>
          <a className="action secondary" href="#api-reference">
            View endpoints
          </a>
        </div>
      </div>
      <div className="field">
        <Stadium />
        <ApiPlayground />
      </div>
    </section>
  );
}

function Quickstart() {
  return (
    <section className="page-width quickstart" id="quickstart">
      <div className="section-heading">
        <h2>Quickstart</h2>
        <span>
          {apiUrl?.startsWith("http://localhost:") ? "Local API" : "API"} · 2025
          sample
        </span>
      </div>
      <ol>
        {requests.map(({ title, detail, path }, index) => (
          <li key={path}>
            <span className="step-number" aria-hidden="true">
              0{index + 1}
            </span>
            <div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </div>
            {apiUrl ? (
              <div className="command">
                <code translate="no">
                  <span>curl </span>"{apiUrl}
                  {path}"
                </code>
                <CopyButton
                  text={`curl "${apiUrl}${path}"`}
                  label={`Copy command to ${title.toLowerCase()}`}
                />
              </div>
            ) : (
              <p>Set NEXT_PUBLIC_API_URL to show the command.</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function ApiReference() {
  return (
    <section className="page-width reference" id="api-reference">
      <div className="section-heading">
        <h2>API reference</h2>
        <Link href="/docs">Explore the docs ↗</Link>
      </div>
      {requests.map(({ endpoint, description, docs }) => (
        <Link className="endpoint" href={docs} key={endpoint}>
          <span>GET</span>
          <code translate="no">{endpoint}</code>
          <span>{description}</span>
          <span aria-hidden="true">↗</span>
        </Link>
      ))}
    </section>
  );
}

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <PresnapNav />
      <main id="main" tabIndex={-1}>
        <PresnapHero />
        <Quickstart />
        <ApiReference />
      </main>
      <footer className="page-width site-footer">
        <PresnapLogo />
        <p>2025 sample data from nflverse</p>
        <nav aria-label="Footer">
          <a href="#quickstart">Quickstart</a>
          <a href="#api-reference">API reference</a>
          <a href="#top">Back to top ↑</a>
        </nav>
      </footer>
    </>
  );
}
