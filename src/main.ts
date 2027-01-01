import "./style.css";
import "./review.css";
import { openReview } from "./review-ui";
import { openTranslations } from "./translation-ui";
import { openClassroom } from "./classroom-ui";
import {
  captureSpeechMetadata,
  sourceDescription,
  speechResearchFamily,
  focusLanguageOptions,
  requireFocusLanguage,
  isFocusStory,
} from "./languages";
import "./classroom.css";
import "./focus.css";
import {
  consentFields,
  consentSummaryHtml,
  commercialNeedsReview,
  readConsent,
  requirePermission,
  withdrawnPermissions,
  withdrawalNotice,
} from "./consent";
import { attachConsentNotices } from "./consent-ui";
import {
  originalAudioFilename,
  sharedAudio,
  sharedPassport,
  storytellerCopy,
} from "./story-exports";
import { attachWhisperEditor } from "./whisper-ui";
import {
  mountLearningPanel,
  updateLearningMetrics,
  attachLearningEditor,
} from "./learning-ui";
import {
  getStories,
  saveStory,
  queueStory,
  updateStoryMetadata,
  deleteStory,
  updateConsentRecord,
  recordOwnCopyExport,
} from "./storage";
import { hashAudio } from "./agents/provenance-agent";
import { tagTranscriptOpenings } from "./agents/opening-agent";
import type { Story } from "./types";
const app = document.querySelector<HTMLDivElement>("#app")!;
let stories: Story[] = [];
let filter = "All stories";
let search = "";
let current = "Home";
let legacy = false;
let recorder: MediaRecorder | undefined;
let stream: MediaStream | undefined;
let chunks: Blob[] = [];
let pending: Blob | undefined;
let pendingHash: Promise<string> | undefined;
let duration = 0;
let started = 0;
let timer: number | undefined;
let playbackUrl: string | undefined;
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
function toast(message: string) {
  const el = document.querySelector<HTMLElement>("#toast")!;
  el.textContent = message;
  el.classList.add("visible");
  setTimeout(() => el.classList.remove("visible"), 4500);
}
const clock = (s: number) =>
  `${Math.floor(s / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(s % 60)
    .toString()
    .padStart(2, "0")}`;
app.innerHTML = `<header class="heritage-header"><a class="heritage-brand" href="/" aria-label="Pamchenga home"><img src="/icon.svg" alt=""><span><b>Pamchenga</b><small>AFRICAN ORAL HERITAGE & LEARNING</small></span></a><nav class="heritage-nav" aria-label="Main navigation"><button data-nav="Home" class="active"><span>⌂</span>Home</button><button data-nav="Library"><span>▤</span>Library</button><button id="desktop-classroom"><span>◉</span>Classroom</button><button id="new-record"><span>●</span>Collect</button></nav><div class="heritage-status"><span id="connection" class="status"><i></i> Local collection</span><button id="install" class="quiet" hidden>Install app</button></div></header><div class="workspace"><main class="heritage-main"><section id="home-panel"><div class="heritage-intro"><span class="eyebrow">MALAWI & ZAMBIA · ORAL HERITAGE</span><h1>Every story deserves<br>to be remembered.</h1><p>Preserve Chichewa and Nyanja in the storyteller’s own voice. Carry the wisdom of yesterday into tomorrow’s classroom.</p><div class="ritual"><span>PADANGOKHALA</span><i></i><span>TILI TONSE</span></div><div class="heritage-seal" aria-hidden="true"><div></div><div></div><div></div><img src="/icon.svg" alt=""></div></div><div class="heritage-paths"><article class="path-card collect-path"><div class="path-kicker">01 / PRESERVE</div><h2>Collect a story</h2><p>Record an elder’s voice or import an existing recording, with the storyteller’s permission.</p><div class="path-actions"><button class="button primary" id="hero-record">Record a story</button><button class="button secondary" id="hero-import">Import audio</button></div></article><article class="path-card class-path"><div class="path-kicker">02 / PASS IT ON</div><h2>Open classroom</h2><p>Choose a recording and the class range. Listen together, even offline.</p><button class="button primary" id="home-classroom">Open classroom</button></article></div><div class="heritage-stats"><div><strong id="story-total">0</strong><span>Stories collected</span></div><div><strong id="minutes-total">0 min</strong><span>Original voices</span></div><div><strong id="language-total">0</strong><span>Language labels</span></div><div class="storage-state"><b>Device storage</b><span>Cloud backup is not connected.</span></div></div></section><section id="collection"><div class="collection-heading"><div><span class="eyebrow">THE COLLECTION</span><h2 id="collection-title">Story library</h2><p id="collection-subtitle">Listen, review or prepare a story for learning.</p></div><label class="search"><span>⌕</span><input id="search" type="search" placeholder="Find a story…" aria-label="Find a story"></label></div><div class="filter-row"><div class="tabs">${["All stories", "Malawi", "Zambia"].map((s, i) => `<button data-filter="${s}" class="tab ${i === 0 ? "selected" : ""}">${s}</button>`).join("")}</div><button id="import" class="quiet">+ Import audio</button><input type="file" id="audio-file" accept="audio/*" hidden></div><div id="story-grid" class="story-grid"></div><button class="text-button" id="legacy-toggle" hidden>Earlier recordings</button></section><section class="values" hidden></section><footer><span>Pamchenga · A living memory, carried together.</span><span>Chichewa & Nyanja · Malawi & Zambia</span></footer></main></div><div id="toast" role="status"></div><dialog id="capture-dialog"><form id="capture-form"><div class="dialog-top"><span class="eyebrow">ADD TO THE CIRCLE</span><button type="button" class="close" data-close="capture-dialog" aria-label="Close">×</button></div><h2>Every story starts with a voice.</h2><p class="muted">Record with the storyteller’s permission. Rituals and ambient sounds are preserved.</p><div class="recorder"><div class="record-orb" id="record-orb">●</div><strong id="record-time">00:00</strong><span id="record-status">Take a moment. Gather your circle.</span><button type="button" id="toggle-record" class="button primary">Start recording</button></div><label>Story title<input name="title" required maxlength="160" placeholder="Give this memory a name"></label><div class="form-row"><label>Storyteller<input name="storyteller" required maxlength="120" placeholder="Who carries this story?"></label><label>Location<input name="location" required maxlength="160" placeholder="Village, city, country"></label></div><div class="form-row"><label>Language<select aria-label="Language" name="language" required><option value="">Choose language</option>${focusLanguageOptions()}</select></label><label>Recording country<select name="sourceCountry"><option value="">Not specified</option><option>Malawi</option><option>Zambia</option></select></label></div><label>Spoken variety (optional)<input name="speechVariety" maxlength="120" placeholder="Self-described dialect or local variety"></label><label>Community license<select aria-label="Community license" name="license"><option>Community Tribal Copyright</option><option>CC BY-NC-SA 4.0</option></select></label>${consentFields()}<p id="capture-error" class="error" role="alert"></p><button id="save" class="button primary wide" type="submit" disabled>Save story on this device</button></form></dialog><dialog id="detail-dialog"><div id="detail"></div></dialog>`;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
attachConsentNotices(
  $<HTMLFormElement>("#capture-form"),
  () =>
    $<HTMLSelectElement>("#capture-form [name=license]")
      .value as Story["license"],
);
mountLearningPanel(download);
const learningPanel = document.querySelector<HTMLElement>(".learning-panel")!;
const toolsPanel = document.createElement("details");
toolsPanel.className = "heritage-tools";
toolsPanel.innerHTML =
  "<summary>Educator tools and project information</summary>";
learningPanel.before(toolsPanel);
toolsPanel.append(learningPanel);
function launchClassroom() {
  void openClassroom(download, probeDuration, async () => {
    stories = await getStories();
    render();
  }).catch((e) =>
    toast(e instanceof Error ? e.message : "Could not open classroom."),
  );
}
$("#open-classroom").onclick = launchClassroom;
$("#desktop-classroom").onclick = launchClassroom;
$("#home-classroom").onclick = launchClassroom;
$("#hero-import").onclick = () => $("#import").click();
function render() {
  const focused = stories.filter(isFocusStory);
  const earlier = stories.filter((s) => !isFocusStory(s));
  const list = legacy ? earlier : focused;
  updateLearningMetrics(focused);
  $("#story-total").textContent = String(focused.length);
  $("#minutes-total").textContent =
    `${Math.round(focused.reduce((n, s) => n + s.duration, 0) / 60)} min`;
  $("#language-total").textContent = String(
    new Set(focused.map((s) => s.language.toLocaleLowerCase())).size,
  );
  const legacyButton = $("#legacy-toggle");
  legacyButton.hidden = earlier.length === 0 && !legacy;
  legacyButton.textContent = legacy
    ? "Back to Chichewa & Nyanja library"
    : `Earlier recordings (${earlier.length})`;
  $("#collection-title").textContent = legacy
    ? "Earlier recordings"
    : "Story library";
  $("#collection-subtitle").textContent = legacy
    ? "Preserved from the previous collection; not part of the focused classroom library."
    : "Listen, review or prepare a story for learning.";
  document.querySelectorAll<HTMLElement>("[data-filter]").forEach((b) => {
    b.hidden = legacy;
    b.classList.toggle("selected", b.dataset.filter === filter);
  });
  const visible = list.filter(
    (s) =>
      (legacy || filter === "All stories" || s.sourceCountry === filter) &&
      `${s.title} ${s.storyteller} ${sourceDescription(s)}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
  );
  $("#story-grid").innerHTML = visible.length
    ? visible
        .map(
          (s) =>
            `<button class="story-card" data-story="${esc(s.id)}"><div class="card-art"><div class="sound-bars">${Array.from({ length: 21 }, (_, i) => `<i style="height:${12 + ((i * 17) % 38)}px"></i>`).join("")}</div><b>▶</b></div><div class="card-info"><div class="card-meta">${esc(sourceDescription(s))} <span>· ${clock(s.duration)}</span></div><h3>${esc(s.title)}</h3><p>${esc(s.storyteller)}</p><div class="card-bottom"><span>● Saved on device</span><span>${new Date(s.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></div></div></button>`,
        )
        .join("")
    : `<div class="empty-state"><div class="empty-symbol">◌</div><h3>${list.length ? "No matching stories" : "The library is waiting for its first story."}</h3><p>${list.length ? "Try another title, storyteller or country." : "Record or import a real Chichewa or Nyanja story to begin."}</p><button class="text-button" id="empty-action">${list.length ? "Clear filters" : "Collect a story"} →</button></div>`;
  $("#empty-action")?.addEventListener("click", () => {
    if (list.length) {
      filter = "All stories";
      search = "";
      $<HTMLInputElement>("#search").value = "";
      render();
    } else openCapture();
  });
  document
    .querySelectorAll<HTMLButtonElement>("[data-story]")
    .forEach(
      (el) =>
        (el.onclick = () =>
          showStory(stories.find((s) => s.id === el.dataset.story)!)),
    );
}
$("#legacy-toggle").onclick = () => {
  legacy = !legacy;
  filter = "All stories";
  search = "";
  $<HTMLInputElement>("#search").value = "";
  render();
};
function openCapture() {
  pending = undefined;
  pendingHash = undefined;
  duration = 0;
  $<HTMLFormElement>("#capture-form").reset();
  $<HTMLButtonElement>("#save").disabled = true;
  $("#record-status").textContent = "Take a moment. Gather your circle.";
  $("#record-time").textContent = "00:00";
  $("#capture-error").textContent = "";
  $("#toggle-record").textContent = "Start recording";
  $("#record-orb").classList.remove("recording");
  $<HTMLDialogElement>("#capture-dialog").showModal();
}
async function probeDuration(blob: Blob): Promise<number> {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return 0;
    const ctx = new Ctor();
    try {
      const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
      return Number.isFinite(decoded.duration) ? decoded.duration : 0;
    } finally {
      void ctx.close();
    }
  } catch {
    return 0;
  }
}
async function startRecording() {
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      throw Error(
        "Recording requires a supported browser on HTTPS or localhost. You can import audio instead.",
      );
    stream = await Promise.race([
      navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: false,
          echoCancellation: false,
          autoGainControl: false,
        },
      }),
      new Promise<never>((_, reject) =>
        window.setTimeout(
          () =>
            reject(
              Error(
                "No answer from the microphone. Check the browser permission prompt, or use Import audio.",
              ),
            ),
          15000,
        ),
      ),
    ]);
    if (!$<HTMLDialogElement>("#capture-dialog").open) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    recorder = new MediaRecorder(stream);
    chunks = [];
    pending = undefined;
    $<HTMLButtonElement>("#save").disabled = true;
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      clearInterval(timer);
      duration = (Date.now() - started) / 1000;
      pending = new Blob(chunks, { type: recorder?.mimeType || "audio/webm" });
      pendingHash = hashAudio(pending);
      void pendingHash.catch(() => {});
      stream?.getTracks().forEach((t) => t.stop());
      $<HTMLButtonElement>("#save").disabled = !pending.size;
      $("#record-orb").classList.remove("recording");
      $("#record-status").textContent =
        "Recording ready. Add the story’s details below.";
      $("#toggle-record").textContent = "Record again";
    };
    recorder.start(1000);
    started = Date.now();
    timer = window.setInterval(() => {
      $("#record-time").textContent = clock((Date.now() - started) / 1000);
    }, 250);
    $("#record-orb").classList.add("recording");
    $("#toggle-record").textContent = "Stop recording";
    $("#record-status").textContent = "Listening. Let the whole story unfold.";
    $("#capture-error").textContent = "";
  } catch (error) {
    $("#capture-error").textContent =
      error instanceof Error && error.message
        ? error.message
        : "Microphone unavailable. You can import audio instead.";
    $("#record-status").textContent = "Take a moment. Gather your circle.";
    stream?.getTracks().forEach((t) => t.stop());
  }
}
$("#toggle-record").onclick = () => {
  if (recorder?.state === "recording") recorder.stop();
  else void startRecording();
};
for (const id of ["new-record", "hero-record"])
  $(`#${id}`).onclick = openCapture;
for (const btn of document.querySelectorAll<HTMLElement>("[data-close]"))
  btn.onclick = () => $<HTMLDialogElement>(`#${btn.dataset.close}`).close();
$<HTMLDialogElement>("#capture-dialog").addEventListener("close", () => {
  if (recorder?.state === "recording") recorder.stop();
  stream?.getTracks().forEach((t) => t.stop());
  clearInterval(timer);
});
$<HTMLFormElement>("#capture-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!pending?.size) return;
  const save = $<HTMLButtonElement>("#save");
  save.disabled = true;
  save.textContent = "Preserving your story…";
  try {
    if ((!Number.isFinite(duration) || duration <= 0) && pending)
      duration = await probeDuration(pending);
    const f = new FormData($<HTMLFormElement>("#capture-form"));
    const story: Story = {
      id: crypto.randomUUID(),
      title: String(f.get("title")).trim(),
      storyteller: String(f.get("storyteller")).trim(),
      location: String(f.get("location")).trim(),
      language: requireFocusLanguage(String(f.get("language")).trim()),
      ...captureSpeechMetadata(f),
      region: "Southern Africa",
      license: String(f.get("license")) as Story["license"],
      createdAt: new Date().toISOString(),
      duration,
      audio: pending,
      audioSha256: await (pendingHash ?? hashAudio(pending)),
      transcript: "",
      consent: readConsent(f, String(f.get("license")) as Story["license"]),
    };
    if (
      !story.title ||
      !story.storyteller ||
      !story.location ||
      !story.language
    )
      throw Error("Please complete all story details.");
    await saveStory(story);
    stories = await getStories();
    $<HTMLDialogElement>("#capture-dialog").close();
    render();
    toast("Story preserved on this device. Your original audio is intact.");
  } catch (error) {
    $("#capture-error").textContent =
      error instanceof Error
        ? error.message
        : "Could not save. Your recording is still available; try again.";
  } finally {
    save.disabled = false;
    save.textContent = "Save story on this device";
  }
});
$("#import").onclick = () => $<HTMLInputElement>("#audio-file").click();
$("#audio-file").addEventListener("change", async () => {
  const file = $<HTMLInputElement>("#audio-file").files?.[0];
  if (!file) return;
  if (!file.type.startsWith("audio/")) {
    toast("Please select an audio file.");
    return;
  }
  openCapture();
  pending = file;
  pendingHash = hashAudio(file);
  void pendingHash.catch(() => {});
  $<HTMLButtonElement>("#save").disabled = false;
  $("#record-status").textContent = `Imported: ${file.name}`;
  $<HTMLInputElement>("[name=title]").value = file.name.replace(/\.[^.]+$/, "");
  const url = URL.createObjectURL(file);
  const audio = new Audio();
  audio.preload = "metadata";
  audio.onloadedmetadata = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      duration = audio.duration;
      $("#record-time").textContent = clock(duration);
    }
    URL.revokeObjectURL(url);
  };
  audio.onerror = () => URL.revokeObjectURL(url);
  audio.src = url;
  void probeDuration(file).then((probed) => {
    if (probed > 0 && (!Number.isFinite(duration) || duration <= 0)) {
      duration = probed;
      $("#record-time").textContent = clock(duration);
    }
  });
  $<HTMLInputElement>("#audio-file").value = "";
});
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ritualTagsHtml(tags: string[] | undefined) {
  if (!tags?.length) return "";
  return `<p class="muted small-text">Ritual openings tagged in this transcript, from text cues only:</p><div class="detail-tags ritual-tags-list">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>`;
}
function showStory(s: Story) {
  if (playbackUrl) URL.revokeObjectURL(playbackUrl);
  playbackUrl = URL.createObjectURL(s.audio);
  $("#detail").innerHTML =
    `<div class="dialog-top"><span class="eyebrow">A STORY IN YOUR CIRCLE</span><button class="close" id="close-detail" aria-label="Close">×</button></div><h2>${esc(s.title)}</h2><p class="muted">${esc(s.storyteller)} · ${esc(s.location)}</p><audio controls src="${playbackUrl}"></audio><div class="detail-tags"><span>${esc(sourceDescription(s))}</span><span>Saved on device</span></div>${speechResearchFamily(s.language) ? '<p class="muted small-text">The original language and voice are preserved. Automatic Chichewa/Nyanja transcription is not validated; use the human review tools.</p>' : ""}<h3>Story passport</h3><p class="muted">Original audio fingerprint · SHA-256</p><code class="hash">${s.audioSha256}</code><p class="notice">C2PA signature pending. This fingerprint verifies file integrity; a configured C2PA signer is required for certified provenance and device signatures.</p><p class="muted">${esc(s.license)}</p><label>Transcript or storyteller’s notes<textarea id="transcript" rows="4" placeholder="Keep native spellings, tone marks, chants, and songs intact.">${esc(s.transcript)}</textarea></label><p class="muted small-text">Your notes stay separate from the Whisper draft below. Wisdom extraction still needs a localized model.</p><div id="ritual-tags">${ritualTagsHtml(s.ritualTags)}</div><div class="detail-actions"><button class="button primary" id="save-notes">Save notes</button><button class="button secondary" id="open-review">Listen and correct</button><button class="button secondary" id="open-translations">Translate the story</button><button class="button secondary" id="export-audio">Export audio</button><button class="button secondary" id="export-manifest">Export passport</button></div><form id="own-copy-form"><p class="muted small-text">Return the unchanged original audio and unsigned passport together. This does not authorize third-party sharing.</p><label class="consent"><input type="checkbox" name="returnToStoryteller" required> I am returning this copy to the storyteller or their claimed authorized representative, not sharing it with others.</label><button class="button secondary" type="submit">Give the storyteller their copy</button><p id="own-copy-status" role="status" class="small-text"></p></form><button class="text-button" id="sync-story">Queue for backup →</button><p class="muted small-text">Sync needs a configured /api/stories service. Queued stories stay on this device until acknowledged.</p><section class="consent-editor"><h3>Storyteller consent</h3><p class="muted small-text">Legacy stories have no recorded authorization. Preserve the story locally, and confirm each permitted use before sharing, backup or teaching. Consent updates are recorded on this device.</p><div id="consent-summary">${consentSummaryHtml(s)}</div><form id="consent-update-form">${consentFields(s.consent)}<button class="button secondary" type="submit">Save consent record</button><p id="consent-update-status" role="status"></p></form></section><button class="text-button danger" id="delete-story">Delete story from this device</button>`;
  attachLearningEditor(s, download, async (updated) => {
    s = updated;
    stories = await getStories();
    render();
  });
  attachWhisperEditor(s, requestSync, async (updated) => {
    s = updated;
    $("#ritual-tags").innerHTML = ritualTagsHtml(updated.ritualTags);
    stories = await getStories();
    render();
  });
  $("#open-review").onclick = () =>
    openReview(s, async (updated) => {
      s = updated;
      stories = await getStories();
      render();
    });
  $("#open-translations").onclick = () => {
    $<HTMLAudioElement>("#detail audio")?.pause();
    void openTranslations(
      s.id,
      async (updated) => {
        s = updated;
        stories = await getStories();
        render();
      },
      download,
    ).catch((e) =>
      toast(e instanceof Error ? e.message : "Could not open translations."),
    );
  };
  const consentForm = $<HTMLFormElement>("#consent-update-form");
  const updateConsentNotices = attachConsentNotices(
    consentForm,
    () => s.license,
    s.consent,
  );
  consentForm.onsubmit = async (event) => {
    event.preventDefault();
    const status = $("#consent-update-status");
    try {
      const consent = readConsent(new FormData(consentForm), s.license, false);
      const removed = withdrawnPermissions(s.consent, consent.permissions);
      const updated = await updateConsentRecord(s.id, consent);
      s = updated;
      stories = await getStories();
      render();
      updateConsentNotices(consent);
      $("#consent-summary").innerHTML = consentSummaryHtml(s);
      status.textContent =
        "Consent recorded locally. Prior consent retained in history." +
        (removed.length ? ` ${withdrawalNotice}` : "") +
        (commercialNeedsReview(consent)
          ? " Commercial use needs review; no complete agreement is recorded and commercial use is not permitted."
          : "");
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : "Could not save consent.";
    }
  };
  $("#close-detail").onclick = () =>
    $<HTMLDialogElement>("#detail-dialog").close();
  async function currentStory(): Promise<Story> {
    const current = (await getStories()).find((story) => story.id === s.id);
    if (!current) throw Error("Story is no longer available.");
    return current;
  }
  $("#export-audio").onclick = async () => {
    try {
      const current = await currentStory();
      download(sharedAudio(current), originalAudioFilename(current));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Export denied.");
    }
  };
  $("#export-manifest").onclick = async () => {
    try {
      const current = await currentStory();
      download(
        new Blob([JSON.stringify(sharedPassport(current), null, 2)], {
          type: "application/ld+json",
        }),
        `${current.id}.jsonld`,
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : "Export denied.");
    }
  };
  $<HTMLFormElement>("#own-copy-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    if (!new FormData(form).has("returnToStoryteller")) return;
    const button = form.querySelector<HTMLButtonElement>("[type=submit]")!;
    button.disabled = true;
    try {
      s = await recordOwnCopyExport(s.id);
      const copy = await storytellerCopy(s);
      download(copy, `${s.id}-storyteller-copy.zip`);
      $("#consent-summary").innerHTML = consentSummaryHtml(s);
      $("#own-copy-status").textContent =
        "Own-copy download requested and noted on this device. This is not proof of delivery or third-party sharing permission.";
    } catch (error) {
      $("#own-copy-status").textContent =
        error instanceof Error
          ? error.message
          : "Could not prepare the storyteller copy.";
    } finally {
      button.disabled = false;
    }
  };
  $("#save-notes").onclick = async () => {
    try {
      const transcript = $<HTMLTextAreaElement>("#transcript").value;
      const updated = await updateStoryMetadata(s.id, {
        transcript,
        ritualTags: tagTranscriptOpenings(transcript),
      });
      s = updated;
      stories = await getStories();
      $("#ritual-tags").innerHTML = ritualTagsHtml(s.ritualTags);
      toast("Notes saved on this device.");
    } catch {
      toast("Could not save notes. Please try again.");
    }
  };
  const deleteButton = $<HTMLButtonElement>("#delete-story");
  let deleteArmed = false;
  let disarmTimer = 0;
  deleteButton.onclick = async () => {
    if (!deleteArmed) {
      deleteArmed = true;
      deleteButton.classList.add("confirm");
      deleteButton.textContent =
        "Tap again to permanently delete this story and its drafts";
      disarmTimer = window.setTimeout(() => {
        deleteArmed = false;
        deleteButton.classList.remove("confirm");
        deleteButton.textContent = "Delete story from this device";
      }, 6000);
      return;
    }
    window.clearTimeout(disarmTimer);
    deleteButton.disabled = true;
    try {
      await deleteStory(s.id);
      stories = await getStories();
      $<HTMLDialogElement>("#detail-dialog").close();
      render();
      toast("Story deleted from this device.");
    } catch {
      deleteButton.disabled = false;
      toast("Could not delete the story. Please try again.");
    }
  };
  $("#sync-story").onclick = async () => {
    try {
      requirePermission(s, "backup");
      await queueStory(s.id);
      await requestSync();
      toast(
        "Queued locally. Sync will retry when the story service is available.",
      );
    } catch {
      toast("Could not queue the story. Try again.");
    }
  };
  $<HTMLDialogElement>("#detail-dialog").showModal();
}
$<HTMLDialogElement>("#detail-dialog").addEventListener("close", () => {
  $<HTMLAudioElement>("#detail audio")?.pause();
  if (playbackUrl) URL.revokeObjectURL(playbackUrl);
  playbackUrl = undefined;
});
$<HTMLInputElement>("#search").addEventListener("input", () => {
  search = $<HTMLInputElement>("#search").value;
  render();
});
document.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach(
  (el) =>
    (el.onclick = () => {
      filter = el.dataset.filter!;
      document
        .querySelectorAll("[data-filter]")
        .forEach((e) => e.classList.toggle("selected", e === el));
      render();
    }),
);
document.querySelectorAll<HTMLButtonElement>("[data-nav]").forEach(
  (el) =>
    (el.onclick = () => {
      current = el.dataset.nav!;
      legacy = false;
      document
        .querySelectorAll("[data-nav]")
        .forEach((e) => e.classList.toggle("active", e === el));
      $("#home-panel").hidden = current !== "Home";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }),
);
async function requestSync() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const syncRegistration = registration as ServiceWorkerRegistration & {
    sync?: { register(tag: string): Promise<void> };
  };
  if (syncRegistration.sync) {
    try {
      await syncRegistration.sync.register("pamchenga-sync");
    } catch {
      /* Foreground worker messages retry when Background Sync is denied. */
    }
  }
  registration.active?.postMessage({ type: "SYNC" });
}
function connection() {
  const online = navigator.onLine;
  $("#connection").innerHTML =
    `<i class="${online ? "" : "offline"}"></i> ${online ? "Local collection" : "Offline · local"}`;
  if (online) void requestSync().catch(() => {});
}
window.setInterval(() => {
  if (navigator.onLine) void requestSync().catch(() => {});
}, 30000);
window.addEventListener("online", connection);
window.addEventListener("offline", connection);
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installEvent: InstallEvent | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e as InstallEvent;
  $("#install").hidden = false;
});
$("#install").onclick = async () => {
  await installEvent?.prompt();
  if ((await installEvent?.userChoice)?.outcome === "accepted")
    $("#install").hidden = true;
};
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js", { type: "module" })
    .catch(() => toast("Offline caching is unavailable in this browser."));
void getStories()
  .then((data) => {
    stories = data;
    render();
  })
  .catch(() => {
    render();
    toast("Local storage is unavailable. Check browser storage permissions.");
  });
connection();
