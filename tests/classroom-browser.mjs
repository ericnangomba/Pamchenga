import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  headless: true,
  args: ["--no-sandbox"],
});
const base = process.env.BASE || "http://localhost:4173";
const audio = Buffer.alloc(64044);
audio.write("RIFF", 0);
audio.writeUInt32LE(audio.length - 8, 4);
audio.write("WAVEfmt ", 8);
audio.writeUInt32LE(16, 16);
audio.writeUInt16LE(1, 20);
audio.writeUInt16LE(1, 22);
audio.writeUInt32LE(8000, 24);
audio.writeUInt32LE(16000, 28);
audio.writeUInt16LE(2, 32);
audio.writeUInt16LE(16, 34);
audio.write("data", 36);
audio.writeUInt32LE(audio.length - 44, 40);
for (const { width, mobile, country } of [
  { width: 320, mobile: true, country: "Malawi" },
  { width: 390, mobile: true, country: "Malawi" },
  { width: 1280, mobile: false, country: "Malawi" },
  { width: 390, mobile: true, country: "Zambia" },
  { width: 1280, mobile: false, country: "Zambia" },
]) {
  const zambia = country === "Zambia";
  const language = zambia ? "Cinyanja" : "Chichewa";
  const targetLanguage = zambia ? "Chichewa" : "English";
  const stage = zambia ? "Early childhood (ages 3–5)" : "P-Class";
  const area = zambia ? "Creative and Technology Studies" : "Arts";
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  if (mobile) {
    await page.locator("#a-drum").click();
    await page.locator("#a-entry").waitFor({ state: "hidden" });
  }
  const openClass = () =>
    page
      .locator(
        mobile ? '.a-classroom [data-act="classroom"]' : "#desktop-classroom",
      )
      .click();
  const openStory = () =>
    page
      .locator(mobile ? ".a-tile" : ".story-card")
      .first()
      .click();
  const cls = page.locator("#classroom-dialog");
  const selectStory = async () => {
    await cls.locator("#classroom-story").selectOption({ index: 1 });
    await cls.locator("#classroom-stage").selectOption(country + "|" + stage);
    await cls.locator('[name="suitable"]').check();
    await cls.locator("#classroom-open").click();
    await expect(cls.locator("#classroom-audio")).toBeVisible();
  };
  const tr = page.locator("#translation-dialog");
  const det = page.locator("#detail-dialog");
  const rv = page.locator("#review-dialog");
  await openClass();
  await expect(cls).toContainText("0 classroom-ready stories");
  await cls.locator("#classroom-close").click();
  await page.locator("#audio-file").setInputFiles({
    name: "fixture.wav",
    mimeType: "audio/wav",
    buffer: audio,
  });
  await page.getByLabel("Story title").fill("Synthetic lesson");
  await page.getByLabel("Storyteller", { exact: true }).fill("Test Teller");
  await page.getByLabel("Location", { exact: true }).fill("Test location");
  await page.getByLabel("Language", { exact: true }).selectOption(language);
  if (zambia) {
    await page.locator('[name="sourceCountry"]').selectOption("Zambia");
    await page
      .locator('[name="speechVariety"]')
      .fill("Self-described fixture variety");
  }
  const capture = page.locator("#capture-form");
  await capture.getByLabel("Person giving consent").fill("Test Teller");
  for (const re of [
    /record this story/,
    /store this story locally/,
    /use this story in classroom teaching/,
  ])
    await capture.getByRole("checkbox", { name: re }).check();
  await page.getByRole("button", { name: "Save story on this device" }).click();
  // No card or transcription needed for playback.
  await openClass();
  await expect(cls).toContainText("1 classroom-ready story");
  await selectStory();
  await expect(cls.locator("#classroom-export")).toHaveCount(0);
  await cls.locator("#classroom-close").click();
  await openStory();
  await det.locator("#open-translations").click();
  await expect(tr).toContainText("First listen to and confirm");
  assert.equal(await tr.locator("#translation-new").isDisabled(), true);
  await tr.locator("#translation-close").click();
  // Prepare an audio-only lesson, without any native transcript yet.
  const form = det.locator("#lesson-form");
  await expect(form.locator('[name="classCountry"]')).toHaveValue(country);
  if (zambia) {
    assert.equal(
      await form
        .locator('[name="classStage"] option')
        .filter({ hasText: "P-Class" })
        .count(),
      0,
    );
    await form.locator('[name="classCountry"]').selectOption("Malawi");
    await form.locator('[name="classStage"]').selectOption("P-Class");
    await form.locator('[name="classCountry"]').selectOption("Zambia");
    await expect(form.locator('[name="classStage"]')).toHaveValue("");
  }
  await form.locator('[name="classStage"]').selectOption(stage);
  await form.locator('[name="learningArea"]').selectOption(area);
  await form.locator('[name="heritageKind"]').selectOption("Folktale");
  await form.locator('[name="educator"]').fill("Test Teacher");
  await form.locator('[name="audience"]').fill(stage);
  await form.locator('[name="objective"]').fill("Retell orally");
  await form.locator('[name="discussionQuestion"]').fill("What did you hear?");
  await form.locator('[name="activity"]').fill("Draw a scene");
  await form.locator('[name="classroomPermission"]').check();
  await form.locator('[name="suitable"]').check();
  await form.getByRole("button", { name: "Save learning card" }).click();
  await expect(form.locator("#lesson-status")).toContainText(
    "saved on this device",
  );
  await det.locator("#close-detail").click();
  await openClass();
  await selectStory();
  await expect(cls).toContainText("Teach using the original voice only");
  await expect(cls).toContainText(language);
  await expect(cls.locator("#classroom-translation option")).toHaveCount(1);
  await cls.locator("#classroom-close").click();
  // Native review, then separate translation.
  await openStory();
  await det.locator("#open-review").click();
  await rv.locator("[data-text]").first().fill("Synthetic native words");
  await rv.locator("[data-check]").first().click();
  await rv.locator("#rv-name").fill("Test Teller");
  await rv.locator("#rv-listened").check();
  await rv.locator("#rv-confirm").click();
  await expect(rv.locator("#rv-status")).toContainText(
    "Text checked by Test Teller",
  );
  await rv.locator("#rv-close").click();
  await rv.waitFor({ state: "hidden" });
  await det.locator("#open-translations").click();
  await expect(tr.locator("#translation-form")).toBeVisible();
  await tr.locator('[name="language"]').selectOption(targetLanguage);
  await tr.locator('[name="translator"]').fill("Test Author");
  await tr.locator('[name="origin"]').selectOption("imported-ai-draft");
  await tr.locator('[name="text"]').fill("Synthetic translation draft");
  await tr.locator('[name="culturalContext"]').fill("Teacher context");
  await tr.locator('[name="unresolved"]').check();
  await tr.getByRole("button", { name: "Save translation draft" }).click();
  await expect(tr.locator("#translation-status")).toContainText("Draft saved");
  assert.equal(
    await tr
      .getByRole("button", { name: "Confirm translation review" })
      .isDisabled(),
    true,
  );
  await tr.locator('[name="text"]').fill("Synthetic translation corrected");
  await tr.locator('[name="unresolved"]').uncheck();
  await tr.getByRole("button", { name: "Save translation draft" }).click();
  await expect(tr.locator("#translation-status")).toContainText("Draft saved");
  await tr.locator('[name="reviewer"]').fill("Test Author");
  await tr.locator('[name="attested"]').check();
  await tr.getByRole("button", { name: "Confirm translation review" }).click();
  await expect(tr.locator("#translation-status")).toContainText(
    "different bilingual reviewer",
  );
  await tr.locator('[name="reviewer"]').fill("Test Reviewer");
  await tr.getByRole("button", { name: "Confirm translation review" }).click();
  await expect(tr.locator("#translation-status")).toContainText(
    "Independent review recorded",
  );
  await expect(tr.locator("#translation-player audio")).toBeVisible();
  await tr.locator("#share-translation").click();
  await expect(tr.locator("#translation-status")).toContainText(
    "permission for share",
  );
  assert.ok(
    await tr.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    `translation overflow ${width}`,
  );
  await tr.locator("#translation-close").click();
  await det.locator("#close-detail").click();
  // Offline reopen, approved text only and unchanged audio hash.
  await context.setOffline(true);
  await page.reload();
  await openClass();
  await selectStory();
  await expect(cls.locator("#classroom-translation option")).toHaveCount(2);
  await cls
    .locator("#classroom-translation")
    .selectOption({ label: `${targetLanguage} · reviewed` });
  await expect(cls.locator("#classroom-translation-text")).toContainText(
    "Synthetic translation corrected",
  );
  await expect(cls).not.toContainText("Synthetic translation draft");
  assert.ok(
    await cls.evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    `classroom overflow ${width}`,
  );
  await cls.getByText("Optional learning card & handout").click();
  const downloaded = page.waitForEvent("download");
  await cls.locator("#classroom-export").click();
  const handout = await downloaded;
  const text = await readFile(await handout.path(), "utf8");
  assert.match(text, /Synthetic translation corrected/);
  assert.ok(text.includes(`Education profile: ${country}`));
  assert.ok(text.includes(`Original voice: ${language}`));
  if (zambia)
    assert.ok(
      text.includes("Cinyanja · Zambia · Self-described fixture variety"),
    );
  assert.doesNotMatch(text, /Synthetic translation draft/);
  assert.match(
    text,
    new RegExp(createHash("sha256").update(audio).digest("hex")),
  );
  await cls.locator("#classroom-close").click();
  // Editing the source immediately hides prior translations from classroom, retains history.
  await openStory();
  await det.locator("#open-review").click();
  await rv.locator("[data-text]").first().fill("Synthetic native revised");
  await rv.locator("#rv-close").click();
  await rv.waitFor({ state: "hidden" });
  await det.locator("#open-translations").click();
  await expect(tr).toContainText("Historical translation");
  await tr.locator("#translation-close").click();
  await det.locator("#close-detail").click();
  await openClass();
  await selectStory();
  await expect(cls.locator("#classroom-translation option")).toHaveCount(1);
  await cls.locator("#classroom-close").click();
  // Withdrawal of teach consent removes classroom listing.
  await openStory();
  const c = det.locator("#consent-update-form");
  await c
    .getByRole("checkbox", { name: /use this story in classroom teaching/ })
    .uncheck();
  await c.getByRole("button", { name: "Save consent record" }).click();
  await expect(c.locator("#consent-update-status")).toContainText(
    "Consent recorded locally",
  );
  await det.locator("#close-detail").click();
  await openClass();
  await expect(cls).toContainText("0 classroom-ready stories");
  await cls
    .locator("#classroom-file")
    .setInputFiles({ name: "same.wav", mimeType: "audio/wav", buffer: audio });
  await expect(cls).toContainText("already exists and is unavailable");
  await expect(cls.locator('[name="permission-teach"]')).toHaveCount(0);
  const second = Buffer.from(audio);
  second[44] = 1;
  await cls.locator("#classroom-file").setInputFiles({
    name: "new-fixture.wav",
    mimeType: "audio/wav",
    buffer: second,
  });
  await cls.locator('[name="storyteller"]').fill("Second test teller");
  await cls.locator('[name="language"]').selectOption(language);
  await cls.locator("#classroom-stage").selectOption(country + "|" + stage);
  await cls.locator('[name="suitable"]').check();
  await cls.locator('[name="permission-store"]').check();
  await cls.locator("#classroom-open").click();
  await expect(cls.locator("#classroom-audio")).toHaveCount(0);
  await cls.locator('[name="permission-teach"]').check();
  await cls.locator("#classroom-open").click();
  await expect(cls.locator("#classroom-audio")).toBeVisible();
  await expect(cls.locator("#classroom-title")).toHaveText("new-fixture");
  await expect(cls.locator("#classroom-export")).toHaveCount(0);
  const fresh = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("pamchenga", 2);
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    const records = await new Promise((resolve, reject) => {
      const r = db.transaction("stories").objectStore("stories").getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    db.close();
    const item = records.find((r) => r.title === "new-fixture");
    const actual = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", await item.audio.arrayBuffer()),
      ),
      (x) => x.toString(16).padStart(2, "0"),
    ).join("");
    return {
      count: records.length,
      hash: item.audioSha256,
      actual,
      permissions: item.consent.permissions,
    };
  });
  assert.equal(fresh.count, 2);
  const expectedHash = createHash("sha256").update(second).digest("hex");
  assert.equal(fresh.hash, expectedHash);
  assert.equal(fresh.actual, expectedHash);
  assert.deepEqual(fresh.permissions, {
    record: false,
    store: true,
    share: false,
    backup: false,
    teach: true,
    commercial: false,
  });
  await cls.locator("#classroom-close").click();
  await page.reload();
  await openClass();
  await selectStory();
  await expect(cls.locator("#classroom-title")).toHaveText("new-fixture");
  await cls.locator("#classroom-audio").evaluate(async (a) => {
    await a.play();
  });
  await expect
    .poll(() => cls.locator("#classroom-audio").evaluate((a) => a.currentTime))
    .toBeGreaterThan(0);
  // Simulate the rights holder consent update arriving in another local window while presenting.
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("pamchenga", 2);
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction("stories", "readwrite"),
        store = tx.objectStore("stories");
      const r = store.getAll();
      r.onsuccess = () => {
        const item = r.result.find((x) => x.title === "new-fixture");
        item.consent.permissions.teach = false;
        store.put(item);
      };
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    db.close();
  });
  await expect(cls.locator("#classroom-audio")).toHaveCount(0);
  await expect(cls).toContainText("permissions or reviewed materials changed");
  await expect(cls).toContainText("0 classroom-ready stories");
  await cls.locator("#classroom-close").click();
  assert.deepEqual(errors, []);
  console.log(
    `PASS ${country} classroom and translation ${width}px offline, review gates, original hash and withdrawal`,
  );
  await context.close();
}
await browser.close();
