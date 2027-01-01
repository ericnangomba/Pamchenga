import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
const base = process.env.BASE || "http://localhost:4173";
const out = process.env.OUT || "/tmp";
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [
    "--no-sandbox",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
  ],
});
const wav = Buffer.alloc(16044);
wav.write("RIFF", 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(16000, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(16000, 40);
for (const w of [320, 390]) {
  const ctx = await browser.newContext({
    permissions: ["microphone"],
    viewport: { width: w, height: 760 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await page.locator("#a-drum").click();
  await page.locator("#a-entry").waitFor({ state: "hidden" });
  await page.reload();
  assert.equal(await page.locator("#a-entry").isHidden(), true);
  assert.equal(await page.locator(".sidebar").isHidden(), true);
  assert.equal(await page.locator(".a-tabs").isVisible(), true);
  assert.equal(await page.locator('[data-t="atlas"]').count(), 0);
  // no horizontal overflow
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "no horizontal scroll " + w,
  );
  // record with fake mic
  await page.locator("#a-rec").click();
  await page
    .getByRole("button", { name: "Start recording", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Stop recording", exact: true })
    .waitFor();
  await page.waitForTimeout(1100);
  await page
    .getByRole("button", { name: "Stop recording", exact: true })
    .click();
  const f = page.locator("#capture-form");
  await page.getByLabel("Story title").fill("Synthetic test story");
  await page.getByLabel("Storyteller", { exact: true }).fill("Test Teller");
  await page.getByLabel("Location", { exact: true }).fill("Test town");
  await page.getByLabel("Language", { exact: true }).selectOption("Chichewa");
  await f.locator('[name="sourceCountry"]').selectOption("Malawi");
  await f.getByLabel("Person giving consent").fill("Test Teller");
  for (const re of [
    /record this story/,
    /store this story locally/,
    /share this story/,
    /back up this story/,
  ])
    await f.getByRole("checkbox", { name: re }).check();
  await page.screenshot({ path: `${out}/s-${w}-form.png` });
  await page.getByRole("button", { name: "Save story on this device" }).click();
  await page.locator(".a-tile").first().waitFor();
  // import a second synthetic audio
  await page
    .locator("#audio-file")
    .setInputFiles({ name: "Syn.wav", mimeType: "audio/wav", buffer: wav });
  await page.getByLabel("Story title").fill("Imported synthetic");
  await page.getByLabel("Storyteller", { exact: true }).fill("Test Two");
  await page.getByLabel("Location", { exact: true }).fill("Test city");
  await page.getByLabel("Language", { exact: true }).selectOption("Cinyanja");
  await f.locator('[name="sourceCountry"]').selectOption("Zambia");
  await f.getByLabel("Person giving consent").fill("Test Two");
  for (const re of [/record this story/, /store this story locally/])
    await f.getByRole("checkbox", { name: re }).check();
  await page.getByRole("button", { name: "Save story on this device" }).click();
  await page.waitForFunction(
    () => document.querySelectorAll(".a-tile").length >= 2,
  );
  await page.screenshot({ path: `${out}/s-${w}-home.png` });
  // bottom nav does not hide last content: scroll to end, last element bottom above tab bar top
  await page.evaluate(() =>
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  const clear = await page.evaluate(() => {
    const nav = document.querySelector(".a-tabs").getBoundingClientRect().top;
    const last = document
      .querySelector(".a-promise div:last-child span")
      .getBoundingClientRect().bottom;
    return nav - last;
  });
  assert.ok(clear >= 0, `content hidden by tab bar by ${-clear}px at ${w}`);
  // Source language restrictions, no regional fields or old atlas.
  await page
    .locator("#audio-file")
    .setInputFiles({ name: "Test.wav", mimeType: "audio/wav", buffer: wav });
  assert.deepEqual(
    await f.locator('[name="language"] option').allTextContents(),
    ["Choose language", "Chichewa", "Nyanja", "Cinyanja", "Chinyanja", "Chewa"],
  );
  assert.equal(await f.locator('[name="region"]').count(), 0);
  await f.locator('[data-close="capture-dialog"]').click();
  await page.locator('[data-t="stories"]').click();
  await page.locator('[data-country="Zambia"]').click();
  assert.equal(await page.locator(".a-tile").count(), 1);
  assert.match(await page.locator(".a-tile").innerText(), /Cinyanja/i);
  await page.locator('[data-country="Malawi"]').click();
  assert.equal(await page.locator(".a-tile").count(), 1);
  await page.locator('[data-country="All"]').click();
  // Seed a historical unsupported source from a prior app version, then verify its original is retained and isolated.
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("pamchenga", 2);
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction("stories", "readwrite"),
        store = tx.objectStore("stories");
      const request = store.getAll();
      request.onsuccess = () => {
        const prior = request.result.find(
          (s) => s.title === "Imported synthetic",
        );
        store.add({
          ...prior,
          id: "legacy-fixture",
          title: "Earlier synthetic",
          language: "Lingala",
          region: "Central Africa",
        });
      };
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    db.close();
  });
  await page.reload();
  await page.waitForFunction(
    () => document.querySelectorAll(".a-tile").length === 2,
  );
  await page.locator('[data-t="stories"]').click();
  assert.equal(
    await page
      .locator(".a-tile")
      .filter({ hasText: "Earlier synthetic" })
      .count(),
    0,
  );
  await page.locator('[data-legacy="1"]').click();
  assert.equal(await page.locator(".a-tile").count(), 1);
  await page.locator(".a-tile").click();
  assert.match(await page.locator(".hash").innerText(), /^[a-f0-9]{64}$/);
  await page.locator("#close-detail").click();
  await page.locator('[data-legacy="1"]').click();
  assert.equal(await page.locator(".a-tile").count(), 2);
  // listen tab, open detail, play, export
  await page.locator('[data-t="stories"]').click();
  await page.locator(".a-tile", { hasText: "Imported synthetic" }).click();
  await page.locator("#detail audio").waitFor();
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await page.locator(".a-tile", { hasText: "Synthetic test story" }).click();
  await page.locator("#detail audio").waitFor();
  assert.match(await page.locator(".hash").innerText(), /^[a-f0-9]{64}$/);
  const played = await page.evaluate(async () => {
    const a = document.querySelector("#detail audio");
    a.muted = true;
    await new Promise((r) =>
      a.readyState >= 1
        ? r()
        : a.addEventListener("loadedmetadata", r, { once: true }),
    );
    try {
      await a.play();
    } catch (e) {
      return "play-error:" + e.message;
    }
    await new Promise((r) => setTimeout(r, 600));
    return { t: a.currentTime, d: a.duration };
  });
  console.log(w, "playback", JSON.stringify(played));
  assert.ok(typeof played === "object" && played.t > 0, "audio advanced");
  await page.screenshot({ path: `${out}/s-${w}-detail.png` });
  const dl = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export passport", exact: true })
    .click();
  assert.match((await dl).suggestedFilename(), /\.jsonld$/);
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await page.locator('[data-t="home"]').click();
  await page.locator('.a-classroom [data-act="classroom"]').click();
  await page.locator("#classroom-dialog").waitFor({ state: "visible" });
  assert.equal(await page.locator("#classroom-dialog").isVisible(), true);
  // Earlier unsupported recordings never become classroom source options.
  assert.equal(
    await page
      .locator("#classroom-story option")
      .filter({ hasText: "Earlier synthetic" })
      .count(),
    0,
  );
  await page.locator("#classroom-close").click();
  // persistence across reload
  await page.reload();
  await page.waitForFunction(
    () => document.querySelectorAll(".a-tile").length >= 2,
  );
  assert.deepEqual(errors, []);
  console.log("PASS shell at", w);
  await ctx.close();
}
await browser.close();
