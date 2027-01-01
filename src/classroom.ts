import type {
  ClassroomCountry,
  ClassroomStage,
  LearningArea,
  ClassroomProfile,
  Story,
} from "./types";
import { permitted, requirePermission } from "./consent";
import { approvedTranslations, reviewedSource } from "./translation";
import { exportLesson, validateLearningCard } from "./agents/learning";
import { sourceDescription } from "./languages";

export const classroomCountries = ["Malawi", "Zambia"] as const;
const malawiStages = [
  "P-Class",
  "Lower primary (Standards 1–2)",
  "Lower primary (Standards 3–4)",
] as const;
const zambiaStages = [
  "Early childhood (ages 3–5)",
  "Lower primary (Grades 1–3)",
] as const;
const malawiAreas = [
  "Oral Language Development",
  "Chichewa",
  "English",
  "Arts",
] as const;
const zambiaAreas = [
  "Literacy and Language (Zambian languages)",
  "Literacy and Language (English)",
  "Creative and Technology Studies",
] as const;
// An omitted country means an existing Malawi-profile card, not the recording's origin.
export const classroomCountry = (profile: ClassroomProfile): ClassroomCountry =>
  profile.country ?? "Malawi";
export function classroomStagesFor(
  country: ClassroomCountry,
): readonly ClassroomStage[] {
  return country === "Zambia" ? zambiaStages : malawiStages;
}
export function learningAreasFor(
  country: ClassroomCountry,
): readonly LearningArea[] {
  return country === "Zambia" ? zambiaAreas : malawiAreas;
}
export const classroomStages = [...malawiStages, ...zambiaStages];
export const learningAreas = [...malawiAreas, ...zambiaAreas];
export const heritageKinds = [
  "Folktale",
  "Proverb",
  "Riddle",
  "Oral performance",
  "Other oral tradition",
] as const;

export function validateClassroomProfile(profile: ClassroomProfile) {
  if (
    !classroomCountries.includes(classroomCountry(profile)) ||
    !classroomStagesFor(classroomCountry(profile)).includes(profile.stage) ||
    !learningAreasFor(classroomCountry(profile)).includes(profile.area) ||
    !heritageKinds.includes(profile.kind)
  )
    throw Error(
      "Choose a class stage and learning area for the selected country, plus oral heritage type.",
    );
  if (
    !Number.isInteger(profile.minutes) ||
    profile.minutes < 1 ||
    profile.minutes > 120 ||
    !profile.educator.trim() ||
    profile.educator.length > 120
  )
    throw Error("Add the educator's name and lesson length (1–120 minutes).");
}
export function classroomReady(story: Story): boolean {
  if (
    !permitted(story, "teach") ||
    !story.learning?.classroomPermission ||
    !story.learning.classroom?.suitable
  )
    return false;
  try {
    validateLearningCard(story.learning);
    validateClassroomProfile(story.learning.classroom);
    return true;
  } catch {
    return false;
  }
}
export function requireClassroomReady(story: Story) {
  requirePermission(story, "teach");
  if (!classroomReady(story))
    throw Error(
      "A current classroom permission, complete lesson card and educator suitability review are required.",
    );
}
/** No draft text or teaching permission inference. Translation only when explicitly selected and current. */
export function exportClassroomHandout(story: Story, translationId?: string) {
  requireClassroomReady(story);
  const profile = story.learning!.classroom!;
  const source = reviewedSource(story);
  const translation = translationId
    ? approvedTranslations(story).find((t) => t.id === translationId)
    : undefined;
  if (translationId && !translation)
    throw Error(
      "The selected translation is no longer reviewed against the current native transcript.",
    );
  return [
    exportLesson(story),
    "",
    "## Classroom preparation",
    `Education profile: ${classroomCountry(profile)}`,
    `Original voice: ${sourceDescription(story)}`,
    `Class: ${profile.stage}`,
    `Learning area: ${profile.area}`,
    `Oral heritage: ${profile.kind}`,
    `Duration: ${profile.minutes} minutes`,
    `Suitability reviewed by ${profile.educator} (local attestation).`,
    "Proposed supplementary curriculum fit; not approved by either education authority.",
    "",
    "## Story circle",
    "Gather learners and introduce the storyteller. Listen to the unchanged voice. Discuss, retell or perform the teacher's activity. Observe participation without requiring individual pupil data.",
    ...(translation && source
      ? [
          "",
          `## Reviewed translation · ${translation.language}`,
          `Draft author: ${translation.translator}. Independently checked by ${translation.review!.reviewer} (local attestation). Original-language text checked by ${source.signoff.reviewer}.`,
          translation.text,
          "",
          `Cultural context: ${translation.culturalContext || "None supplied."}`,
        ]
      : []),
    "",
    "Use this handout only within the recorded classroom rights. It does not grant wider redistribution rights.",
    `Community conditions: ${story.consent?.notes?.trim() || "None recorded."}`,
  ].join("\n");
}
