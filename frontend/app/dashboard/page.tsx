"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api, type DashboardSummary } from "@/lib/api";
import { formatBudget, formatCategory, formatDateRange, formatStatus } from "@/lib/format";

const statuses = ["draft", "on_review", "approved", "changes_requested"] as const;
const categories = ["RAC", "BI", "TV", "Mobile"] as const;

function formatSavedTime(minutes: number): string {
  if (minutes > 0 && minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  }
  return `${minutes} min`;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .dashboard()
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Could not load dashboard.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <main className="page-loading">
        <span className="spinner" />
      </main>
    );
  }

  if (!summary) {
    return (
      <main className="page-content">
        <div className="error-banner" role="alert">
          {error ?? "Dashboard data is unavailable."}
        </div>
      </main>
    );
  }

  const totalCampaigns = Object.values(summary.campaigns_by_status).reduce(
    (total, count) => total + count,
    0,
  );
  const largestBudget = Math.max(
    1,
    ...Object.values(summary.budget_by_category),
  );

  return (
    <main className="page-content">
      <div className="page-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">Team overview</p>
          <h1>Good work, in motion.</h1>
          <p>A clear view of what is planned, in review and coming up next.</p>
        </div>
        <Link className="secondary-button" href="/campaigns">
          View all campaigns <span aria-hidden="true">→</span>
        </Link>
      </div>

      {error && (
        <div className="error-banner dashboard-error" role="alert">
          {error}
        </div>
      )}

      <section className="dashboard-metrics" aria-label="Campaign metrics">
        <article className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon metric-icon--green">▤</span>
            <span className="metric-caption">Across your workspace</span>
          </div>
          <strong className="metric-value">{totalCampaigns}</strong>
          <span className="metric-label">Total campaigns</span>
        </article>
        <article className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon metric-icon--amber">✦</span>
            <span className="metric-caption">AI-generated briefs</span>
          </div>
          <strong className="metric-value">{summary.briefs_generated}</strong>
          <span className="metric-label">Briefs generated</span>
        </article>
        <article className="metric-card metric-card--highlight">
          <div className="metric-card-top">
            <span className="metric-icon metric-icon--light">◷</span>
            <span className="metric-caption">Estimated time saved</span>
          </div>
          <strong className="metric-value">
            {formatSavedTime(summary.estimated_time_saved_minutes)}
          </strong>
          <span className="metric-label">
            {summary.estimated_time_saved_minutes} minutes across all briefs
          </span>
        </article>
        <article className="metric-card">
          <div className="metric-card-top">
            <span className="metric-icon metric-icon--blue">↗</span>
            <span className="metric-caption">Next 14 days</span>
          </div>
          <strong className="metric-value">
            {summary.upcoming_launches.length}
          </strong>
          <span className="metric-label">Upcoming launches</span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <div className="dashboard-card-heading">
            <div>
              <p className="page-kicker">Portfolio</p>
              <h2>Campaign status</h2>
            </div>
            <Link className="card-link" href="/campaigns">
              All campaigns →
            </Link>
          </div>
          <div className="status-overview">
            {statuses.map((status) => {
              const count = summary.campaigns_by_status[status];
              return (
                <div className="status-overview-row" key={status}>
                  <span className={`status-pill status-pill--${status}`}>
                    {formatStatus(status)}
                  </span>
                  <div
                    className="status-track"
                    role="progressbar"
                    aria-label={`${formatStatus(status)} campaigns`}
                    aria-valuemax={Math.max(totalCampaigns, 1)}
                    aria-valuenow={count}
                  >
                    <span
                      className={`status-track-fill status-track-fill--${status}`}
                      style={{
                        width: `${totalCampaigns ? (count / totalCampaigns) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
          <div className="dashboard-card-foot">
            {totalCampaigns} {totalCampaigns === 1 ? "campaign" : "campaigns"}{" "}
            in total
          </div>
        </article>

        <article className="dashboard-card">
          <div className="dashboard-card-heading">
            <div>
              <p className="page-kicker">Investment</p>
              <h2>Budget by category</h2>
            </div>
            <span className="dashboard-heading-note">KZT</span>
          </div>
          <div className="budget-overview">
            {categories.map((category, index) => {
              const amount = summary.budget_by_category[category];
              return (
                <div className="budget-row" key={category}>
                  <div className="budget-row-label">
                    <span
                      className={`budget-dot budget-dot--${index + 1}`}
                      aria-hidden="true"
                    />
                    <span>{formatCategory(category)}</span>
                    <strong>{formatBudget(amount)}</strong>
                  </div>
                  <div className="budget-track">
                    <span
                      className={`budget-track-fill budget-track-fill--${index + 1}`}
                      style={{ width: `${(amount / largestBudget) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="dashboard-card-foot">
            Total planned budget{" "}
            <strong>
              {formatBudget(
                Object.values(summary.budget_by_category).reduce(
                  (total, amount) => total + amount,
                  0,
                ),
              )}
            </strong>
          </div>
        </article>
      </section>

      <section className="dashboard-card upcoming-card">
        <div className="dashboard-card-heading">
          <div>
            <p className="page-kicker">Coming up</p>
            <h2>Next launches</h2>
          </div>
          <Link className="card-link" href="/calendar">
            Open calendar →
          </Link>
        </div>
        {summary.upcoming_launches.length === 0 ? (
          <div className="dashboard-empty">
            <span className="empty-state-mark" aria-hidden="true">
              ◷
            </span>
            <div>
              <h3>No launches in the next 14 days</h3>
              <p>Your upcoming campaign start dates will show here.</p>
            </div>
          </div>
        ) : (
          <div className="upcoming-list">
            {summary.upcoming_launches.map((campaign) => (
              <Link
                className="upcoming-row"
                href={`/campaigns/${campaign.id}`}
                key={campaign.id}
              >
                <span className="upcoming-date">
                  <strong>
                    {new Date(`${campaign.start_date}T00:00:00`).toLocaleDateString(
                      "en-US",
                      { day: "2-digit" },
                    )}
                  </strong>
                  <span>
                    {new Date(`${campaign.start_date}T00:00:00`).toLocaleDateString(
                      "en-US",
                      { month: "short" },
                    )}
                  </span>
                </span>
                <span className="upcoming-copy">
                  <strong>{campaign.name}</strong>
                  <span>
                    {campaign.product} ·{" "}
                    {formatDateRange(campaign.start_date, campaign.end_date)}
                  </span>
                </span>
                <span className={`status-pill status-pill--${campaign.status}`}>
                  {formatStatus(campaign.status)}
                </span>
                <span className="upcoming-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
