"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CampaignForm } from "@/components/campaign-form";
import { ApiError, api, type Campaign } from "@/lib/api";

export default function EditCampaignPage() {
  const params = useParams<{ id: string }>();
  const campaignId = Number(params.id);
  const invalidId = !Number.isInteger(campaignId) || campaignId < 1;
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (invalidId) return;

    api
      .campaign(campaignId)
      .then((result) => {
        if (active) setCampaign(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof ApiError && cause.status === 404
              ? "That campaign could not be found."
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

  return (
    <main className="page-content">
      <div className="page-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">Campaign setup · Edit details</p>
          <h1>Edit campaign</h1>
          <p>Keep the campaign plan current as your team aligns.</p>
        </div>
      </div>
      {invalidId ? (
        <div className="empty-state table-card">
          <h2>Campaign unavailable</h2>
          <p>That campaign could not be found.</p>
          <Link className="secondary-button" href="/campaigns">
            Back to campaigns
          </Link>
        </div>
      ) : loading ? (
        <div className="page-loading">
          <span className="spinner" />
        </div>
      ) : campaign ? (
        <div className="form-card">
          <CampaignForm campaign={campaign} mode="edit" />
        </div>
      ) : (
        <div className="empty-state table-card">
          <h2>Campaign unavailable</h2>
          <p>{error ?? "This campaign could not be loaded."}</p>
          <Link className="secondary-button" href="/campaigns">
            Back to campaigns
          </Link>
        </div>
      )}
    </main>
  );
}
