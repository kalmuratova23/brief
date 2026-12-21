"use client";

import { useState, type FormEvent } from "react";

import { api, type Brief, type BriefContent } from "@/lib/api";

function cleanLines(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean);
}

export function BriefEditor({
  brief,
  onSaved,
  editable,
}: {
  brief: Brief;
  onSaved: (brief: Brief) => void;
  editable: boolean;
}) {
  const [content, setContent] = useState(brief.content_json);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateField<K extends keyof BriefContent>(
    key: K,
    value: BriefContent[K],
  ) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  function updateActivation(
    index: number,
    key: "idea" | "format",
    value: string,
  ) {
    updateField(
      "channel_activations",
      content.channel_activations.map((activation, currentIndex) =>
        currentIndex === index
          ? { ...activation, [key]: value }
          : activation,
      ),
    );
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const updatedContent: BriefContent = {
      ...content,
      campaign_summary: content.campaign_summary.trim(),
      audience_insight: content.audience_insight.trim(),
      key_message: content.key_message.trim(),
      creative_concept: content.creative_concept.trim(),
      creative_direction: content.creative_direction.trim(),
      call_to_action: content.call_to_action.trim(),
      tone_of_voice: cleanLines(content.tone_of_voice),
      success_metrics: cleanLines(content.success_metrics),
      mandatories: cleanLines(content.mandatories),
      channel_activations: content.channel_activations.map((activation) => ({
        ...activation,
        idea: activation.idea.trim(),
        format: activation.format.trim(),
      })),
    };

    const requiredText = [
      updatedContent.campaign_summary,
      updatedContent.audience_insight,
      updatedContent.key_message,
      updatedContent.creative_concept,
      updatedContent.creative_direction,
      updatedContent.call_to_action,
    ];

    if (
      requiredText.some((value) => !value) ||
      !updatedContent.tone_of_voice.length ||
      !updatedContent.success_metrics.length ||
      !updatedContent.mandatories.length ||
      !updatedContent.channel_activations.length ||
      updatedContent.channel_activations.some(
        (activation) => !activation.idea || !activation.format,
      )
    ) {
      setError(
        "Complete each text field and add at least one item to every list.",
      );
      return;
    }

    setSaving(true);
    try {
      const savedBrief = await api.updateBrief(
        brief.campaign_id,
        updatedContent,
      );
      setContent(savedBrief.content_json);
      onSaved(savedBrief);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save your brief.",
      );
    } finally {
      setSaving(false);
    }
  }

  const hasUnsavedChanges =
    JSON.stringify(content) !== JSON.stringify(brief.content_json);

  return (
    <form className="brief-editor" onSubmit={handleSave}>
      <fieldset className="brief-editor-fields" disabled={!editable}>
        <section className="brief-section">
          <div className="brief-section-heading">
            <span className="section-number">01</span>
            <div>
              <h2>Strategy</h2>
              <p>The context and audience thinking behind the campaign.</p>
            </div>
          </div>
          <div className="brief-field-grid">
            <div className="field field--full">
              <label htmlFor="brief-summary">Campaign summary</label>
              <textarea
                id="brief-summary"
                maxLength={2000}
                onChange={(event) =>
                  updateField("campaign_summary", event.target.value)
                }
                required
                value={content.campaign_summary}
              />
            </div>
            <div className="field field--full">
              <label htmlFor="brief-insight">Audience insight</label>
              <textarea
                id="brief-insight"
                maxLength={2000}
                onChange={(event) =>
                  updateField("audience_insight", event.target.value)
                }
                required
                value={content.audience_insight}
              />
            </div>
            <div className="field field--full">
              <label htmlFor="brief-message">Key message</label>
              <textarea
                id="brief-message"
                maxLength={1000}
                onChange={(event) =>
                  updateField("key_message", event.target.value)
                }
                required
                value={content.key_message}
              />
            </div>
          </div>
        </section>

        <section className="brief-section">
          <div className="brief-section-heading">
            <span className="section-number">02</span>
            <div>
              <h2>Creative direction</h2>
              <p>A concept and voice to keep the work consistent.</p>
            </div>
          </div>
          <div className="brief-field-grid">
            <div className="field">
              <label htmlFor="brief-concept">Creative concept</label>
              <textarea
                id="brief-concept"
                maxLength={2000}
                onChange={(event) =>
                  updateField("creative_concept", event.target.value)
                }
                required
                value={content.creative_concept}
              />
            </div>
            <div className="field">
              <label htmlFor="brief-direction">Visual direction</label>
              <textarea
                id="brief-direction"
                maxLength={2000}
                onChange={(event) =>
                  updateField("creative_direction", event.target.value)
                }
                required
                value={content.creative_direction}
              />
            </div>
            <div className="field">
              <label htmlFor="brief-tone">Tone of voice</label>
              <textarea
                id="brief-tone"
                onChange={(event) =>
                  updateField("tone_of_voice", event.target.value.split("\n"))
                }
                required
                value={content.tone_of_voice.join("\n")}
              />
              <span className="field-hint">One descriptor per line.</span>
            </div>
            <div className="field">
              <label htmlFor="brief-cta">Call to action</label>
              <textarea
                id="brief-cta"
                maxLength={500}
                onChange={(event) =>
                  updateField("call_to_action", event.target.value)
                }
                required
                value={content.call_to_action}
              />
            </div>
          </div>
        </section>

        <section className="brief-section">
          <div className="brief-section-heading">
            <span className="section-number">03</span>
            <div>
              <h2>Channel activations</h2>
              <p>Adapt the idea to each campaign channel.</p>
            </div>
          </div>
          <div className="brief-activations">
            {content.channel_activations.map((activation, index) => (
              <div className="brief-activation" key={activation.channel}>
                <div className="brief-activation-title">
                  <span className="channel-chip">{activation.channel}</span>
                </div>
                <div className="brief-field-grid">
                  <div className="field">
                    <label htmlFor={`activation-idea-${index}`}>
                      Activation idea
                    </label>
                    <textarea
                      id={`activation-idea-${index}`}
                      maxLength={1000}
                      onChange={(event) =>
                        updateActivation(index, "idea", event.target.value)
                      }
                      required
                      value={activation.idea}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`activation-format-${index}`}>
                      Recommended format
                    </label>
                    <input
                      id={`activation-format-${index}`}
                      maxLength={300}
                      onChange={(event) =>
                        updateActivation(index, "format", event.target.value)
                      }
                      required
                      value={activation.format}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="brief-section">
          <div className="brief-section-heading">
            <span className="section-number">04</span>
            <div>
              <h2>Measurement & notes</h2>
              <p>Keep success measures and details to confirm close at hand.</p>
            </div>
          </div>
          <div className="brief-field-grid">
            <div className="field">
              <label htmlFor="brief-metrics">Success metrics</label>
              <textarea
                id="brief-metrics"
                onChange={(event) =>
                  updateField("success_metrics", event.target.value.split("\n"))
                }
                required
                value={content.success_metrics.join("\n")}
              />
              <span className="field-hint">One metric per line.</span>
            </div>
            <div className="field">
              <label htmlFor="brief-mandatories">
                Mandatories & assumptions
              </label>
              <textarea
                id="brief-mandatories"
                onChange={(event) =>
                  updateField("mandatories", event.target.value.split("\n"))
                }
                required
                value={content.mandatories.join("\n")}
              />
              <span className="field-hint">One item per line.</span>
            </div>
          </div>
        </section>
      </fieldset>

      {editable && error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {editable ? (
        <footer className="form-footer">
          <span className="form-footer-note">
            {hasUnsavedChanges
              ? "You have unsaved changes."
              : "All changes saved."}
          </span>
          <button
            className="primary-button"
            disabled={saving || !hasUnsavedChanges}
            type="submit"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </footer>
      ) : (
        <p className="brief-readonly-note">
          This brief is read-only while you review the campaign.
        </p>
      )}
    </form>
  );
}
