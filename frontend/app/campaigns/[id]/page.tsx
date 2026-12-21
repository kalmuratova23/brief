"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { BriefEditor } from "@/components/brief-editor";
import {
  ApiError,
  api,
  type Brief,
  type Campaign,
  type CampaignStatus,
  type StatusChange,
  type User,
} from "@/lib/api";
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
  const [history, setHistory] = useState<StatusChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [requestChangesOpen, setRequestChangesOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState("");

  useEffect(() => {
    let active = true;
    if (invalidId) return;

    Promise.all([
      api.campaign(campaignId),
      api.brief(campaignId),
      api.me(),
      api.statusHistory(campaignId),
    ])
      .then(([campaignData, briefData, currentUser, statusHistory]) => {
        if (!active) return;
        setCampaign(campaignData);
        setBrief(briefData);
        setUser(currentUser);
        setHistory(statusHistory);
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

  async function handleTransition(
    toStatus: CampaignStatus,
    comment: string | null = null,
  ) {
    if (!campaign) return;
    setTransitioning(true);
    setWorkflowError(null);
    try {
      const updatedCampaign = await api.transitionCampaign(
        campaign.id,
        toStatus,
        comment,
      );
      setCampaign(updatedCampaign);
      setReviewComment("");
      setRequestChangesOpen(false);
      try {
        setHistory(await api.statusHistory(campaign.id));
      } catch {
        setWorkflowError(
          "The status was updated, but the activity history could not be refreshed.",
        );
      }
    } catch (cause) {
      setWorkflowError(
        cause instanceof Error
          ? cause.message
          : "Could not update the campaign status.",
      );
    } finally {
      setTransitioning(false);
    }
  }

  function submitChangeRequest() {
    const comment = reviewComment.trim();
    if (!comment) {
      setWorkflowError("Add a comment explaining the requested changes.");
      return;
    }
    void handleTransition("changes_requested", comment);
  }

  const canEdit =
    user?.role === "specialist" &&
    (campaign?.status === "draft" || campaign?.status === "changes_requested");
  const canSendForReview = canEdit && Boolean(brief);
  const needsBriefToSubmit = canEdit && !brief;
  const reviewBlocked =
    user?.role === "head" &&
    campaign?.status === "on_review" &&
    !brief;
  const canReview =
    user?.role === "head" &&
    campaign?.status === "on_review" &&
    Boolean(brief);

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

  let workflowDescription = "Follow the campaign through its approval history.";
  if (canSendForReview) {
    workflowDescription =
      "The brief is ready. Send it to the Head of Marketing for approval.";
  } else if (needsBriefToSubmit) {
    workflowDescription =
      "Generate a brief before sending this campaign for review.";
  } else if (canReview) {
    workflowDescription =
      "Review the campaign and brief, then approve or request changes.";
  } else if (reviewBlocked) {
    workflowDescription =
      "This campaign cannot be reviewed until a brief is available.";
  } else if (
    user?.role === "specialist" &&
    campaign.status === "on_review"
  ) {
    workflowDescription =
      "Your brief is with the Head of Marketing. Editing is locked until a decision is made.";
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

      <section className="workflow-panel">
        <div className="workflow-panel-heading">
          <div>
            <p className="page-kicker">Approval workflow</p>
            <h2>Review & activity</h2>
            <p>{workflowDescription}</p>
          </div>
          <div className="workflow-actions">
            {canSendForReview && (
              <button
                className="primary-button"
                disabled={transitioning}
                onClick={() => void handleTransition("on_review")}
                type="button"
              >
                {transitioning ? "Sending…" : "Send for review"}
              </button>
            )}
            {canReview && (
              <>
                <button
                  className="secondary-button"
                  disabled={transitioning}
                  onClick={() => setRequestChangesOpen((open) => !open)}
                  type="button"
                >
                  Request changes
                </button>
                <button
                  className="primary-button"
                  disabled={transitioning}
                  onClick={() => void handleTransition("approved")}
                  type="button"
                >
                  {transitioning ? "Saving…" : "Approve brief"}
                </button>
              </>
            )}
          </div>
        </div>

        {(needsBriefToSubmit || reviewBlocked) && (
          <div className="workflow-gate-note">
            {needsBriefToSubmit
              ? "Create a structured brief first. The review action will appear when it is ready."
              : "Ask the specialist to prepare a brief before continuing the review."}
          </div>
        )}

        {canReview && requestChangesOpen && (
          <div className="review-comment-form">
            <div className="field">
              <label htmlFor="review-comment">
                What changes are needed? <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="review-comment"
                maxLength={2000}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="Add a clear note for the campaign specialist"
                required
                value={reviewComment}
              />
            </div>
            <button
              className="primary-button"
              disabled={transitioning || !reviewComment.trim()}
              onClick={submitChangeRequest}
              type="button"
            >
              {transitioning ? "Sending…" : "Send change request"}
            </button>
          </div>
        )}

        {workflowError && (
          <div className="error-banner workflow-error" role="alert">
            {workflowError}
          </div>
        )}

        <div className="workflow-history">
          <h3>Activity</h3>
          {history.length === 0 ? (
            <p className="workflow-empty">
              No status changes have been recorded for this campaign yet.
            </p>
          ) : (
            <ol className="timeline">
              {history.map((change) => (
                <li className="timeline-item" key={change.id}>
                  <span
                    className={`timeline-marker timeline-marker--${change.to_status}`}
                    aria-hidden="true"
                  />
                  <div className="timeline-entry">
                    <div className="timeline-title">
                      <strong>
                        {change.from_status
                          ? formatStatus(change.from_status)
                          : "Campaign created"}
                      </strong>
                      <span aria-hidden="true">→</span>
                      <span
                        className={`status-pill status-pill--${change.to_status}`}
                      >
                        {formatStatus(change.to_status)}
                      </span>
                    </div>
                    <p className="timeline-byline">
                      {change.changed_by_name} ·{" "}
                      {new Date(change.changed_at).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    {change.comment && (
                      <p className="timeline-comment">{change.comment}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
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
                ? canEdit
                  ? "Refine the strategy, creative direction and channel activations."
                  : "Review the submitted brief. Use the approval controls above to leave a decision."
                : user?.role === "head"
                  ? "The specialist has not prepared a brief for this campaign yet."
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
                <span aria-hidden="true">
                  {brief.generated_by_ai ? "✦" : "✎"}
                </span>{" "}
                {brief.generated_by_ai ? "AI generated" : "Manual brief"}
              </span>
              <span>
                {brief.generated_by_ai
                  ? brief.model ?? "BriefFlow AI"
                  : "Prepared by the campaign team"}
                {brief.generated_by_ai &&
                  brief.generation_ms !== null &&
                  ` · ${(brief.generation_ms / 1000).toFixed(1)}s`}
              </span>
            </div>
            <BriefEditor
              brief={brief}
              editable={canEdit}
              key={`${brief.id}-${JSON.stringify(brief.content_json)}`}
              onSaved={setBrief}
            />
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
