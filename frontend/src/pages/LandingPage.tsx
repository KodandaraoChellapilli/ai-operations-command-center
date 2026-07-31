import { Link } from "react-router-dom";
import collaboration from "../assets/images/team-collaboration.svg";
import hero from "../assets/illustrations/hero-operations.svg";
import { BrandLogo } from "../components/BrandLogo";

const featureCards = [
  "AI Knowledge Assistant",
  "Intelligent Document Search",
  "Workflow Automation",
  "AI Agents",
  "Enterprise Security",
  "Analytics",
];

const pricing = [
  {
    name: "Starter",
    price: "$49",
    details: "For early-stage teams validating AI workflows.",
  },
  {
    name: "Professional",
    price: "$149",
    details: "For growing companies scaling knowledge automation.",
  },
  {
    name: "Enterprise",
    price: "Custom",
    details: "For regulated enterprises with advanced governance needs.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <BrandLogo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#product">Product</a>
            <a href="#features">Features</a>
            <a href="#solutions">Solutions</a>
            <a href="#pricing">Pricing</a>
            <a href="#documentation">Documentation</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link className="btn-secondary" to="/login">
              Login
            </Link>
            <Link className="btn-primary" to="/register">
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      <section className="hero-grid" id="product">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-16 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="badge bg-blue-100 text-blue-700">CoreBuild AI Platform</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-5xl">
              Transform Your Business Operations with AI
            </h1>
            <p className="mt-5 text-lg text-slate-600">
              Centralize company knowledge, automate approvals, and empower every team with reliable AI assistants grounded in your own data.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn-primary" to="/register">
                Start Free Trial
              </Link>
                <a className="btn-secondary" href="#contact">
                Request Demo
              </a>
            </div>
              <p className="mt-4 text-sm text-slate-500">
                Designed for operations, support, HR, and compliance teams that need secure, auditable AI workflows.
              </p>
          </div>
          <img src={hero} alt="AI operations dashboard showing assistant, documents, and workflow analytics" className="w-full" />
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-6 py-14">
        <h2 className="text-3xl font-semibold">Built for modern operations teams</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featureCards.map((feature) => (
            <article key={feature} className="panel-card">
              <div className="badge bg-cyan-100 text-cyan-700">Feature</div>
              <h3 className="mt-3 text-lg font-semibold">{feature}</h3>
              <p className="mt-2 text-sm text-slate-600">
                Production-focused functionality with role-based control, live execution history, and measurable operational outcomes.
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="solutions" className="mx-auto grid max-w-6xl gap-8 px-6 py-12 lg:grid-cols-2 lg:items-center">
        <img src={collaboration} alt="Business team collaborating around AI automation data" className="w-full" />
        <div>
          <h2 className="text-3xl font-semibold">How It Works</h2>
          <ol className="mt-6 space-y-4">
            <li className="panel-card">
              <strong>Step 1:</strong> Upload business documents
            </li>
            <li className="panel-card">
              <strong>Step 2:</strong> AI indexes and understands your knowledge
            </li>
            <li className="panel-card">
              <strong>Step 3:</strong> Employees ask questions and automate tasks
            </li>
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-3xl font-semibold">Trusted by operations leaders</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            "CoreBuild AI cut onboarding question volume by 42% in our first month.",
            "Our policy workflows now run with consistent approvals and complete audit trails.",
            "Teams rely on the assistant daily because responses are grounded in our documents.",
          ].map((quote) => (
            <blockquote key={quote} className="panel-card text-sm text-slate-700">
              "{quote}"
            </blockquote>
          ))}
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-3xl font-semibold">Pricing</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {pricing.map((plan) => (
            <article key={plan.name} className="panel-card">
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              <p className="mt-2 text-3xl font-semibold text-blue-700">{plan.price}</p>
              <p className="mt-2 text-sm text-slate-600">{plan.details}</p>
              <Link className="btn-primary mt-5 w-full" to="/register">
                Choose {plan.name}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12" id="documentation">
        <h2 className="text-3xl font-semibold">FAQ</h2>
        <div className="mt-6 space-y-3">
          {[
            {
              question: "How quickly can we deploy CoreBuild AI?",
              answer: "Most teams can launch in hours with Docker Compose and start with document upload, retrieval, and assistant flows.",
            },
            {
              question: "Does CoreBuild AI support role-based access control?",
              answer: "Yes. Admin, Manager, and Employee roles are enforced in the backend and reflected in the application UI.",
            },
            {
              question: "Can we keep our own data in our cloud environment?",
              answer: "Yes. The platform is containerized and can be deployed to customer-managed infrastructure.",
            },
          ].map((item) => (
            <details key={item.question} className="panel-card">
              <summary className="cursor-pointer font-medium">{item.question}</summary>
              <p className="mt-2 text-sm text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white" id="contact">
        <div className="mx-auto grid max-w-6xl gap-3 px-6 py-8 text-sm text-slate-600 md:grid-cols-2">
          <div className="flex flex-wrap gap-4">
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/security">Security</Link>
          </div>
          <div className="flex gap-3 text-left md:justify-end">
            <a href="https://www.linkedin.com" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <a href="https://x.com" target="_blank" rel="noreferrer">
              X
            </a>
            <a href="https://github.com" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
