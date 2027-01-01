import assert from "node:assert/strict";
import test from "node:test";
import {
  focusLanguages,
  isFocusStory,
  requireFocusLanguage,
} from "../src/languages";
test("recording scope preserves the original Chichewa/Nyanja family labels and denies unrelated capture labels", () => {
  for (const language of focusLanguages) {
    assert.equal(requireFocusLanguage(language), language);
    assert.equal(isFocusStory({ language }), true);
  }
  for (const language of ["English", "Kiswahili", "Lingala", ""]) {
    assert.throws(() => requireFocusLanguage(language));
    assert.equal(isFocusStory({ language }), false);
  }
  assert.equal(isFocusStory({ language: "cinyanja" }), true); // historic casing is not rewritten
});
