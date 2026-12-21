"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("specialist@demo.kz");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.login(email.trim(), password);
      router.replace("/campaigns");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
      setSubmitting(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-art" aria-label="About BriefFlow">
        <div className="brand">
          <span className="brand-mark brand-mark--light">B</span>
          <span>BriefFlow</span>
        </div>
        <div className="login-art-content">
          <p className="eyebrow">Marketing, in sync</p>
          <h1>
            From first thought to <span>launch day.</span>
          </h1>
          <p className="login-art-copy">
            A calmer way to bring every campaign, creative brief and approval
            together.
          </p>
        </div>
        <div className="login-art-foot">Your team&apos;s campaign workspace</div>
      </section>
      <section className="login-main">
        <div className="login-card">
          <p className="page-kicker">Welcome back</p>
          <h2>Sign in to BriefFlow</h2>
          <p className="login-intro">
            Use your team demo account to open the campaign workspace.
          </p>
          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="email">Work email</label>
              <input
                autoComplete="username"
                id="email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                required
                type="email"
                value={email}
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                autoComplete="current-password"
                id="password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                type="password"
                value={password}
              />
            </div>
            {error && (
              <div className="error-banner" role="alert">
                {error}
              </div>
            )}
            <button
              className="primary-button primary-button--wide"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Signing in…" : "Sign in"}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
          <div className="login-note">
            Demo access is limited to the seeded Specialist and Head of
            Marketing accounts.
          </div>
        </div>
      </section>
    </main>
  );
}
