import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approvedTranslations,
  confirmTranslation,
  reviewedSource,
  saveDraft,
  translationStatus,
} from "../src/translation";
import { classroomReady, exportClassroomHandout } from "../src/classroom";
import { signOff, startReview, updateSegment } from "../src/review";
import {
  saveStory,
  getStories,
  saveTranslationDraft,
  reviewTranslation,
  updateStoryMetadata,
  saveLearningCard,
  saveTranscriptReview,
} from "../src/storage";
import { sharedTranslation } from "../src/story-exports";
import { hashAudio } from "../src/agents/provenance-agent";
import type { Story, LearningCard } from "../src/types";
const now = new Date("2027-01-01T12:00:00Z");
const learner: LearningCard = {
  audience: "P-Class learners",
  objective: "Retell a story",
  nativeProverb: "",
  meaning: "",
  discussionQuestion: "What happened?",
  activity: "Draw a scene",
  sessionsDelivered: 0,
  classroomPermission: true,
  classroom: {
    stage: "P-Class",
    area: "Oral Language Development",
    kind: "Folktale",
    minutes: 15,
    educator: "Test Teacher",
    suitable: true,
  },
};
const story = (id = "test"): Story => ({
  id,
  title: "Synthetic voice",
  storyteller: "Test Teller",
  location: "Test",
  language: "Chichewa",
  region: "Southern Africa",
  license: "Community Tribal Copyright",
  createdAt: now.toISOString(),
  duration: 4,
  audio: new Blob([Uint8Array.from([1, 2, 3])], { type: "audio/wav" }),
  audioSha256: "fixture",
  transcript: "Private notes",
  learning: structuredClone(learner),
  consent: {
    version: 2,
    giver: "Test Teller",
    role: "storyteller",
    recordedAt: now.toISOString(),
    permissions: {
      record: true,
      store: true,
      teach: true,
      share: false,
      backup: false,
      commercial: false,
    },
  },
});
function reviewed(s: Story) {
  let r = startReview(s, now);
  r = updateSegment(
    r,
    r.segments[0].id,
    { text: "Synthetic native text", confirmed: true },
    now,
  );
  return { ...s, review: signOff(r, "Test Teller", "storyteller", true, now) };
}
const input = {
  language: "English",
  translator: "Author",
  origin: "human-authored" as const,
  text: "Synthetic translation",
  culturalContext: "Synthetic explanation",
  unresolved: false,
};
test("audio-only lessons need classroom permission and complete teacher suitability, not machine transcription", () => {
  const s = story();
  assert.equal(classroomReady(s), true);
  assert.match(exportClassroomHandout(s), /P-Class/);
  assert.doesNotMatch(exportClassroomHandout(s), /Private notes/);
  assert.equal(classroomReady({ ...s, consent: undefined }), false);
  assert.equal(
    classroomReady({
      ...s,
      learning: { ...learner, classroomPermission: false },
    }),
    false,
  );
  assert.equal(
    classroomReady({
      ...s,
      learning: {
        ...learner,
        classroom: { ...learner.classroom!, suitable: false },
      },
    }),
    false,
  );
  assert.equal(
    classroomReady({ ...s, learning: { ...learner, classroom: undefined } }),
    false,
  );
  assert.throws(
    () => exportClassroomHandout({ ...s, consent: undefined }),
    /permission/i,
  );
});
test("translation needs current confirmed native source, distinct bilingual review and resolved text", () => {
  const s = reviewed(story());
  const source = reviewedSource(s)!;
  assert.equal(reviewedSource(story()), undefined);
  assert.throws(() => saveDraft(story(), source, input), /native transcript/i);
  const d = saveDraft(s, source, input);
  assert.equal(translationStatus(s, d), "draft");
  assert.throws(() => confirmTranslation(s, d, " AUTHOR ", true), /different/);
  assert.throws(() => confirmTranslation(s, d, "Reviewer", false), /confirm/);
  assert.throws(
    () => confirmTranslation(s, { ...d, unresolved: true }, "Reviewer", true),
    /Resolve/,
  );
  const checked = confirmTranslation(s, d, "Reviewer", true);
  const withTranslation = { ...s, translations: [checked] };
  assert.equal(approvedTranslations(withTranslation).length, 1);
  assert.throws(
    () => sharedTranslation(withTranslation, checked.id),
    /permission for share/,
  );
  const shareable = {
    ...withTranslation,
    consent: {
      ...withTranslation.consent!,
      permissions: { ...withTranslation.consent!.permissions, share: true },
    },
  };
  assert.match(
    sharedTranslation(shareable, checked.id),
    /Synthetic translation/,
  );
  assert.match(
    exportClassroomHandout(withTranslation, checked.id),
    /Synthetic translation/,
  );
  assert.doesNotMatch(
    exportClassroomHandout(withTranslation),
    /Synthetic translation/,
  );
  const edited = saveDraft(
    withTranslation,
    source,
    { ...input, text: "Corrected translation" },
    checked,
  );
  assert.equal(edited.review, undefined);
  assert.equal(edited.initialDraft, input.text);
  assert.equal(translationStatus(s, edited), "draft");
  assert.throws(
    () => exportClassroomHandout({ ...s, translations: [edited] }, edited.id),
    /no longer reviewed/,
  );
  const revised = {
    ...withTranslation,
    review: updateSegment(s.review!, s.review!.segments[0].id, {
      text: "Changed source",
    }),
  };
  assert.equal(translationStatus(revised, checked), "source-changed");
  assert.equal(approvedTranslations(revised).length, 0);
  const reconfirmed = reviewed({ ...revised, review: undefined });
  assert.equal(translationStatus(reconfirmed, checked), "source-changed");
});
test("same-language duplicates refused; different targets remain separate", () => {
  const s = reviewed(story());
  const source = reviewedSource(s)!;
  const d = saveDraft(s, source, input);
  assert.throws(
    () =>
      saveDraft({ ...s, translations: [d] }, source, {
        ...input,
        language: " english ",
      }),
    /already exists/,
  );
  assert.throws(
    () => saveDraft(s, source, { ...input, language: "Chichewa" }),
    /different target/,
  );
  assert.doesNotThrow(() =>
    saveDraft({ ...s, translations: [d] }, source, {
      ...input,
      language: "Kiswahili",
    }),
  );
});
test("IndexedDB merge preserves original bytes and unrelated fields; stale approval and learning edits rejected", async () => {
  const s = reviewed(story("storage"));
  s.audioSha256 = await hashAudio(s.audio);
  await saveStory(s);
  const source = reviewedSource(s)!;
  const first = await saveTranslationDraft(s.id, source, input);
  const original = first.translations![0];
  const updated = await saveTranslationDraft(
    s.id,
    source,
    { ...input, text: "Edited" },
    original,
  );
  await assert.rejects(
    reviewTranslation(s.id, original, "Reviewer", true),
    /another window/,
  );
  const second = await reviewTranslation(
    s.id,
    updated.translations![0],
    "Reviewer",
    true,
  );
  assert.equal(approvedTranslations(second).length, 1);
  assert.equal(await hashAudio(second.audio), s.audioSha256);
  assert.equal(second.transcript, s.transcript);
  assert.deepEqual(second.learning, s.learning);
  await saveLearningCard(
    s.id,
    { ...learner, objective: "New objective" },
    s.learning,
  );
  await assert.rejects(
    saveLearningCard(s.id, learner, s.learning),
    /another window/,
  );
  await updateStoryMetadata(s.id, {
    review: updateSegment(s.review!, s.review!.segments[0].id, {
      text: "Changed",
    }),
  });
  await assert.rejects(
    reviewTranslation(s.id, second.translations![0], "Another reviewer", true),
    /native transcript changed/i,
  );
  const current = (await getStories()).find((x) => x.id === s.id)!;
  assert.equal(approvedTranslations(current).length, 0);
  assert.equal(current.translations![0].text, "Edited");
  assert.equal(await hashAudio(current.audio), s.audioSha256);
  assert.equal(current.learning!.objective, "New objective");
});

test("native-review concurrency rejects a stale overwrite", async () => {
  const s = reviewed(story("native-conflict"));
  await saveStory(s);
  const newer = updateSegment(s.review!, s.review!.segments[0].id, {
    text: "Updated by another window",
  });
  await saveTranscriptReview(s.id, newer, s.review);
  await assert.rejects(
    saveTranscriptReview(s.id, s.review!, s.review),
    /another window/,
  );
  const latest = (await getStories()).find((x) => x.id === s.id)!;
  assert.equal(latest.review!.segments[0].text, "Updated by another window");
  assert.equal(latest.review!.signoff, undefined);
});
