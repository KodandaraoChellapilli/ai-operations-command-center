import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "./BrandLogo";

type AppShellProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
};

type NavIconName =
  | "dashboard"
  | "assistant"
  | "documents"
  | "knowledge"
  | "agents"
  | "workflows"
  | "analytics"
  | "users"
  | "billing"
  | "notifications"
  | "organization";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: "dashboard" as NavIconName },
  { to: "/assistant", label: "AI Assistant", icon: "assistant" as NavIconName },
  { to: "/documents", label: "Documents", icon: "documents" as NavIconName },
  { to: "/knowledge-base", label: "Knowledge Base", icon: "knowledge" as NavIconName },
  { to: "/agents", label: "Agents", icon: "agents" as NavIconName },
  { to: "/workflows", label: "Workflows", icon: "workflows" as NavIconName },
  { to: "/analytics", label: "Analytics", icon: "analytics" as NavIconName },
  { to: "/users", label: "Users", icon: "users" as NavIconName },
  { to: "/billing", label: "Billing", icon: "billing" as NavIconName },
  { to: "/notifications", label: "Notifications", icon: "notifications" as NavIconName },
  { to: "/settings", label: "Organization", icon: "organization" as NavIconName },
];

function NavIcon({ name }: { name: NavIconName }) {
  const common = "h-4 w-4 text-current";
  switch (name) {
    case "dashboard":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="3" width="6" height="6" rx="1.5" />
          <rect x="11" y="3" width="6" height="6" rx="1.5" />
          <rect x="3" y="11" width="6" height="6" rx="1.5" />
          <rect x="11" y="11" width="6" height="6" rx="1.5" />
        </svg>
      );
    case "assistant":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="10" cy="8" r="4" />
          <path d="M4 17c1.4-2.1 3.6-3 6-3s4.6.9 6 3" />
        </svg>
      );
    case "documents":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M6 2h6l4 4v12H6z" />
          <path d="M12 2v4h4" />
        </svg>
      );
    case "knowledge":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 4h6v12H3zM11 4h6v12h-6z" />
        </svg>
      );
    case "agents":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="4" cy="10" r="2" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="16" cy="14" r="2" />
          <path d="M6 10h6M14.5 7.5l-3 2.5m3 2.5-3-2.5" />
        </svg>
      );
    case "workflows":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 4h12M10 4v12M6 14h8" />
        </svg>
      );
    case "analytics":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 16V9M10 16V6M16 16V3" />
        </svg>
      );
    case "users":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="7" cy="7" r="3" />
          <circle cx="14" cy="8" r="2.5" />
          <path d="M2.5 17c1.2-2.4 3-3.5 5.6-3.5S12.5 14.6 13.7 17" />
        </svg>
      );
    case "billing":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="3" y="5" width="14" height="10" rx="2" />
          <path d="M3 9h14" />
        </svg>
      );
    case "notifications":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M10 3a4 4 0 0 1 4 4v3.5l1.5 2.5H4.5L6 10.5V7a4 4 0 0 1 4-4Z" />
          <path d="M8 15a2 2 0 0 0 4 0" />
        </svg>
      );
    case "organization":
      return (
        <svg viewBox="0 0 20 20" className={common} fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M10 2l6 3v4c0 3.4-2 6.2-6 8-4-1.8-6-4.6-6-8V5z" />
        </svg>
      );
    default:
      return null;
  }
}

export function AppShell({ title, subtitle, actions, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const [isNavOpen, setIsNavOpen] = useState(false);

  async function onLogout() {
    await logout();
  }

  return (
    <div className="app-shell">
      <div className="mx-auto flex min-h-screen max-w-[1400px]">
        {isNavOpen ? (
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
            onClick={() => setIsNavOpen(false)}
          />
        ) : null}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-72 transform border-r border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur transition md:static md:translate-x-0 md:shadow-none ${
            isNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between pb-5">
            <BrandLogo href="/dashboard" compact />
            <button className="btn-secondary md:hidden" onClick={() => setIsNavOpen(false)} type="button">
              Close
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `sidebar-link ${isActive ? "sidebar-link-active" : ""}`}
                onClick={() => setIsNavOpen(false)}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Signed in as</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{user?.name}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
            <button className="btn-secondary mt-3 w-full" onClick={onLogout} type="button">
              Logout
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1 px-4 py-4 md:px-8">
          <header className="sticky top-0 z-30 mb-6 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button className="btn-secondary md:hidden" type="button" onClick={() => setIsNavOpen((prev) => !prev)}>
                  Menu
                </button>
                <div>
                  <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
                  {subtitle ? <p className="text-sm text-slate-600">{subtitle}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-2">{actions}</div>
            </div>
          </header>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
