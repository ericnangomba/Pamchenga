import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classroomCountry,
  classroomReady,
  classroomStagesFor,
  learningAreasFor,
  validateClassroomProfile,
  exportClassroomHandout,
} from "../src/classroom";
import {
  captureSpeechMetadata,
  sourceDescription,
  speechResearchFamily,
} from "../src/languages";
import { createManifest } from "../src/agents/provenance-agent";
import {
  reviewedSource,
  saveDraft,
  confirmTranslation,
  approvedTranslations,
} from "../src/translation";
import { startReview, updateSegment, signOff } from "../src/review";
import type { Story, ClassroomProfile } from "../src/types";
const mw: ClassroomProfile = {
  stage: "P-Class",
  area: "Chichewa",
  kind: "Folktale",
  minutes: 15,
  educator: "Teacher fixture",
  suitable: true,
};
const zm: ClassroomProfile = {
  country: "Zambia",
  stage: "Early childhood (ages 3–5)",
  area: "Literacy and Language (Zambian languages)",
  kind: "Folktale",
  minutes: 15,
  educator: "Teacher fixture",
  suitable: true,
};
function s(profile: ClassroomProfile): Story {
  return {
    id: "fixture",
    title: "Synthetic",
    storyteller: "Teller fixture",
    language: "Cinyanja",
    sourceCountry: "Zambia",
    speechVariety: "Self-described variety",
    region: "Southern Africa",
    location: "Test location",
    license: "Community Tribal Copyright",
    createdAt: "2027-01-01T00:00:00Z",
    duration: 4,
    audio: new Blob(["synthetic"]),
    audioSha256: "fixture",
    transcript: "",
    consent: {
      version: 2,
      giver: "Teller fixture",
      role: "storyteller",
      recordedAt: "2027-01-01T00:00:00Z",
      permissions: {
        record: true,
        store: true,
        teach: true,
        share: false,
        backup: false,
        commercial: false,
      },
    },
    learning: {
      audience: "Test",
      objective: "Retell",
      nativeProverb: "",
      meaning: "",
      discussionQuestion: "What was heard?",
      activity: "Draw",
      sessionsDelivered: 0,
      classroomPermission: true,
      classroom: profile,
    },
  };
}
test("distinct speaker labels, shared research family, optional self-described origin", () => {
  for (const l of ["Chichewa", "Nyanja", "Cinyanja", "Chinyanja", "Chewa"])
    assert.equal(speechResearchFamily(l), "nya");
  assert.equal(speechResearchFamily("Bemba"), undefined);
  assert.equal(speechResearchFamily("Nyanja dialect"), undefined);
  const f = new FormData();
  f.set("sourceCountry", "Zambia");
  f.set("speechVariety", "  Self-described variety  ");
  assert.deepEqual(captureSpeechMetadata(f), {
    sourceCountry: "Zambia",
    speechVariety: "Self-described variety",
  });
  assert.deepEqual(captureSpeechMetadata(new FormData()), {});
  f.set("sourceCountry", "invalid");
  assert.throws(() => captureSpeechMetadata(f), /country/);
  const a = s(zm);
  assert.equal(
    sourceDescription(a),
    "Cinyanja · Zambia · Self-described variety",
  );
  const p = createManifest(a) as Record<string, unknown>;
  assert.equal(p.inLanguage, "Cinyanja");
  assert.equal(p["pam:sourceCountry"], "Zambia");
  assert.equal(p["pam:speechVariety"], "Self-described variety");
});
test("country-specific validity and legacy Malawi cards, recording origin not classroom country", () => {
  assert.equal(classroomCountry(mw), "Malawi");
  assert.equal(classroomCountry(zm), "Zambia");
  assert.doesNotThrow(() => validateClassroomProfile(mw));
  assert.doesNotThrow(() => validateClassroomProfile(zm));
  assert.throws(
    () => validateClassroomProfile({ ...mw, country: "Zambia" }),
    /country/,
  );
  assert.throws(
    () => validateClassroomProfile({ ...zm, area: "Chichewa" }),
    /country/,
  );
  assert.throws(
    () => validateClassroomProfile({ ...zm, country: "Malawi" }),
    /country/,
  );
  assert.ok(
    classroomStagesFor("Zambia").includes("Lower primary (Grades 1–3)"),
  );
  assert.ok(
    learningAreasFor("Zambia").includes("Creative and Technology Studies"),
  );
  assert.equal(classroomReady(s(zm)), true);
  assert.equal(classroomReady(s(mw)), true);
  assert.equal(classroomReady(s({ ...zm, suitable: false })), false);
  assert.match(exportClassroomHandout(s(zm)), /Education profile: Zambia/);
  assert.match(exportClassroomHandout(s(mw)), /Education profile: Malawi/);
  assert.match(
    exportClassroomHandout(s(mw)),
    /Original voice: Cinyanja · Zambia/,
  );
});
test("native Cinyanja source can have a separate Chichewa localization with current review", () => {
  let a = s(zm);
  let r = startReview(a);
  r = updateSegment(r, r.segments[0].id, {
    text: "Synthetic native source",
    confirmed: true,
  });
  a = { ...a, review: signOff(r, "Teller fixture", "storyteller", true) };
  const source = reviewedSource(a)!;
  assert.equal(source.language, "Cinyanja");
  assert.equal(source.sourceCountry, "Zambia");
  const draft = saveDraft(a, source, {
    language: "Chichewa",
    translator: "Editor A",
    origin: "human-authored",
    text: "Synthetic localized text",
    culturalContext: "Fixture note",
    unresolved: false,
  });
  const confirmed = confirmTranslation(a, draft, "Reviewer B", true);
  assert.equal(
    approvedTranslations({ ...a, translations: [confirmed] }).length,
    1,
  );
  assert.equal(
    approvedTranslations({
      ...a,
      speechVariety: "changed",
      translations: [confirmed],
    }).length,
    0,
  );
  assert.equal(
    approvedTranslations({ ...a, translations: [confirmed] }).at(0)?.language,
    "Chichewa",
  );
});
