"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  api,
  type Campaign,
  type CampaignCategory,
  type CampaignStatus,
  type User,
} from "@/lib/api";
import {
  formatBudget,
  formatCategory,
  formatDateRange,
  formatStatus,
} from "@/lib/format";

const categories: CampaignCategory[] = ["RAC", "BI", "TV", "Mobile"];
const statuses: CampaignStatus[] = [
  "draft",
  "on_review",
  "approved",
  "changes_requested",
];
const channels = [
  "Kaspi.kz",
  "Instagram",
  "TikTok",
  "YouTube",
  "Google Ads",
  "Yandex",
  "outdoor",
  "in-store POSM",
] as const;

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.campaigns(), api.me()])
      .then(([campaignList, currentUser]) => {
        if (!active) return;
        setCampaigns(campaignList);
        setUser(currentUser);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Could not load campaigns.",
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

  const filteredCampaigns = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return campaigns.filter((campaign) => {
      const matchesSearch =
        !normalizedSearch ||
        `${campaign.name} ${campaign.product}`
          .toLowerCase()
          .includes(normalizedSearch);
      const matchesStatus = !statusFilter || campaign.status === statusFilter;
      const matchesCategory =
        !categoryFilter || campaign.category === categoryFilter;
      const matchesChannel =
        !channelFilter ||
        campaign.channels.some((channel) => channel === channelFilter);
      const matchesMonth =
        !monthFilter || campaign.start_date.startsWith(monthFilter);
      return (
        matchesSearch &&
        matchesStatus &&
        matchesCategory &&
        matchesChannel &&
        matchesMonth
      );
    });
  }, [
    campaigns,
    categoryFilter,
    channelFilter,
    monthFilter,
    search,
    statusFilter,
  ]);
  const canCreate = user?.role === "specialist";

  return (
    <main className="page-content">
      <div className="page-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">Your workspace</p>
          <h1>Campaigns</h1>
          <p>
            Plan the work, bring the brief to life, keep every launch in view.
          </p>
        </div>
        {canCreate && (
          <div className="heading-actions">
            <Link className="primary-button" href="/campaigns/new">
              <span aria-hidden="true">＋</span>
              New campaign
            </Link>
          </div>
        )}
      </div>

      <section aria-label="Filter campaigns" className="filter-bar">
        <div className="filter-control filter-control--search">
          <label htmlFor="campaign-search">Search campaigns</label>
          <input
            id="campaign-search"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or product"
            type="search"
            value={search}
          />
        </div>
        <div className="filter-control">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-control">
          <label htmlFor="category-filter">Category</label>
          <select
            id="category-filter"
            onChange={(event) => setCategoryFilter(event.target.value)}
            value={categoryFilter}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {formatCategory(category)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-control">
          <label htmlFor="channel-filter">Channel</label>
          <select
            id="channel-filter"
            onChange={(event) => setChannelFilter(event.target.value)}
            value={channelFilter}
          >
            <option value="">All channels</option>
            {channels.map((channel) => (
              <option key={channel} value={channel}>
                {channel}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-control">
          <label htmlFor="month-filter">Launch month</label>
          <input
            id="month-filter"
            onChange={(event) => setMonthFilter(event.target.value)}
            type="month"
            value={monthFilter}
          />
        </div>
      </section>

      <div className="results-line" aria-live="polite">
        <span>
          {filteredCampaigns.length}{" "}
          {filteredCampaigns.length === 1 ? "campaign" : "campaigns"}
        </span>
        <span>Sorted by most recently created</span>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="page-loading">
          <span className="spinner" />
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="table-card empty-state">
          <div className="empty-state-mark" aria-hidden="true">
            ◇
          </div>
          <h2>
            {campaigns.length === 0
              ? "Start with your first campaign"
              : "No matching campaigns"}
          </h2>
          <p>
            {campaigns.length === 0
              ? "Create a campaign to start planning your next launch."
              : "Try adjusting or clearing a filter to see more campaigns."}
          </p>
          {campaigns.length === 0 && canCreate && (
            <Link className="primary-button" href="/campaigns/new">
              Create a campaign
            </Link>
          )}
        </div>
      ) : (
        <div className="table-card">
          <table className="campaign-table">
            <thead>
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col">Channels</th>
                <th scope="col">Budget</th>
                <th scope="col">Campaign dates</th>
                {canCreate && <th scope="col">Action</th>}
              </tr>
            </thead>
            <tbody>
              {filteredCampaigns.map((campaign) => (
                <tr key={campaign.id}>
                  <td>
                    <Link
                      className="campaign-name"
                      href={`/campaigns/${campaign.id}`}
                      title={campaign.name}
                    >
                      {campaign.name}
                    </Link>
                    <span className="campaign-product" title={campaign.product}>
                      {campaign.product}
                    </span>
                  </td>
                  <td>
                    <span className="category-tag">
                      {formatCategory(campaign.category)}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`status-pill status-pill--${campaign.status}`}
                    >
                      {formatStatus(campaign.status)}
                    </span>
                  </td>
                  <td>
                    <div className="channel-list">
                      {campaign.channels.slice(0, 2).map((channel) => (
                        <span className="channel-chip" key={channel}>
                          {channel}
                        </span>
                      ))}
                      {campaign.channels.length > 2 && (
                        <span
                          className="channel-chip"
                          title={campaign.channels.slice(2).join(", ")}
                        >
                          +{campaign.channels.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{formatBudget(campaign.budget_kzt)}</td>
                  <td>
                    {formatDateRange(campaign.start_date, campaign.end_date)}
                  </td>
                  {canCreate && (
                    <td>
                      <Link
                        className="table-action"
                        href={`/campaigns/${campaign.id}/edit`}
                      >
                        Edit
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
