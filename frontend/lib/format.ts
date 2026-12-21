import type { CampaignCategory, CampaignStatus } from "./api";

const categoryLabels: Record<CampaignCategory, string> = {
  RAC: "Air conditioners",
  BI: "Built-in",
  TV: "Televisions",
  Mobile: "Mobile",
};

const statusLabels: Record<CampaignStatus, string> = {
  draft: "Draft",
  on_review: "In review",
  approved: "Approved",
  changes_requested: "Changes requested",
};

export function formatCategory(category: CampaignCategory): string {
  return categoryLabels[category];
}

export function formatStatus(status: CampaignStatus): string {
  return statusLabels[status];
}

export function formatBudget(amount: number): string {
  return `${new Intl.NumberFormat("en-US").format(amount)} ₸`;
}

export function formatDateRange(start: string, end: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  });
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  return `${formatter.format(startDate)} – ${formatter.format(endDate)}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}
