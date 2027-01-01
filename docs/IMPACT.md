# Education impact: from an elder's voice to a listening lesson

## Who benefits and how

The initial intended beneficiaries are teachers and community facilitators working with Chichewa-speaking learners in Malawi, especially where mobile data is costly or connectivity intermittent. Elders and storytellers receive explicit attribution and retain the original recording and selected community license. The focused edition supports the Chichewa/Nyanja family in Malawi and Zambia, with locally authored interpretation.

## Concrete classroom journey

1. With permission, a facilitator records or imports an elder's story and credits its source.
2. The original audio and metadata are saved on the device for offline playback.
3. The teacher opens Classroom, chooses the consented recording or imports an audio file, selects the class range, and confirms suitability before playing the original.
4. Optionally the teacher writes a learning objective, native proverb, meaning, discussion question and activity and prepares a credited handout under its separate permission and suitability gates. These are human-authored materials, not automated cultural judgments.
5. Learners listen, discuss the proverb in their own language, and retell or illustrate its lesson. The facilitator can record the number of sessions delivered.
6. When hosted on Netlify or another HTTPS static host, the facilitator can install the PWA and revisit cached assets offline. Stories and lesson cards remain local to that browser; public hosting does not publish private recordings.

## What the app measures

The learning panel counts locally saved lesson cards, distinct languages with lessons and facilitator-reported sessions. These are device-local activity indicators, not unique learners, verified school attendance, community reach or demonstrated learning gains. No fictional impact numbers or partnerships are displayed.

## Outcomes to validate in a future pilot

With an actual consenting school/community partner: assess teacher preparation time, lesson reuse, learner oral retelling/comprehension, native-language confidence and storyteller satisfaction. Establish baseline and follow-up measures with the community before claiming improved outcomes. No pilot has been run or learning improvement measured in this repository.

## Limits

Browser storage may be evicted; export originals and lesson cards for backup. Classroom permission is a facilitator attestation, not a legal clearance service. A chosen license can still impose additional community conditions. Offline lesson preparation works now; Whisper transcription now has an optional self-hosted backend but needs downloaded weights and human review; C2PA signing and remote sync still need their external services. Netlify static hosting does not implement the optional `/api/stories` endpoint, and deployment provides no analytics or education outcome evidence.

## Hosted-transcription rollout

The selected Netlify/Groq pilot can reduce a facilitator's manual transcription work while preserving local audio and human review. A circle organizer supplies a pilot access code and enables server-side provider credentials; the app asks explicit permission to send each recording to Groq. Hosted transcription is limited to 4 MiB originals by the gateway. Longer recordings still work for local listening, notes and lessons, and the optional Python mode supports larger transcription uploads. This size/hosting tradeoff is explicit, not an invented claim that all long storytelling sessions can already be transcribed through Netlify. Hosted recognition awaits live credentials; no additional school adoption or learning-outcome evidence is claimed.

## Storyteller return and benefit conditions — 10 November 2026

Storytellers can receive a ZIP of their original and unsigned passport through an explicit return-only action without granting third-party sharing. Attribution wording and benefit conditions are recorded separately from restrictions and carried into passports; credit wording and benefit conditions also appear in lesson handouts. Commercial use requires an attested agreement in addition to its checkbox, and missing historical agreements are surfaced for review. These are local records and permission checks, not verified delivery, legal clearance, benefit payments, measured economic outcomes or community validation. CC license conflicts and the limits of withdrawing already distributed copies are disclosed. No new adoption or education-outcome claims are made.

## 2027 classroom foundation

The 2026/27 Malawi government programme-based budget (p. 186) reports MIE work on four P-Class learning areas: oral language development, English, Chichewa and Arts. Pamchenga makes them selectable as proposed teaching areas (not official approval). For lower primary the selected learning area still needs mapping to the relevant school syllabus, under educators' guidance. [Government budget](https://finance.gov.mw/documents/uploads/2026-06/Doc_52026-27ProgramBasedBudgetDocument-SubventedOrganisations.pdf#page=186). Malawi has also documented [Chewa, Tumbuka and Nkhonde folktales and proverbs](https://ich.unesco.org/en/assistances/safeguarding-of-nkhonde-tumbuka-and-chewa-proverbs-and-folktales-01060) through an earlier UNESCO-supported effort. This is precedent, not a partnership with Pamchenga.

The classroom selector lists saved stories with current teaching permission; teachers select a class range and attest suitability for the session. A separately reviewed learning card, handout and current human-reviewed translations are optional. Quick imports preserve original audio and require express permission to store and teach. No individual learner accounts or child recordings are required. Teacher reviews and named translation attestations are local self-reports, not verified identity or guarantees of correctness. Start with 10–20 actual consented and community-reviewed stories (not shipped as fictional examples), two willing schools and approved educators, with an educator review of age suitability, dialects, cultural meaning, and curriculum mapping. Evaluate time needed to prepare a class, successful offline sessions, listening/retelling and teacher feedback in aggregate. Do not gather identifiable learner details in the pilot without appropriate authorization and protections. No field trial, measured benefits or approval has occurred yet.

## Zambia extension

Zambia's Ministry of Education publishes separate [ECE (ages 3–5)](https://www.edu.gov.zm/wp-content/uploads/2025/02/EARLY-CHILDHOOD-EDUCATION-Syllabi-3-to-5-Year-5-02-2024-FINAL-CORRECTED-FOR-PRINTING-23.pdf#page=6) and [lower-primary Grades 1–3](https://www.edu.gov.zm/wp-content/uploads/2025/04/LOWER-PRIMARY-SYLLABI-GRADE-1-3-FINAL-CAMERA-REDY-1.pdf#page=9) syllabi, with Literacy and Language (Zambian languages and English), and Creative and Technology Studies among their areas. The [Directorate of Curriculum Development](https://www.edu.gov.zm/?page_id=1142) lists Cinyanja modules for ECE and Grade 1. Pamchenga's suggested country profile supports these storytelling-related areas without importing textbook material or claiming official syllabus-level approval. The education profile is distinct from the chosen recorded language/variety, so permissioned cross-border use remains possible. For arts, teachers may adapt the listening/retelling/drawing/performance activities to local context; neither learner identities nor child voices are necessary. No Zambian school pilot or endorsement has taken place.
