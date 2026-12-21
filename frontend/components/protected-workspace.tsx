"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { ApiError, api, type User } from "@/lib/api";
import { initials } from "@/lib/format";

export function ProtectedWorkspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          router.replace("/login");
          return;
        }
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not verify your session.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    setLoggingOut(true);
    setError(null);
    try {
      await api.logout();
      router.replace("/login");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not sign out.",
      );
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <main className="page-loading" aria-label="Checking your session">
        <span className="spinner" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-content">
        <div className="error-banner" role="alert">
          {error ?? "Redirecting to sign in…"}
        </div>
      </main>
    );
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link className="brand sidebar-brand" href="/dashboard">
          <span className="brand-mark">B</span>
          <span>BriefFlow</span>
        </Link>
        <div className="sidebar-section-label">Workspace</div>
        <nav aria-label="Main navigation">
          <Link
            className={`side-link ${pathname === "/dashboard" ? "side-link--active" : ""}`}
            href="/dashboard"
          >
            <span className="side-link-icon" aria-hidden="true">
              ◫
            </span>
            Dashboard
          </Link>
          <Link
            className={`side-link ${pathname.startsWith("/campaigns") ? "side-link--active" : ""}`}
            href="/campaigns"
          >
            <span className="side-link-icon" aria-hidden="true">
              ▤
            </span>
            Campaigns
          </Link>
          <Link
            className={`side-link ${pathname === "/calendar" ? "side-link--active" : ""}`}
            href="/calendar"
          >
            <span className="side-link-icon" aria-hidden="true">
              ▦
            </span>
            Calendar
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <p>Signed in as</p>
          <strong>{user.role === "head" ? "Head of Marketing" : "Specialist"}</strong>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-user">
            <strong>{user.name}</strong>
            <span>{user.role === "head" ? "Head of Marketing" : "Specialist"}</span>
          </div>
          <div className="avatar" aria-label={user.name}>
            {initials(user.name)}
          </div>
          <button
            className="text-button"
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </header>
        {error && (
          <div className="page-content" role="alert">
            <div className="error-banner">{error}</div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
