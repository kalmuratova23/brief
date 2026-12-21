"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  api,
  type Campaign,
  type CampaignCategory,
  type CampaignChannel,
  type CampaignPayload,
} from "@/lib/api";
import { formatCategory } from "@/lib/format";

const categories: CampaignCategory[] = ["RAC", "BI", "TV", "Mobile"];
const channels: CampaignChannel[] = [
  "Kaspi.kz",
  "Instagram",
  "TikTok",
  "YouTube",
  "Google Ads",
  "Yandex",
  "outdoor",
  "in-store POSM",
];

function localDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function initialValues(campaign?: Campaign): CampaignPayload {
  return (
    campaign ?? {
      name: "",
      product: "",
      category: "RAC",
      objective: "",
      audience: "",
      channels: [],
      budget_kzt: 0,
      start_date: localDate(),
      end_date: localDate(30),
      kpis: [""],
      notes: null,
    }
  );
}

export function CampaignForm({
  campaign,
  mode,
}: {
  campaign?: Campaign;
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const [values, setValues] = useState<CampaignPayload>(() =>
    initialValues(campaign),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateField<K extends keyof CampaignPayload>(
    key: K,
    value: CampaignPayload[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleChannel(channel: CampaignChannel) {
    updateField(
      "channels",
      values.channels.includes(channel)
        ? values.channels.filter((item) => item !== channel)
        : [...values.channels, channel],
    );
  }

  function updateKpi(index: number, value: string) {
    updateField(
      "kpis",
      values.kpis.map((item, currentIndex) =>
        currentIndex === index ? value : item,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (
      !values.name.trim() ||
      !values.product.trim() ||
      !values.objective.trim() ||
      !values.audience.trim()
    ) {
      setError("Complete the campaign name, product, objective and audience.");
      return;
    }
    if (values.channels.length === 0) {
      setError("Select at least one campaign channel.");
      return;
    }
    const kpis = values.kpis.map((kpi) => kpi.trim()).filter(Boolean);
    if (kpis.length === 0) {
      setError("Add at least one campaign KPI.");
      return;
    }
    if (values.end_date < values.start_date) {
      setError("End date must be on or after the start date.");
      return;
    }

    const payload: CampaignPayload = {
      ...values,
      name: values.name.trim(),
      product: values.product.trim(),
      objective: values.objective.trim(),
      audience: values.audience.trim(),
      budget_kzt: Number(values.budget_kzt),
      kpis,
      notes: values.notes?.trim() || null,
    };

    setSaving(true);
    try {
      if (mode === "edit" && campaign) {
        await api.updateCampaign(campaign.id, payload);
      } else {
        await api.createCampaign(payload);
      }
      router.push("/campaigns");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save this campaign.",
      );
      setSaving(false);
    }
  }

  return (
    <form className="campaign-form" onSubmit={handleSubmit}>
      <section className="form-section">
        <div className="form-section-heading">
          <span className="section-number">01</span>
          <div>
            <h2>Campaign basics</h2>
            <p>Give the campaign a name and a clear direction.</p>
          </div>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="name">Campaign name</label>
            <input
              id="name"
              maxLength={200}
              onChange={(event) => updateField("name", event.target.value)}
              placeholder="e.g. Summer Cool Home"
              required
              value={values.name}
            />
          </div>
          <div className="field">
            <label htmlFor="product">Product</label>
            <input
              id="product"
              maxLength={200}
              onChange={(event) => updateField("product", event.target.value)}
              placeholder="Product or product line"
              required
              value={values.product}
            />
          </div>
          <div className="field">
            <label htmlFor="category">Product category</label>
            <select
              id="category"
              onChange={(event) => {
                const category = categories.find(
                  (item) => item === event.target.value,
                );
                if (category) updateField("category", category);
              }}
              value={values.category}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {formatCategory(category)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="budget">Budget (KZT)</label>
            <input
              id="budget"
              min="0"
              onChange={(event) =>
                updateField("budget_kzt", Number(event.target.value))
              }
              placeholder="0"
              required
              type="number"
              value={values.budget_kzt}
            />
          </div>
          <div className="field field--full">
            <label htmlFor="objective">Campaign objective</label>
            <textarea
              id="objective"
              maxLength={2000}
              onChange={(event) => updateField("objective", event.target.value)}
              placeholder="What should this campaign achieve?"
              required
              value={values.objective}
            />
          </div>
          <div className="field field--full">
            <label htmlFor="audience">Target audience</label>
            <textarea
              id="audience"
              maxLength={2000}
              onChange={(event) => updateField("audience", event.target.value)}
              placeholder="Who are we speaking to?"
              required
              value={values.audience}
            />
          </div>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <span className="section-number">02</span>
          <div>
            <h2>Channels & timing</h2>
            <p>Choose where the campaign will run and when it launches.</p>
          </div>
        </div>
        <div className="form-grid">
          <div className="field field--full">
            <span className="field-label">Campaign channels</span>
            <div className="channel-options">
              {channels.map((channel) => (
                <label className="channel-option" key={channel}>
                  <input
                    checked={values.channels.includes(channel)}
                    onChange={() => toggleChannel(channel)}
                    type="checkbox"
                  />
                  {channel}
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="start-date">Start date</label>
            <input
              id="start-date"
              onChange={(event) => updateField("start_date", event.target.value)}
              required
              type="date"
              value={values.start_date}
            />
          </div>
          <div className="field">
            <label htmlFor="end-date">End date</label>
            <input
              id="end-date"
              min={values.start_date}
              onChange={(event) => updateField("end_date", event.target.value)}
              required
              type="date"
              value={values.end_date}
            />
          </div>
        </div>
      </section>

      <section className="form-section">
        <div className="form-section-heading">
          <span className="section-number">03</span>
          <div>
            <h2>Success measures</h2>
            <p>Set the outcomes your team will use to measure the campaign.</p>
          </div>
        </div>
        <div className="field">
          <span className="field-label">Key performance indicators</span>
          <div className="kpi-list">
            {values.kpis.map((kpi, index) => (
              <div className="kpi-row" key={`kpi-${index}`}>
                <input
                  aria-label={`KPI ${index + 1}`}
                  onChange={(event) => updateKpi(index, event.target.value)}
                  placeholder="e.g. Online sales"
                  value={kpi}
                />
                {values.kpis.length > 1 && (
                  <button
                    aria-label={`Remove KPI ${index + 1}`}
                    className="remove-kpi"
                    onClick={() =>
                      updateField(
                        "kpis",
                        values.kpis.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                    type="button"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            className="text-button"
            onClick={() => updateField("kpis", [...values.kpis, ""])}
            type="button"
          >
            + Add another KPI
          </button>
        </div>
        <div className="field">
          <label htmlFor="notes">
            Additional notes <span>(optional)</span>
          </label>
          <textarea
            id="notes"
            maxLength={4000}
            onChange={(event) => updateField("notes", event.target.value)}
            placeholder="Anything else the team should know?"
            value={values.notes ?? ""}
          />
        </div>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <footer className="form-footer">
        <span className="form-footer-note">
          You can edit campaign details later.
        </span>
        <div className="form-footer-actions">
          <Link className="secondary-button" href="/campaigns">
            Cancel
          </Link>
          <button className="primary-button" disabled={saving} type="submit">
            {saving
              ? "Saving…"
              : mode === "create"
                ? "Create campaign"
                : "Save changes"}
          </button>
        </div>
      </footer>
    </form>
  );
}
