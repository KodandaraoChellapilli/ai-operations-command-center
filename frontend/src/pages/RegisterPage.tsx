import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import collaboration from "../assets/images/team-collaboration.svg";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        organization_name: organizationName
      });
      navigate("/dashboard", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Registration failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl gap-8 px-4 py-8 lg:grid-cols-2 lg:items-center">
      <section className="panel-card hidden lg:block">
        <BrandLogo />
        <h1 className="mt-5 text-3xl font-semibold">Build your AI operations workspace</h1>
        <p className="mt-2 text-slate-600">
          Create your organization and launch document intelligence, AI assistants, and workflow automation.
        </p>
        <img
          src={collaboration}
          alt="Business team launching AI operations workspace"
          className="mt-6 w-full rounded-xl border border-slate-200"
        />
      </section>
      <form className="panel-card w-full space-y-4" onSubmit={onSubmit}>
        <BrandLogo compact />
        <h2 className="text-2xl font-semibold text-slate-900">Create account</h2>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Full name</span>
          <input
            className="input-base"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Work email</span>
          <input
            className="input-base"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Password</span>
          <input
            className="input-base"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-slate-700">Organization name</span>
          <input
            className="input-base"
            value={organizationName}
            onChange={(event) => setOrganizationName(event.target.value)}
            minLength={2}
            required
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button
          className="btn-primary w-full"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
        <p className="text-sm text-slate-600">
          Already have an account?{" "}
          <Link className="font-medium text-blue-700 hover:text-blue-800" to="/login">
            Login
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          By creating an account, you agree to our{" "}
          <Link className="text-slate-700 underline" to="/terms">
            Terms
          </Link>{" "}
          and{" "}
          <Link className="text-slate-700 underline" to="/privacy">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </main>
  );
}
