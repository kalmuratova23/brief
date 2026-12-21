export type UserRole = "specialist" | "head";
export type CampaignCategory = "RAC" | "BI" | "TV" | "Mobile";
export type CampaignStatus =
  | "draft"
  | "on_review"
  | "approved"
  | "changes_requested";
export type CampaignChannel =
  | "Kaspi.kz"
  | "Instagram"
  | "TikTok"
  | "YouTube"
  | "Google Ads"
  | "Yandex"
  | "outdoor"
  | "in-store POSM";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export interface CampaignPayload {
  name: string;
  product: string;
  category: CampaignCategory;
  objective: string;
  audience: string;
  channels: CampaignChannel[];
  budget_kzt: number;
  start_date: string;
  end_date: string;
  kpis: string[];
  notes: string | null;
}

export interface Campaign extends CampaignPayload {
  id: number;
  status: CampaignStatus;
  created_by: number;
  created_at: string;
  updated_at: string;
}

export interface ChannelActivation {
  channel: CampaignChannel;
  idea: string;
  format: string;
}

export interface BriefContent {
  campaign_summary: string;
  audience_insight: string;
  key_message: string;
  creative_concept: string;
  creative_direction: string;
  tone_of_voice: string[];
  channel_activations: ChannelActivation[];
  call_to_action: string;
  success_metrics: string[];
  mandatories: string[];
}

export interface Brief {
  id: number;
  campaign_id: number;
  content_json: BriefContent;
  generated_by_ai: boolean;
  model: string | null;
  generation_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface StatusChange {
  id: number;
  campaign_id: number;
  from_status: CampaignStatus | null;
  to_status: CampaignStatus;
  comment: string | null;
  changed_by: number;
  changed_by_name: string;
  changed_at: string;
}

export interface DashboardSummary {
  campaigns_by_status: Record<CampaignStatus, number>;
  budget_by_category: Record<CampaignCategory, number>;
  upcoming_launches: Campaign[];
  briefs_generated: number;
  estimated_time_saved_minutes: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function messageFromBody(body: unknown, fallback: string): string {
  if (typeof body !== "object" || body === null || !("detail" in body)) {
    return fallback;
  }

  const detail = body.detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        typeof item === "object" &&
        item !== null &&
        "msg" in item &&
        typeof item.msg === "string"
          ? item.msg
          : "Please check the form and try again.",
      )
      .join(" ");
  }
  return fallback;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      credentials: "include",
      cache: "no-store",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(
      "Could not reach the server. Check that the backend is running and try again.",
      0,
    );
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const fallback =
      response.status >= 500
        ? "The server could not complete this request. Please try again."
        : "The request could not be completed.";
    throw new ApiError(messageFromBody(body, fallback), response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),
  campaigns: () => request<Campaign[]>("/campaigns"),
  campaign: (id: number) => request<Campaign>(`/campaigns/${id}`),
  brief: (id: number) => request<Brief | null>(`/campaigns/${id}/brief`),
  generateBrief: (id: number) =>
    request<Brief>(`/campaigns/${id}/brief`, { method: "POST" }),
  updateBrief: (id: number, content: BriefContent) =>
    request<Brief>(`/campaigns/${id}/brief`, {
      method: "PUT",
      body: JSON.stringify({ content_json: content }),
    }),
  statusHistory: (id: number) =>
    request<StatusChange[]>(`/campaigns/${id}/history`),
  transitionCampaign: (
    id: number,
    toStatus: CampaignStatus,
    comment: string | null = null,
  ) =>
    request<Campaign>(`/campaigns/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ to_status: toStatus, comment }),
    }),
  dashboard: () => request<DashboardSummary>("/dashboard"),
  createCampaign: (campaign: CampaignPayload) =>
    request<Campaign>("/campaigns", {
      method: "POST",
      body: JSON.stringify(campaign),
    }),
  updateCampaign: (id: number, campaign: CampaignPayload) =>
    request<Campaign>(`/campaigns/${id}`, {
      method: "PATCH",
      body: JSON.stringify(campaign),
    }),
};
