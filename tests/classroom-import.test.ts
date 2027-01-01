import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { hashAudio } from "../src/agents/provenance-agent";
import { readConsent } from "../src/consent";
import {
  getStories,
  saveClassroomImport,
  updateConsentRecord,
} from "../src/storage";
import type { Story } from "../src/types";

test("classroom imports require distinct store and teaching consent, preserve bytes, and reject duplicate originals atomically", async () => {
  const audio = new Blob(["synthetic original"], { type: "audio/wav" });
  const f = new FormData();
  f.set("consentGiver", "Test storyteller");
  f.set("consentRole", "storyteller");
  f.set("permission-store", "on");
  const story: Story = {
    id: "quick-import-1",
    title: "Test audio",
    storyteller: "Test storyteller",
    location: "Not recorded",
    language: "Chichewa",
    region: "Southern Africa",
    license: "Community Tribal Copyright",
    createdAt: new Date().toISOString(),
    duration: 1,
    audio,
    audioSha256: await hashAudio(audio),
    transcript: "",
    consent: readConsent(f, "Community Tribal Copyright", false),
  };
  await assert.rejects(saveClassroomImport(story), /permission for teach/);
  f.delete("permission-store");
  f.set("permission-teach", "on");
  story.consent = readConsent(f, "Community Tribal Copyright", false);
  await assert.rejects(saveClassroomImport(story), /permission for store/);
  f.set("permission-store", "on");
  story.consent = readConsent(f, "Community Tribal Copyright", false);
  const both = await Promise.allSettled([
    saveClassroomImport(story),
    saveClassroomImport({ ...story, id: "quick-import-2" }),
  ]);
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1);
  const [saved] = await getStories();
  assert.equal((await getStories()).length, 1);
  assert.equal(await hashAudio(saved.audio), story.audioSha256);
  assert.deepEqual(saved.consent?.permissions, {
    record: false,
    store: true,
    share: false,
    backup: false,
    teach: true,
    commercial: false,
  });
  f.delete("permission-teach");
  await updateConsentRecord(
    saved.id,
    readConsent(f, "Community Tribal Copyright", false),
  );
  await assert.rejects(
    saveClassroomImport({ ...story, id: "quick-import-3" }),
    /already exists/,
  );
  assert.equal((await getStories()).length, 1);
  assert.equal((await getStories())[0].consent?.permissions.teach, false);
});
