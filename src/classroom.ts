import type { ClassroomProfile, Story } from "./types";
import { permitted, requirePermission } from "./consent";
import { approvedTranslations, reviewedSource } from "./translation";
import { exportLesson, validateLearningCard } from "./agents/learning";

export const classroomStages = [
  "P-Class",
  "Lower primary (Standards 1–2)",
  "Lower primary (Standards 3–4)",
] as const;
export const learningAreas = [
  "Oral Language Development",
  "Chichewa",
  "English",
  "Arts",
] as const;
export const heritageKinds = [
  "Folktale",
  "Proverb",
  "Riddle",
  "Oral performance",
  "Other oral tradition",
] as const;

export function validateClassroomProfile(profile: ClassroomProfile) {
  if (
    !classroomStages.includes(profile.stage) ||
    !learningAreas.includes(profile.area) ||
    !heritageKinds.includes(profile.kind)
  )
    throw Error("Choose a class stage, learning area and oral heritage type.");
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
    `Class: ${profile.stage}`,
    `Learning area: ${profile.area}`,
    `Oral heritage: ${profile.kind}`,
    `Duration: ${profile.minutes} minutes`,
    `Suitability reviewed by ${profile.educator} (local attestation).`,
    "Proposed curriculum fit; not Ministry or MIE approved.",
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
