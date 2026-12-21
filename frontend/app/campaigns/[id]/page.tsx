"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { BriefEditor } from "@/components/brief-editor";
import { ApiError, api, type Brief, type Campaign, type User } from "@/lib/api";
import {
  formatBudget,
  formatCategory,
  formatDateRange,
  formatStatus,
} from "@/lib/format";

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const campaignId = Number(params.id);
  const invalidId = !Number.isInteger(campaignId) || campaignId < 1;
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (invalidId) return;

    Promise.all([api.campaign(campaignId), api.brief(campaignId), api.me()])
      .then(([campaignData, briefData, currentUser]) => {
        if (!active) return;
        setCampaign(campaignData);
        setBrief(briefData);
        setUser(currentUser);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof ApiError && cause.status === 404
              ? "This campaign could not be found."
              : cause instanceof Error
                ? cause.message
                : "Could not load this campaign.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [campaignId, invalidId]);

  async function handleGenerateBrief() {
    if (!campaign) return;
    setGenerating(true);
    setError(null);
    try {
      setBrief(await api.generateBrief(campaign.id));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not generate the campaign brief.",
      );
    } finally {
      setGenerating(false);
    }
  }

  const canEdit = user?.role === "specialist";

  if (invalidId) {
    return (
      <main className="page-content">
        <div className="empty-state table-card">
          <h2>Campaign unavailable</h2>
          <p>That campaign could not be found.</p>
          <Link className="secondary-button" href="/campaigns">
            Back to campaigns
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="page-loading">
        <span className="spinner" />
      </main>
    );
  }

  if (!campaign) {
    return (
      <main className="page-content">
        <div className="empty-state table-card">
          <h2>Campaign unavailable</h2>
          <p>{error ?? "This campaign could not be loaded."}</p>
          <Link className="secondary-button" href="/campaigns">
            Back to campaigns
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page-content">
      <Link className="back-link" href="/campaigns">
        ← All campaigns
      </Link>
      <div className="page-heading detail-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">
            {formatCategory(campaign.category)} · Campaign brief
          </p>
          <h1>{campaign.name}</h1>
          <p>{campaign.product}</p>
        </div>
        <div className="heading-actions">
          <span className={`status-pill status-pill--${campaign.status}`}>
            {formatStatus(campaign.status)}
          </span>
          {canEdit && (
            <Link
              className="secondary-button"
              href={`/campaigns/${campaign.id}/edit`}
            >
              Edit campaign
            </Link>
          )}
        </div>
      </div>

      <section className="detail-overview">
        <div className="detail-overview-heading">
          <div>
            <p className="page-kicker">Campaign overview</p>
            <h2>Plan at a glance</h2>
          </div>
          <span className="detail-budget">{formatBudget(campaign.budget_kzt)}</span>
        </div>
        <div className="detail-facts">
          <div className="detail-fact detail-fact--wide">
            <span>Objective</span>
            <p>{campaign.objective}</p>
          </div>
          <div className="detail-fact detail-fact--wide">
            <span>Target audience</span>
            <p>{campaign.audience}</p>
          </div>
          <div className="detail-fact">
            <span>Campaign dates</span>
            <p>{formatDateRange(campaign.start_date, campaign.end_date)}</p>
          </div>
          <div className="detail-fact">
            <span>Channels</span>
            <div className="channel-list">
              {campaign.channels.map((channel) => (
                <span className="channel-chip" key={channel}>
                  {channel}
                </span>
              ))}
            </div>
          </div>
          <div className="detail-fact">
            <span>KPIs</span>
            <p>{campaign.kpis.join(" · ")}</p>
          </div>
          {campaign.notes && (
            <div className="detail-fact">
              <span>Notes</span>
              <p>{campaign.notes}</p>
            </div>
          )}
        </div>
      </section>

      <section className="brief-workspace">
        <div className="brief-workspace-heading">
          <div>
            <p className="page-kicker">Creative development</p>
            <h2>Creative brief</h2>
            <p>
              {brief
                ? "Review and refine the brief with your team."
                : "Turn the campaign plan into a structured creative brief."}
            </p>
          </div>
          {canEdit && (
            <button
              className="primary-button"
              disabled={generating}
              onClick={handleGenerateBrief}
              type="button"
            >
              {generating
                ? "Generating brief…"
                : brief
                  ? "Regenerate brief"
                  : "✦ Generate brief"}
            </button>
          )}
        </div>

        {error && (
          <div className="error-banner brief-error" role="alert">
            {error}
          </div>
        )}

        {generating ? (
          <div className="brief-placeholder" aria-live="polite">
            <span className="spinner" />
            <div>
              <h3>Building your creative brief</h3>
              <p>
                Shaping a campaign summary, creative direction and channel
                ideas. This usually takes a few moments.
              </p>
            </div>
          </div>
        ) : brief ? (
          <div className="brief-card">
            <div className="brief-card-meta">
              <span className="brief-ai-badge">
                <span aria-hidden="true">✦</span> AI generated
              </span>
              <span>
                {brief.model ?? "BriefFlow AI"}
                {brief.generation_ms !== null &&
                  ` · ${(brief.generation_ms / 1000).toFixed(1)}s`}
              </span>
            </div>
            <BriefEditor brief={brief} onSaved={setBrief} />
          </div>
        ) : (
          <div className="brief-placeholder">
            <div className="brief-placeholder-mark" aria-hidden="true">
              ✦
            </div>
            <div>
              <h3>Your brief starts with the campaign plan</h3>
              <p>
                Generate a structured starting point from the objective,
                audience, channels and KPIs. You can edit every section before
                sharing it for review.
              </p>
            </div>
            {canEdit && (
              <button
                className="secondary-button"
                disabled={generating}
                onClick={handleGenerateBrief}
                type="button"
              >
                Generate your first brief
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
