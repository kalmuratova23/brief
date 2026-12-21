"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { api, type Campaign } from "@/lib/api";
import { formatCategory, formatStatus } from "@/lib/format";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthStart(date: Date, offset: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

export default function CalendarPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [month, setMonth] = useState(() => monthStart(new Date(), 0));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .campaigns()
      .then((result) => {
        if (active) setCampaigns(result);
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

  const days = useMemo(() => {
    const first = monthStart(month, 0);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  const monthLabel = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <main className="page-content">
      <div className="page-heading calendar-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">Content plan</p>
          <h1>Campaign calendar</h1>
          <p>See how campaign dates line up across your channels.</p>
        </div>
        <div className="calendar-controls">
          <button
            aria-label="Previous month"
            className="calendar-nav-button"
            onClick={() => setMonth((current) => monthStart(current, -1))}
            type="button"
          >
            ←
          </button>
          <strong>{monthLabel}</strong>
          <button
            aria-label="Next month"
            className="calendar-nav-button"
            onClick={() => setMonth((current) => monthStart(current, 1))}
            type="button"
          >
            →
          </button>
          <button
            className="secondary-button calendar-today"
            onClick={() => setMonth(monthStart(new Date(), 0))}
            type="button"
          >
            Today
          </button>
        </div>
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
      ) : (
        <section className="calendar-card" aria-label={`${monthLabel} campaign calendar`}>
          <div className="calendar-weekdays">
            {weekdays.map((weekday) => (
              <div key={weekday}>{weekday}</div>
            ))}
          </div>
          <div className="calendar-grid">
            {days.map((day) => {
              const dateKey = toDateKey(day);
              const dayCampaigns = campaigns.filter(
                (campaign) =>
                  campaign.start_date <= dateKey &&
                  campaign.end_date >= dateKey,
              );
              const isCurrentMonth = day.getMonth() === month.getMonth();
              const isToday = dateKey === toDateKey(new Date());
              return (
                <div
                  className={`calendar-day ${isCurrentMonth ? "" : "calendar-day--outside"} ${isToday ? "calendar-day--today" : ""}`}
                  key={dateKey}
                >
                  <span className="calendar-day-number">{day.getDate()}</span>
                  <div className="calendar-events">
                    {dayCampaigns.slice(0, 3).map((campaign) => (
                      <Link
                        className={`calendar-event calendar-event--${campaign.status}`}
                        href={`/campaigns/${campaign.id}`}
                        key={campaign.id}
                        title={`${campaign.name} · ${formatCategory(campaign.category)} · ${formatStatus(campaign.status)}`}
                      >
                        <span className="calendar-event-dot" aria-hidden="true" />
                        <span>{campaign.name}</span>
                      </Link>
                    ))}
                    {dayCampaigns.length > 3 && (
                      <span className="calendar-more">
                        +{dayCampaigns.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <div className="calendar-footnote">
        Campaigns appear on every day between their start and end dates.
      </div>
    </main>
  );
}
