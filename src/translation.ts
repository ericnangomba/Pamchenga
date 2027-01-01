import type { Story, StoryTranslation, TranslationSource } from "./types";
import { blockers } from "./review";

export const TRANSLATION_ATTESTATION =
  "I am fluent in both languages, have independently compared this complete translation with the reviewed source and original recording, and checked the cultural meaning. No unresolved translation issues remain.";
export const nameKey = (s: string) =>
  s.trim().normalize("NFC").toLocaleLowerCase().replace(/\s+/g, " ");
export function reviewedSource(story: Story): TranslationSource | undefined {
  const r = story.review;
  if (!r?.signoff || !r.segments.length || blockers(r).length) return;
  return {
    audioSha256: story.audioSha256,
    language: story.language,
    ...(story.sourceCountry ? { sourceCountry: story.sourceCountry } : {}),
    ...(story.speechVariety ? { speechVariety: story.speechVariety } : {}),
    signoff: { ...r.signoff },
    segments: r.segments.map(({ id, start, end, text, note }) => ({
      id,
      start,
      end,
      text,
      culturalNote: note ?? "",
    })),
  };
}
export function sameSource(
  a: TranslationSource | undefined,
  b: TranslationSource | undefined,
) {
  return !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
}
export function translationStatus(
  story: Story,
  translation: StoryTranslation,
): "source-changed" | "draft" | "reviewed" {
  if (!sameSource(reviewedSource(story), translation.source))
    return "source-changed";
  return translation.review &&
    !translation.unresolved &&
    translation.text.trim() &&
    nameKey(translation.review.reviewer) &&
    nameKey(translation.review.reviewer) !== nameKey(translation.translator) &&
    translation.review.statement === TRANSLATION_ATTESTATION
    ? "reviewed"
    : "draft";
}
export function approvedTranslations(story: Story): StoryTranslation[] {
  return (story.translations ?? []).filter(
    (t) => translationStatus(story, t) === "reviewed",
  );
}
export type DraftInput = Pick<
  StoryTranslation,
  | "language"
  | "translator"
  | "origin"
  | "text"
  | "culturalContext"
  | "unresolved"
>;
export function saveDraft(
  story: Story,
  source: TranslationSource,
  input: DraftInput,
  previous?: StoryTranslation,
  now = new Date(),
): StoryTranslation {
  if (!sameSource(reviewedSource(story), source))
    throw Error(
      "The native transcript changed or is no longer confirmed. Reopen after the native review.",
    );
  const language = input.language.trim(),
    translator = input.translator.trim(),
    text = input.text.trim();
  if (
    !language ||
    language.length > 80 ||
    nameKey(language) === nameKey(story.language)
  )
    throw Error("Enter a different target language (up to 80 characters).");
  if (
    !translator ||
    translator.length > 120 ||
    !text ||
    text.length > 100000 ||
    input.culturalContext.length > 20000
  )
    throw Error(
      "Enter the translator, full translation (up to 100,000 characters), and any cultural context within the limits.",
    );
  if (input.origin !== "human-authored" && input.origin !== "imported-ai-draft")
    throw Error("Choose the draft's origin.");
  if (previous && nameKey(previous.translator) !== nameKey(translator))
    throw Error(
      "The original draft author stays with this translation. A reviewing speaker can still correct the text.",
    );
  if (
    previous &&
    (!sameSource(source, previous.source) ||
      nameKey(previous.language) !== nameKey(language))
  )
    throw Error("Start a new draft for a new source revision or language.");
  if (
    (story.translations ?? []).some(
      (t) =>
        t.id !== previous?.id &&
        sameSource(source, t.source) &&
        nameKey(t.language) === nameKey(language),
    )
  )
    throw Error(
      "A translation for this language and source already exists. Open that draft instead.",
    );
  return {
    id: previous?.id ?? crypto.randomUUID(),
    revision: crypto.randomUUID(),
    source,
    language,
    translator,
    origin: previous?.origin ?? input.origin,
    initialDraft: previous?.initialDraft ?? text,
    text,
    culturalContext: input.culturalContext.trim(),
    unresolved: input.unresolved,
    updatedAt: now.toISOString(),
    // Editing always requires a fresh independent review, even if the text was unchanged.
  };
}
export function confirmTranslation(
  story: Story,
  translation: StoryTranslation,
  reviewerName: string,
  attested: boolean,
  now = new Date(),
): StoryTranslation {
  if (!sameSource(reviewedSource(story), translation.source))
    throw Error(
      "The native transcript changed. Start a new translation draft after native review.",
    );
  const reviewer = reviewerName.trim();
  if (
    !reviewer ||
    reviewer.length > 120 ||
    nameKey(reviewer) === nameKey(translation.translator)
  )
    throw Error("Name a different bilingual reviewer, not the translator.");
  if (!attested || translation.unresolved || !translation.text.trim())
    throw Error(
      "Resolve the translation issues and confirm the independent review statement first.",
    );
  return {
    ...translation,
    revision: crypto.randomUUID(),
    updatedAt: now.toISOString(),
    review: {
      reviewer,
      reviewedAt: now.toISOString(),
      statement: TRANSLATION_ATTESTATION,
    },
  };
}
