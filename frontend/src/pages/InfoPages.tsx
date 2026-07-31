import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { BrandLogo } from "../components/BrandLogo";

type InfoLayoutProps = {
  title: string;
  description: string;
  children: ReactNode;
};

function InfoLayout({ title, description, children }: InfoLayoutProps) {
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-10">
      <div className="flex items-center justify-between">
        <BrandLogo />
        <Link className="btn-secondary" to="/">
          Back to Home
        </Link>
      </div>
      <section className="panel-card mt-8">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-3 text-slate-600">{description}</p>
        <div className="mt-6 space-y-4 text-sm text-slate-700">{children}</div>
      </section>
    </main>
  );
}

export function PrivacyPage() {
  return (
    <InfoLayout title="Privacy Policy" description="How CoreBuild AI collects, uses, and protects your information.">
      <p>We collect account and usage data required to deliver AI operations services and platform reliability.</p>
      <p>Customer documents remain isolated by organization with role-based access and audited API operations.</p>
      <p>We do not sell customer data. Data processing is limited to service delivery, security, and support.</p>
    </InfoLayout>
  );
}

export function TermsPage() {
  return (
    <InfoLayout title="Terms of Service" description="The contractual terms for using CoreBuild AI services.">
      <p>Customers are responsible for authorized platform usage and compliance with applicable regulations.</p>
      <p>Service availability, support scope, and SLAs depend on your selected plan and contract terms.</p>
      <p>CoreBuild AI may update features and security controls to improve platform reliability and compliance.</p>
    </InfoLayout>
  );
}

export function SecurityPage() {
  return (
    <InfoLayout title="Security" description="Enterprise trust controls and security practices for CoreBuild AI.">
      <ul className="list-disc space-y-2 pl-5">
        <li>Role-based access control and organization data isolation.</li>
        <li>JWT authentication with secure password hashing.</li>
        <li>Audit logging for workflow and approval events.</li>
        <li>Containerized deployment with health checks and observability endpoints.</li>
      </ul>
    </InfoLayout>
  );
}

export function ContactPage() {
  return (
    <InfoLayout title="Contact" description="Connect with CoreBuild AI for product demos, support, or partnerships.">
      <p>
        Support: <a className="text-blue-700 underline" href="mailto:support@corebuildai.com">support@corebuildai.com</a>
      </p>
      <p>
        Sales: <a className="text-blue-700 underline" href="mailto:sales@corebuildai.com">sales@corebuildai.com</a>
      </p>
      <p>
        Documentation: <a className="text-blue-700 underline" href="http://localhost:8000/docs" target="_blank" rel="noreferrer">API docs</a>
      </p>
    </InfoLayout>
  );
}

export function AboutPage() {
  return (
    <InfoLayout title="About CoreBuild AI" description="We help operations teams turn knowledge into automated outcomes.">
      <p>CoreBuild AI combines enterprise search, AI assistants, and orchestrated workflows into one secure workspace.</p>
      <p>Our platform is built for operations leaders who need reliable, explainable AI in day-to-day execution.</p>
    </InfoLayout>
  );
}
