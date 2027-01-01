import type { Story } from "./types";
/** Shared research-family code; do not substitute this for the storyteller's chosen label or pass it to Whisper. */
export function speechResearchFamily(language: string): "nya" | undefined {
  const name = language.trim().normalize("NFC").toLocaleLowerCase();
  return ["chichewa", "nyanja", "cinyanja", "chinyanja", "chewa"].includes(name)
    ? "nya"
    : undefined;
}
export function sourceDescription(
  s: Pick<Story, "language" | "sourceCountry" | "speechVariety">,
): string {
  return [
    s.language,
    s.sourceCountry && s.sourceCountry !== "Other" ? s.sourceCountry : "",
    s.speechVariety || "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function captureSpeechMetadata(
  form: FormData,
): Pick<Story, "sourceCountry" | "speechVariety"> {
  const country = String(form.get("sourceCountry") ?? "");
  if (country && !["Malawi", "Zambia", "Other"].includes(country))
    throw Error("Choose a valid country or leave it unspecified.");
  const variety = String(form.get("speechVariety") ?? "").trim();
  if (variety.length > 120)
    throw Error("Describe the spoken variety in up to 120 characters.");
  return {
    ...(country ? { sourceCountry: country as Story["sourceCountry"] } : {}),
    ...(variety ? { speechVariety: variety } : {}),
  };
}

/** Preserve the storyteller's own label within the Chichewa/Nyanja family. */
export const focusLanguages = [
  "Chichewa",
  "Nyanja",
  "Cinyanja",
  "Chinyanja",
  "Chewa",
] as const;
export function requireFocusLanguage(value: string) {
  if (!focusLanguages.some((x) => x === value))
    throw Error("Choose Chichewa or a Nyanja/Chewa language label.");
  return value;
}
export const isFocusStory = (story: Pick<Story, "language">) =>
  speechResearchFamily(story.language) === "nya";
export const focusLanguageOptions = () =>
  focusLanguages.map((x) => `<option>${x}</option>`).join("");
