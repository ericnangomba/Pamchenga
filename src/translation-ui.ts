import { escapeConsent as esc, permitted } from "./consent";
import { sharedTranslation } from "./story-exports";
import {
  sourceDescription,
  focusLanguageOptions,
  speechResearchFamily,
} from "./languages";
import { getStories, reviewTranslation, saveTranslationDraft } from "./storage";
import {
  nameKey,
  reviewedSource,
  sameSource,
  translationStatus,
  TRANSLATION_ATTESTATION,
} from "./translation";
import type { Story, StoryTranslation } from "./types";

export async function openTranslations(
  id: string,
  onSaved: (story: Story) => void | Promise<void>,
  download: (blob: Blob, name: string) => void,
) {
  if (document.querySelector("#translation-dialog")) return;
  let story = (await getStories()).find((s) => s.id === id);
  if (!story) throw Error("Story is no longer available.");
  const dialog = document.createElement("dialog");
  dialog.id = "translation-dialog";
  dialog.setAttribute("aria-labelledby", "translation-title");
  document.body.append(dialog);
  const audioUrl = URL.createObjectURL(story.audio);
  const player = document.createElement("audio");
  player.controls = true;
  player.src = audioUrl;
  player.setAttribute("aria-label", "Original recording");
  let selected: StoryTranslation | undefined;
  let dirty = false;
  let busy = false;
  let message = "";
  const status = () =>
    dialog.querySelector<HTMLElement>("#translation-status")!;
  const render = () => {
    const s = story!;
    const source = reviewedSource(s);
    const current = selected && sameSource(source, selected.source);
    const readOnly = !!selected && !current;
    const snapshot = selected?.source ?? source;
    dialog.innerHTML = `<div class="dialog-top"><span class="eyebrow">LANGUAGES · HUMAN REVIEW</span><button class="close" type="button" id="translation-close" aria-label="Close translations">×</button></div>
      <h2 id="translation-title">Translate the story</h2><p class="muted">${esc(s.title)} · Original: ${esc(sourceDescription(s))}</p>
      <p>Translation opens the circle to more listeners. It never changes the original recording or its native transcript. Drafts may be typed or pasted; Pamchenga does not generate translations here.</p>
      <div id="translation-player"></div><div class="translation-choices"><button type="button" class="button secondary" id="translation-new" ${source ? "" : "disabled"}>New translation</button>${(s.translations ?? []).map((t) => `<button class="button secondary" type="button" data-translation="${esc(t.id)}" aria-pressed="${t.id === selected?.id}">${esc(t.language)} · ${translationStatus(s, t) === "reviewed" ? "Reviewed" : translationStatus(s, t) === "source-changed" ? "Source changed" : "Draft"}</button>`).join("")}</div>
      ${!source ? '<p class="notice">First listen to and confirm the complete native-language transcript. Existing translations are preserved but cannot be used as reviewed text until the source is checked again.</p>' : ""}
      ${readOnly ? '<p class="notice">Historical translation. The original-language review changed. Start a new translation from the current source; this older text is not eligible for classroom use.</p>' : ""}
      ${snapshot ? `<details open class="translation-source"><summary>Native-language source · checked by ${esc(snapshot.signoff.reviewer)}</summary>${snapshot.segments.map((part, i) => `<div><b>Part ${i + 1}</b><p>${esc(part.text)}</p>${part.culturalNote ? `<p class="muted">Cultural note: ${esc(part.culturalNote)}</p>` : ""}</div>`).join("")}</details>` : ""}
      ${source || selected ? `<form id="translation-form"><label>Target language${selected ? `<input name="language" readonly value="${esc(selected.language)}">` : `<select name="language" required><option value="">Choose a translation language</option><option>English</option>${focusLanguageOptions()}</select>`}</label><label>Translator / draft author<input name="translator" required maxlength="120" value="${esc(selected?.translator ?? "")}" ${selected ? "readonly" : ""}></label><label>Draft origin<select name="origin" ${selected ? "disabled" : ""}><option value="human-authored" ${selected?.origin !== "imported-ai-draft" ? "selected" : ""}>Human-authored</option><option value="imported-ai-draft" ${selected?.origin === "imported-ai-draft" ? "selected" : ""}>AI-assisted draft (imported with permission)</option></select></label><label>Complete translation<textarea name="text" required rows="7" maxlength="100000" placeholder="Translate faithfully. Leave original idioms and chants where appropriate.">${esc(selected?.text ?? "")}</textarea></label><label>Meaning, idioms and cultural context<textarea name="culturalContext" rows="4" maxlength="20000">${esc(selected?.culturalContext ?? "")}</textarea></label><label class="consent"><input type="checkbox" name="unresolved" ${selected?.unresolved ? "checked" : ""}> Unresolved words or cultural meanings remain.</label>${readOnly ? "" : '<button class="button primary" type="submit">Save translation draft</button>'}</form>${selected?.initialDraft && selected.initialDraft !== selected.text ? `<details><summary>Original draft kept for comparison</summary><p class="translation-text">${esc(selected.initialDraft)}</p></details>` : ""}` : ""}
      ${selected && current ? `<section class="translation-review"><h3>Independent bilingual review</h3>${selected.review ? `<p class="notice">Reviewed by ${esc(selected.review.reviewer)} on ${esc(selected.review.reviewedAt.slice(0, 10))}. Editing clears this review. Attestations are not independent proof of accuracy.</p><button class="button secondary" type="button" id="share-translation">Export reviewed translation</button><p class="muted small-text">${permitted(s, "share") ? "For sharing within recorded community conditions only." : "Sharing permission is not recorded. This export requires separate permission."}</p>` : `<form id="translation-review-form"><label>Bilingual reviewer's name<input name="reviewer" required maxlength="120" autocomplete="off"></label><label class="consent"><input name="attested" type="checkbox" required> ${TRANSLATION_ATTESTATION}</label><button class="button primary" type="submit" ${selected.unresolved ? "disabled" : ""}>Confirm translation review</button></form>`}</section>` : ""}<p id="translation-status" class="small-text" role="status">${esc(message)}</p><p class="muted small-text">This workspace is device-local. Permission to translate, share or teach is not inferred from recording permission. Do not send private story text to another AI service without separate permission.</p>`;
    dialog.querySelector("#translation-player")!.append(player);
    dialog
      .querySelector("#share-translation")
      ?.addEventListener("click", async () => {
        if (!selected || busy) return;
        if (dirty) {
          status().textContent = "Save and re-review edits before exporting.";
          return;
        }
        busy = true;
        freeze(true);
        try {
          const current = (await getStories()).find((s) => s.id === id);
          const latest = current?.translations?.find(
            (t) => t.id === selected!.id,
          );
          if (!current || !latest || latest.revision !== selected.revision)
            throw Error("Translation changed. Reopen before exporting.");
          download(
            new Blob([sharedTranslation(current, selected.id)], {
              type: "text/markdown;charset=utf-8",
            }),
            `${id}-${selected.id}-translation.md`,
          );
          status().textContent =
            "Reviewed translation exported for recorded sharing permission only.";
        } catch (e) {
          status().textContent = (e as Error).message;
        } finally {
          busy = false;
          freeze(false);
        }
      });
    if (readOnly)
      dialog
        .querySelectorAll<
          HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        >(
          "#translation-form input, #translation-form textarea, #translation-form select",
        )
        .forEach((x) => (x.disabled = true));
    dialog
      .querySelector("#translation-close")!
      .addEventListener("click", () => {
        if (
          (!dirty && !busy) ||
          (!busy && confirm("Discard unsaved translation edits?"))
        )
          dialog.close();
      });
    dialog
      .querySelector("#translation-new")!
      .addEventListener("click", () => switchTo(undefined));
    dialog
      .querySelectorAll<HTMLButtonElement>("[data-translation]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            switchTo(
              s.translations?.find((t) => t.id === b.dataset.translation),
            )),
      );
    const form = dialog.querySelector<HTMLFormElement>("#translation-form");
    form?.addEventListener("input", () => {
      dirty = true;
      status().textContent = "Unsaved changes. Save before review.";
    });
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!source || readOnly || busy) return;
      const data = new FormData(form);
      const language = String(data.get("language") ?? "");
      if (
        !selected &&
        language !== "English" &&
        !speechResearchFamily(language)
      ) {
        status().textContent =
          "Choose English or a Chichewa/Nyanja language label.";
        return;
      }
      const input = {
        language,
        translator: String(data.get("translator") ?? ""),
        origin:
          selected?.origin ??
          (data.get("origin") === "imported-ai-draft"
            ? ("imported-ai-draft" as const)
            : ("human-authored" as const)),
        text: String(data.get("text") ?? ""),
        culturalContext: String(data.get("culturalContext") ?? ""),
        unresolved: data.has("unresolved"),
      };
      busy = true;
      freeze(true);
      try {
        story = await saveTranslationDraft(id, source, input, selected);
        selected =
          story.translations!.find(
            (t) =>
              sameSource(t.source, source) &&
              nameKey(t.language) === nameKey(input.language),
          ) ?? story.translations!.at(-1);
        dirty = false;
        message = "Draft saved on this device. Independent review is required.";
        await onSaved(story);
        render();
      } catch (e) {
        status().textContent = (e as Error).message;
      } finally {
        busy = false;
        freeze(false);
      }
    });
    const reviewForm = dialog.querySelector<HTMLFormElement>(
      "#translation-review-form",
    );
    reviewForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!selected || busy) return;
      if (dirty) {
        status().textContent = "Save the edited draft before review.";
        return;
      }
      const data = new FormData(reviewForm);
      busy = true;
      freeze(true);
      try {
        story = await reviewTranslation(
          id,
          selected,
          String(data.get("reviewer") ?? ""),
          data.has("attested"),
        );
        selected = story.translations!.find((t) => t.id === selected!.id);
        message =
          "Independent review recorded. Only this current reviewed version can appear in classroom mode.";
        await onSaved(story);
        render();
      } catch (e) {
        status().textContent = (e as Error).message;
      } finally {
        busy = false;
        freeze(false);
      }
    });
  };
  function freeze(on: boolean) {
    if (on)
      dialog
        .querySelectorAll<
          | HTMLButtonElement
          | HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
        >("button, input, textarea, select")
        .forEach((x) => {
          if (!x.disabled) {
            x.dataset.busy = "1";
            x.disabled = true;
          }
        });
    else
      dialog
        .querySelectorAll<
          | HTMLButtonElement
          | HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
        >("[data-busy]")
        .forEach((x) => {
          x.disabled = false;
          delete x.dataset.busy;
        });
  }
  function switchTo(next?: StoryTranslation) {
    if (busy || (dirty && !confirm("Discard unsaved translation edits?")))
      return;
    selected = next;
    dirty = false;
    message = "";
    render();
  }
  dialog.addEventListener("cancel", (e) => {
    if (busy || (dirty && !confirm("Discard unsaved translation edits?")))
      e.preventDefault();
  });
  dialog.addEventListener(
    "close",
    () => {
      player.pause();
      URL.revokeObjectURL(audioUrl);
      dialog.remove();
    },
    { once: true },
  );
  // Existing newest translation when available, otherwise start a new draft.
  selected = story.translations?.at(-1);
  render();
  dialog.showModal();
}
