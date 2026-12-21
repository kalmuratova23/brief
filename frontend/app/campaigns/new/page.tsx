import { CampaignForm } from "@/components/campaign-form";

export default function NewCampaignPage() {
  return (
    <main className="page-content">
      <div className="page-heading">
        <div className="page-heading-copy">
          <p className="page-kicker">Campaign setup · Step 1 of 1</p>
          <h1>Create a campaign</h1>
          <p>Start with the essentials. You can refine the brief as you go.</p>
        </div>
      </div>
      <div className="form-card">
        <CampaignForm mode="create" />
      </div>
    </main>
  );
}
