import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import hero from "../assets/illustrations/hero-operations.svg";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await login({ email, password });
      navigate("/dashboard", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl gap-8 px-4 py-8 lg:grid-cols-2 lg:items-center">
      <section className="panel-card hidden lg:block">
        <BrandLogo />
        <h1 className="mt-5 text-3xl font-semibold">Welcome back to CoreBuild AI</h1>
        <p className="mt-2 text-slate-600">Run your AI operations center with enterprise-grade trust and speed.</p>
        <img
          src={hero}
          alt="CoreBuild AI operational dashboard overview"
          className="mt-6 w-full rounded-xl border border-slate-200"
        />
      </section>

      <form className="panel-card w-full space-y-4" onSubmit={onSubmit}>
        <BrandLogo compact />
        <h2 className="text-2xl font-semibold text-slate-900">Login</h2>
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
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button
          className="btn-primary w-full"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
        <p className="text-sm text-slate-600">
          No account?{" "}
          <Link className="font-medium text-blue-700 hover:text-blue-800" to="/register">
            Register
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          By signing in, you agree to our{" "}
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
