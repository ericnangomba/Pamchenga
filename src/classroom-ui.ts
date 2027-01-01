import {
  escapeConsent as esc,
  permitted,
  requirePermission,
  readConsent,
} from "./consent";
import {
  classroomReady,
  classroomCountries,
  classroomCountry,
  classroomStagesFor,
  exportClassroomHandout,
} from "./classroom";
import { getStories, saveClassroomImport } from "./storage";
import { hashAudio } from "./agents/provenance-agent";
import { approvedTranslations, reviewedSource } from "./translation";
import type { Story, ClassroomCountry } from "./types";
import {
  sourceDescription,
  focusLanguageOptions,
  isFocusStory,
  requireFocusLanguage,
  speechResearchFamily,
} from "./languages";

/** Teacher-controlled, local-only. No pupil profiles, upload, or artificial attendance. */
export async function openClassroom(
  download: (blob: Blob, name: string) => void,
  probeDuration: (blob: Blob) => Promise<number>,
  refreshCollection: () => Promise<void>,
) {
  if (document.querySelector("#classroom-dialog")) return;
  let stories = await getStories();
  let country: ClassroomCountry | "" = "",
    stage = "",
    selectedLanguage = "",
    active: Story | undefined,
    url: string | undefined,
    message = "",
    selectedId = "",
    pendingFile: File | undefined,
    saving = false;
  let checking = false;
  const dialog = document.createElement("dialog");
  dialog.id = "classroom-dialog";
  dialog.setAttribute("aria-labelledby", "classroom-title");
  document.body.append(dialog);
  function stopAudio() {
    dialog.querySelector("audio")?.pause();
    if (url) URL.revokeObjectURL(url);
    url = undefined;
  }
  const frame = (title: string) =>
    `<div class="dialog-top"><span class="eyebrow">PAMCHENGA · EARLY LEARNING & LIVING HERITAGE</span><button class="close" type="button" id="classroom-close" aria-label="Close classroom">×</button></div><h2 id="classroom-title">${esc(title)}</h2>`;
  function bindClose() {
    dialog
      .querySelector("#classroom-close")!
      .addEventListener("click", () => dialog.close());
  }
  function drawLibrary() {
    stopAudio();
    active = undefined;
    selectedLanguage = "";
    const ready = stories.filter(
      (s) => isFocusStory(s) && permitted(s, "teach") && s.audio?.size,
    );
    if (!ready.some((s) => s.id === selectedId)) selectedId = "";
    const ranges = classroomCountries
      .map(
        (c) =>
          `<optgroup label="${esc(c)}">${classroomStagesFor(c)
            .map(
              (range) =>
                `<option value="${esc(c + "|" + range)}" ${country === c && stage === range ? "selected" : ""}>${esc(range)} · ${esc(c)}</option>`,
            )
            .join("")}</optgroup>`,
      )
      .join("");
    dialog.innerHTML = `${frame("Classroom")}<p class="muted">Choose a story and the class you are teaching. Listen together in the storyteller’s original voice.</p>
      <form id="classroom-start">
      <label>1. Choose a recording<select id="classroom-story" aria-label="Choose a recording" ${pendingFile ? "disabled" : ""}><option value="">Choose from saved stories</option>${ready.map((s) => `<option value="${esc(s.id)}" ${selectedId === s.id ? "selected" : ""}>${esc(s.title)} · ${esc(sourceDescription(s))}</option>`).join("")}</select></label>
      <p class="small-text muted">${ready.length} classroom-ready ${ready.length === 1 ? "story" : "stories"} with teaching permission. ${stories.filter(isFocusStory).length > ready.length ? "Other recordings need teaching permission in their story details." : ""}</p>
      <input id="classroom-file" type="file" accept="audio/*" class="classroom-file">
      <div id="classroom-conditions" class="small-text muted"></div><button type="button" class="button" id="classroom-import">Import audio file</button>
      ${
        pendingFile
          ? `<p class="notice">${esc(pendingFile.name)} <button id="classroom-clear-file" type="button" class="text-button">Remove</button></p>
      <fieldset><legend>Permission for this imported audio</legend><label>Storyteller / credit<input name="storyteller" required maxlength="120"></label><label>Language<select name="language" required><option value="">Choose language</option>${focusLanguageOptions()}</select></label><label>Permission given by<select name="consentRole"><option value="storyteller">Storyteller named above</option><option value="authorized-representative">Authorized representative (self-reported)</option></select></label><label id="classroom-representative" hidden>Representative name<input name="consentGiver" maxlength="120"></label><label class="consent"><input name="permission-store" type="checkbox" required> Explicit permission to keep this audio on this device</label><label class="consent"><input name="permission-teach" type="checkbox" required> Explicit permission to use this audio in classroom teaching</label><details><summary>Recording details and community conditions</summary><label>Recording country<select name="sourceCountry"><option value="">Not specified</option><option>Malawi</option><option>Zambia</option></select></label><label>Attribution wording<input name="attribution" maxlength="2000"></label><label>Restrictions or community conditions<textarea name="consentNotes" maxlength="2000"></textarea></label><label>Benefit conditions<textarea name="benefitConditions" maxlength="3000"></textarea></label></details><p class="small-text muted">Only record permission you actually received. No sharing, backup, commercial use or transcription upload is granted here.</p></fieldset>`
          : ""
      }
      <label>2. Choose class range<select id="classroom-stage" required><option value="">Select class range</option>${ranges}</select></label>
      <label class="consent"><input type="checkbox" name="suitable" required> I have checked that this story is suitable for the chosen class.</label>
      <button type="submit" class="button primary wide" id="classroom-open">Open classroom</button>
      <p id="classroom-status" role="status" class="small-text">${esc(message)}</p></form>`;
    bindClose();
    const form = dialog.querySelector<HTMLFormElement>("#classroom-start")!;
    const select = form.querySelector<HTMLSelectElement>("#classroom-story")!;
    const showConditions = () => {
      const s = stories.find((x) => x.id === selectedId);
      form.querySelector("#classroom-conditions")!.textContent = s
        ? [s.consent?.notes, s.consent?.benefitConditions]
            .filter(Boolean)
            .join(" · ")
        : "";
    };
    showConditions();
    select.onchange = () => {
      selectedId = select.value;
      form.querySelector<HTMLInputElement>('[name="suitable"]')!.checked =
        false;
      showConditions();
    };
    const role = form.querySelector<HTMLSelectElement>('[name="consentRole"]');
    if (role)
      role.onchange = () => {
        const representative = role.value === "authorized-representative";
        form.querySelector<HTMLElement>("#classroom-representative")!.hidden =
          !representative;
        form.querySelector<HTMLInputElement>(
          '[name="consentGiver"]',
        )!.required = representative;
      };
    form.querySelector<HTMLSelectElement>("#classroom-stage")!.onchange = (
      e,
    ) => {
      const [c, range] = (e.target as HTMLSelectElement).value.split("|");
      country = (c || "") as ClassroomCountry | "";
      stage = range || "";
      form.querySelector<HTMLInputElement>('[name="suitable"]')!.checked =
        false;
    };
    const fileInput = form.querySelector<HTMLInputElement>("#classroom-file")!;
    form.querySelector<HTMLButtonElement>("#classroom-import")!.onclick = () =>
      fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file || saving) return;
      if (!file.size || !file.type.startsWith("audio/")) {
        form.querySelector("#classroom-status")!.textContent =
          "Select a non-empty audio file.";
        return;
      }
      // A reimport must not create a new consent record for an existing original.
      saving = true;
      try {
        const hash = await hashAudio(file);
        stories = await getStories();
        if (!dialog.open) return;
        const matches = stories.filter((s) => s.audioSha256 === hash);
        if (matches.length) {
          pendingFile = undefined;
          selectedId = matches.every(
            (s) => isFocusStory(s) && permitted(s, "teach"),
          )
            ? matches[0].id
            : "";
          message = selectedId
            ? "Existing recording selected. Its recorded permission is unchanged."
            : "This recording already exists and is unavailable for the focused classroom. Review its source and teaching permission in the story details.";
        } else {
          pendingFile = file;
          selectedId = "";
          message = "";
        }
        drawLibrary();
      } catch {
        form.querySelector("#classroom-status")!.textContent =
          "Could not read the audio file.";
      } finally {
        saving = false;
      }
    };
    form
      .querySelector<HTMLButtonElement>("#classroom-clear-file")
      ?.addEventListener("click", () => {
        pendingFile = undefined;
        message = "";
        drawLibrary();
      });
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (saving) return;
      const [c, range] = form
        .querySelector<HTMLSelectElement>("#classroom-stage")!
        .value.split("|");
      const selectedCountry = classroomCountries.find((x) => x === c);
      if (
        !selectedCountry ||
        !classroomStagesFor(selectedCountry).some((x) => x === range)
      )
        return;
      if (!new FormData(form).has("suitable")) return;
      const button = form.querySelector<HTMLButtonElement>("#classroom-open")!;
      const status = form.querySelector("#classroom-status")!;
      saving = true;
      button.disabled = true;
      try {
        if (pendingFile) {
          const file = pendingFile;
          const f = new FormData(form);
          if (f.get("consentRole") === "storyteller")
            f.set("consentGiver", String(f.get("storyteller") ?? ""));
          const consent = readConsent(f, "Community Tribal Copyright", false);
          requirePermission({ consent }, "store");
          requirePermission({ consent }, "teach");
          const storyteller = String(f.get("storyteller") ?? "").trim();
          if (!storyteller)
            throw Error("Enter the storyteller or attribution.");
          const duration = await probeDuration(file);
          if (!(duration > 0))
            throw Error(
              "This audio could not be decoded. Choose a supported audio file.",
            );
          const story: Story = {
            id: crypto.randomUUID(),
            title: file.name.replace(/\.[^.]+$/, "") || file.name,
            storyteller,
            location: "Not recorded",
            language: requireFocusLanguage(
              String(f.get("language") ?? "").trim(),
            ),
            region: "Southern Africa",
            ...(f.get("sourceCountry") === "Malawi" ||
            f.get("sourceCountry") === "Zambia"
              ? { sourceCountry: f.get("sourceCountry") as "Malawi" | "Zambia" }
              : {}),
            license: "Community Tribal Copyright",
            createdAt: new Date().toISOString(),
            duration,
            audio: file,
            audioSha256: await hashAudio(file),
            transcript: "",
            consent,
          };
          if (!dialog.open) return;
          await saveClassroomImport(story);
          pendingFile = undefined;
          selectedId = story.id;
          await refreshCollection();
        }
        stories = await getStories();
        const story = stories.find((s) => s.id === selectedId);
        if (!story)
          throw Error("Choose a saved recording or import an audio file.");
        requirePermission(story, "teach");
        if (!isFocusStory(story))
          throw Error("Choose a Chichewa or Nyanja recording.");
        if (!story.audio?.size) throw Error("Original audio is unavailable.");
        if (!dialog.open) return;
        country = selectedCountry;
        stage = range;
        active = story;
        drawLesson(story);
      } catch (e) {
        status.textContent = (e as Error).message;
      } finally {
        saving = false;
        button.disabled = false;
      }
    };
  }
  function drawLesson(s: Story) {
    stopAudio();
    active = s;
    const card = s.learning;
    const profile = card?.classroom;
    const hasCard =
      classroomReady(s) &&
      !!profile &&
      classroomCountry(profile) === country &&
      profile.stage === stage;
    const available = approvedTranslations(s).filter(
      (t) =>
        t.language.trim().toLowerCase() === "english" ||
        speechResearchFamily(t.language),
    );
    const source = reviewedSource(s);
    url = URL.createObjectURL(s.audio);
    dialog.innerHTML = `${frame(s.title)}<button type="button" class="text-button" id="classroom-back">← Choose another story</button><p class="notice">${esc(country)} · ${esc(stage)}</p><p class="muted">Storyteller: ${esc(s.consent?.attribution?.trim() || s.storyteller)} · ${esc(sourceDescription(s))}</p><p class="muted small-text">Community conditions: ${esc(s.consent?.notes?.trim() || "None recorded.")} · Benefit conditions: ${esc(s.consent?.benefitConditions?.trim() || "None recorded.")}</p><section class="classroom-step"><span>LISTEN TOGETHER</span><h3>Gather the circle</h3><audio id="classroom-audio" controls src="${url}"></audio>${source ? `<details><summary>Human-checked native transcript</summary>${source.segments.map((x) => `<p class="translation-text">${esc(x.text)}</p>${x.culturalNote ? `<p class="muted">${esc(x.culturalNote)}</p>` : ""}`).join("")}<p class="small-text">Checked by ${esc(source.signoff.reviewer)}; local attestation.</p></details>` : `<p class="muted small-text">Teach using the original voice only.</p>`}<label>Classroom translation<select id="classroom-translation"><option value="">Original language only</option>${available.map((t) => `<option value="${esc(t.id)}">${esc(t.language)} · reviewed</option>`).join("")}</select></label><div id="classroom-translation-text"></div></section>${hasCard && card && profile ? `<details class="classroom-step"><summary>Optional learning card & handout</summary><p>${esc(profile.area)} · ${profile.minutes} minutes · ${esc(profile.kind)}</p><p class="muted small-text">Educator suitability reviewed by ${esc(profile.educator)} (local attestation).</p><h4>Learning objective</h4><p>${esc(card.objective)}</p>${card.nativeProverb ? `<h4>Native proverb</h4><p>${esc(card.nativeProverb)}</p>` : ""}${card.meaning ? `<h4>Cultural context</h4><p>${esc(card.meaning)}</p>` : ""}<h4>Discuss together</h4><p>${esc(card.discussionQuestion)}</p><h4>Retell, draw or perform</h4><p>${esc(card.activity)}</p><button class="button primary" id="classroom-export">Export credited classroom handout</button></details>` : ""}<p id="classroom-status" role="status" class="small-text"></p>`;
    bindClose();
    dialog
      .querySelector("#classroom-back")!
      .addEventListener("click", async () => {
        stories = await getStories();
        drawLibrary();
      });
    dialog.querySelector<HTMLSelectElement>(
      "#classroom-translation",
    )!.onchange = async (e) => {
      const control = e.target as HTMLSelectElement;
      if (!(await checkCurrent())) return;
      const choice = control.value;
      selectedLanguage = choice;
      const picked = available.find((t) => t.id === choice);
      dialog.querySelector("#classroom-translation-text")!.innerHTML = picked
        ? `<p class="notice">${esc(picked.language)} · independently checked by ${esc(picked.review!.reviewer)} (local attestation)</p><p class="translation-text">${esc(picked.text)}</p>${picked.culturalContext ? `<h4>Meaning and cultural context</h4><p class="translation-text">${esc(picked.culturalContext)}</p>` : ""}`
        : "";
    };
    dialog
      .querySelector("#classroom-export")
      ?.addEventListener("click", async () => {
        try {
          if (!(await checkCurrent()) || !active) return;
          const handout = exportClassroomHandout(
            active,
            selectedLanguage || undefined,
          );
          download(
            new Blob([handout], { type: "text/markdown;charset=utf-8" }),
            `${active.id}-classroom.md`,
          );
          dialog.querySelector("#classroom-status")!.textContent =
            "Classroom handout exported for recorded classroom use only.";
        } catch (e) {
          dialog.querySelector("#classroom-status")!.textContent = (
            e as Error
          ).message;
        }
      });
    dialog
      .querySelector("#classroom-audio")!
      .addEventListener("play", () => void checkCurrent());
  }
  // Observe changes from other windows and stop presentation if permission, teaching material,
  // source review or a translation changes. Already downloaded copies cannot be recalled.
  const snapshot = (s: Story) =>
    JSON.stringify([
      s.consent,
      s.learning,
      s.audioSha256,
      reviewedSource(s),
      approvedTranslations(s).map((t) => [t.id, t.revision]),
    ]);
  async function checkCurrent() {
    const before = active;
    if (!before || !dialog.open) return false;
    try {
      stories = await getStories();
      if (active !== before || !dialog.open) return false;
      const latest = stories.find((s) => s.id === before.id);
      if (
        !latest ||
        !isFocusStory(latest) ||
        !permitted(latest, "teach") ||
        !latest.audio?.size ||
        snapshot(before) !== snapshot(latest)
      )
        throw Error(
          "The story's permissions or reviewed materials changed. Reopen the latest classroom story.",
        );
      return true;
    } catch (e) {
      message = (e as Error).message;
      drawLibrary();
      return false;
    }
  }
  const timer = window.setInterval(async () => {
    if (checking || !active) return;
    checking = true;
    try {
      await checkCurrent();
    } finally {
      checking = false;
    }
  }, 1500);
  const wake = () => {
    if (!document.hidden) void checkCurrent();
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("focus", wake);
  dialog.addEventListener(
    "close",
    () => {
      stopAudio();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      dialog.remove();
    },
    { once: true },
  );
  drawLibrary();
  dialog.showModal();
}
