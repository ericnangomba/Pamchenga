export type Region =
  "Southern Africa" | "East Africa" | "Central Africa" | "West Africa";
export type ConsentUse =
  "record" | "store" | "share" | "backup" | "teach" | "commercial";
export interface ConsentRecord {
  version: 1 | 2;
  giver: string;
  role: "storyteller" | "authorized-representative";
  recordedAt: string;
  permissions: Record<ConsentUse, boolean>;
  notes?: string;
  attribution?: string;
  benefitConditions?: string;
  commercialAgreement?: {
    parties: string;
    agreedAt: string;
    terms: string;
  };
  licenseAuthorization?: {
    license: "CC BY-NC-SA 4.0";
    recordedAt: string;
    attestedBy: string;
  };
  migratedFromVersion?: 1;
}
export interface Story {
  id: string;
  title: string;
  storyteller: string;
  location: string;
  language: string;
  /** Optional self-described origin; never inferred from the language name. */
  sourceCountry?: "Malawi" | "Zambia" | "Other";
  speechVariety?: string;
  region: Region;
  license: "CC BY-NC-SA 4.0" | "Community Tribal Copyright";
  createdAt: string;
  duration: number;
  audio: Blob;
  audioSha256: string;
  transcript: string;
  ritualTags?: string[];
  consent?: ConsentRecord;
  consentHistory?: ConsentRecord[];
  ownCopyExports?: {
    requestedAt: string;
    recipient: string;
    status: "download-requested";
  }[];
  learning?: LearningCard;
  transcription?: TranscriptionResult;
  review?: TranscriptReview;
  translations?: StoryTranslation[];
}
export interface Segment {
  start: number;
  end: number;
  text: string;
}
export interface SyncJob {
  id: string;
  attempts: number;
  nextAttempt: number;
  status: "queued" | "synced";
}

export interface LearningCard {
  audience: string;
  objective: string;
  nativeProverb: string;
  meaning: string;
  discussionQuestion: string;
  activity: string;
  sessionsDelivered: number;
  classroomPermission: boolean;
  classroom?: ClassroomProfile;
}

export type WhisperModel = "large-v3" | "turbo";
export interface TranscriptionResult {
  id: string;
  model: WhisperModel;
  audioSha256: string;
  language: string;
  text: string;
  segments: Segment[];
  createdAt: string;
  reviewedAt?: string;
}
export interface TranscriptionJob {
  id: string;
  storyId: string;
  model: WhisperModel;
  language: string;
  prompt: string;
  status: "queued" | "running" | "completed" | "failed";
  attempts: number;
  nextAttempt: number;
  accepted: boolean;
  hosted?: boolean;
  needsAccess?: boolean;
  error?: string;
  createdAt: string;
}

export type ReviewerRole =
  "storyteller" | "authorized-representative" | "other-fluent-speaker";
export interface ReviewSegment {
  id: string;
  start: number;
  end: number;
  /** The machine draft for this span, kept for comparison. Never overwritten. */
  machineText?: string;
  text: string;
  confirmed: boolean;
  flags: { unsure: boolean; unclear: boolean; cultural: boolean };
  note?: string;
}
export interface ReviewSignoff {
  revision?: string;
  reviewer: string;
  role: ReviewerRole;
  confirmedAt: string;
  unclearCount: number;
  statement: string;
}
/** Human listen-and-correct record. A prototype: it records who checked, not that the text is correct. */
export interface TranscriptReview {
  version: 1;
  basedOn: "machine-draft" | "typed-by-reviewer";
  machineResultId?: string;
  segments: ReviewSegment[];
  updatedAt: string;
  signoff?: ReviewSignoff;
  editedSinceSignoff?: boolean;
}

/** A human-attested native transcript revision, not independently verified truth. */
export interface TranslationSource {
  audioSha256: string;
  language: string;
  sourceCountry?: Story["sourceCountry"];
  speechVariety?: string;
  signoff: ReviewSignoff;
  segments: {
    id: string;
    start: number;
    end: number;
    text: string;
    culturalNote: string;
  }[];
}
export interface StoryTranslation {
  id: string;
  revision: string;
  source: TranslationSource;
  language: string;
  translator: string;
  origin: "human-authored" | "imported-ai-draft";
  initialDraft: string;
  text: string;
  culturalContext: string;
  unresolved: boolean;
  updatedAt: string;
  review?: { reviewer: string; reviewedAt: string; statement: string };
}
export type ClassroomStage =
  | "P-Class"
  | "Lower primary (Standards 1–2)"
  | "Lower primary (Standards 3–4)"
  | "Early childhood (ages 3–5)"
  | "Lower primary (Grades 1–3)";
export type LearningArea =
  | "Oral Language Development"
  | "Chichewa"
  | "English"
  | "Arts"
  | "Literacy and Language (Zambian languages)"
  | "Literacy and Language (English)"
  | "Creative and Technology Studies";
export type ClassroomCountry = "Malawi" | "Zambia";
export interface ClassroomProfile {
  /** Omitted only on old cards written for the Malawi classroom profile. */
  country?: ClassroomCountry;
  stage: ClassroomStage;
  area: LearningArea;
  kind:
    | "Folktale"
    | "Proverb"
    | "Riddle"
    | "Oral performance"
    | "Other oral tradition";
  minutes: number;
  educator: string;
  suitable: boolean;
}
