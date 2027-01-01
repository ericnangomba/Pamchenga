import { escapeConsent as esc } from "./consent";
import {
  classroomReady,
  classroomCountries,
  classroomCountry,
  classroomStagesFor,
  classroomStages,
  exportClassroomHandout,
  learningAreas,
  learningAreasFor,
  requireClassroomReady,
} from "./classroom";
import { getStories } from "./storage";
import { approvedTranslations, reviewedSource } from "./translation";
import type { Story, ClassroomCountry } from "./types";
import { sourceDescription } from "./languages";

/** Teacher-controlled, local-only. No pupil profiles, upload, or artificial attendance. */
export async function openClassroom(
  download: (blob: Blob, name: string) => void,
) {
  if (document.querySelector("#classroom-dialog")) return;
  let stories = await getStories();
  let country: ClassroomCountry | "" = "",
    stage = "",
    area = "",
    selectedLanguage = "",
    active: Story | undefined,
    url: string | undefined,
    message = "";
  let checking = false;
  const dialog = document.createElement("dialog");
  dialog.id = "classroom-dialog";
  dialog.setAttribute("aria-labelledby", "classroom-title");
  document.body.append(dialog);
  const options = (items: readonly string[], selected: string) =>
    `<option value="">All</option>${items.map((x) => `<option ${selected === x ? "selected" : ""}>${esc(x)}</option>`).join("")}`;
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
    const ready = stories.filter(classroomReady);
    const shown = ready.filter(
      (s) =>
        (!country || country === classroomCountry(s.learning!.classroom!)) &&
        (!stage || stage === s.learning!.classroom!.stage) &&
        (!area || area === s.learning!.classroom!.area),
    );
    dialog.innerHTML = `${frame("Classroom story circle")}<p class="muted">Start with the voice, not a screen. Gather learners around one teacher's phone or speaker and listen together. Materials below are locally reviewed, not officially curriculum-approved.</p><p class="notice">${ready.length} classroom-ready ${ready.length === 1 ? "story" : "stories"} on this device. Only stories with recorded classroom consent and a suitable learning card appear here.</p><div class="classroom-filters"><label>Education country<select id="classroom-country">${options(classroomCountries, country)}</select></label><label>Class stage<select id="classroom-stage">${options(country ? classroomStagesFor(country) : classroomStages, stage)}</select></label><label>Learning area<select id="classroom-area">${options(country ? learningAreasFor(country) : learningAreas, area)}</select></label></div><div class="classroom-list">${shown.length ? shown.map((s) => `<button class="classroom-card" data-classroom-story="${esc(s.id)}"><span class="eyebrow">${esc(classroomCountry(s.learning!.classroom!))} · ${esc(s.learning!.classroom!.kind)} · ${esc(s.learning!.classroom!.stage)}</span><strong>${esc(s.title)}</strong><span>${esc(sourceDescription(s))} · ${esc(s.learning!.classroom!.area)} · ${s.learning!.classroom!.minutes} min</span><small>${approvedTranslations(s).length} reviewed translations · Original voice</small></button>`).join("") : `<p>${ready.length ? "No stories match these filters." : "No classroom-ready stories yet. From your story collection, prepare a learning card for a class stage, record classroom permission and confirm educator suitability. Audio-only lessons are welcome; no transcription is required."}</p>`}</div><p id="classroom-status" role="status" class="small-text">${esc(message)}</p>`;
    bindClose();
    dialog.querySelector<HTMLSelectElement>("#classroom-country")!.onchange = (
      e,
    ) => {
      country = (e.target as HTMLSelectElement).value as ClassroomCountry | "";
      stage = "";
      area = "";
      drawLibrary();
    };
    dialog.querySelector<HTMLSelectElement>("#classroom-stage")!.onchange = (
      e,
    ) => {
      stage = (e.target as HTMLSelectElement).value;
      drawLibrary();
    };
    dialog.querySelector<HTMLSelectElement>("#classroom-area")!.onchange = (
      e,
    ) => {
      area = (e.target as HTMLSelectElement).value;
      drawLibrary();
    };
    dialog
      .querySelectorAll<HTMLButtonElement>("[data-classroom-story]")
      .forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              stories = await getStories();
              const s = stories.find((x) => x.id === b.dataset.classroomStory);
              if (!s) throw Error("Story is no longer available.");
              requireClassroomReady(s);
              if (!dialog.open) return;
              active = s;
              drawLesson(s);
            } catch (e) {
              message = (e as Error).message;
              drawLibrary();
            }
          }),
      );
  }
  function drawLesson(s: Story) {
    stopAudio();
    active = s;
    const card = s.learning!,
      profile = card.classroom!;
    const available = approvedTranslations(s);
    const source = reviewedSource(s);
    url = URL.createObjectURL(s.audio);
    dialog.innerHTML = `${frame(s.title)}<button type="button" class="text-button" id="classroom-back">← All classroom stories</button><p>${esc(classroomCountry(profile))} · ${esc(profile.stage)} · ${esc(profile.area)} · ${profile.minutes} minutes · ${esc(profile.kind)}</p><p class="muted">Storyteller: ${esc(s.consent?.attribution?.trim() || s.storyteller)} · ${esc(sourceDescription(s))}</p><p class="notice">Teacher reviewed suitability: ${esc(profile.educator)} (local attestation). Check the conditions and selected materials before presenting.</p><p class="muted small-text">Community conditions: ${esc(s.consent?.notes?.trim() || "None recorded.")} · Benefit conditions: ${esc(s.consent?.benefitConditions?.trim() || "None recorded.")}</p><section class="classroom-step"><span>01 · LISTEN</span><h3>Gather the circle</h3><p>Introduce the storyteller, listen together, and invite the children to respond naturally. Listen to the original voice; it has not been altered.</p><audio id="classroom-audio" controls src="${url}"></audio>${source ? `<details><summary>Human-checked native transcript</summary>${source.segments.map((x) => `<p class="translation-text">${esc(x.text)}</p>${x.culturalNote ? `<p class="muted">${esc(x.culturalNote)}</p>` : ""}`).join("")}<p class="small-text">Checked by ${esc(source.signoff.reviewer)}; local attestation.</p></details>` : `<p class="muted small-text">No current complete native transcript review. Teach using the original voice only.</p>`}<label>Classroom translation<select id="classroom-translation"><option value="">Original language only</option>${available.map((t) => `<option value="${esc(t.id)}">${esc(t.language)} · reviewed</option>`).join("")}</select></label><div id="classroom-translation-text"></div></section><section class="classroom-step"><span>02 · UNDERSTAND</span><h3>Learning objective</h3><p>${esc(card.objective)}</p>${card.nativeProverb ? `<h4>Native proverb</h4><p>${esc(card.nativeProverb)}</p>` : ""}${card.meaning ? `<h4>Cultural context</h4><p>${esc(card.meaning)}</p>` : ""}<h4>Discuss together</h4><p>${esc(card.discussionQuestion)}</p></section><section class="classroom-step"><span>03 · PARTICIPATE</span><h3>Retell, draw or perform</h3><p>${esc(card.activity)}</p><p class="muted small-text">Observe listening, participation and retelling. No children’s names or recordings are collected here.</p></section><button class="button primary" id="classroom-export">Export credited classroom handout</button><p id="classroom-status" role="status" class="small-text"></p>`;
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
      .querySelector("#classroom-export")!
      .addEventListener("click", async () => {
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
        !classroomReady(latest) ||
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
