# Pamchenga | African Oral Heritage & Learning

An offline-first TypeScript PWA focused on Chichewa and Nyanja oral heritage in Malawi and Zambia. Record or import audio, retain its original bytes, store metadata in IndexedDB, listen locally, add native-language notes, and export audio and unsigned JSON-LD passports.

## Focused interface

The original desktop and mobile layout, visual identity, palette and call-and-response entry are retained. The regional Atlas is removed; the original phone navigation now opens Classroom in its place. Source language selection is limited to the Chichewa/Nyanja family. Recording country can be Malawi, Zambia or unspecified; the old regional metadata stays internal for compatibility. Earlier unrelated recordings remain on the original device, accessible from a separate archive, and are not listed or playable in the focused classroom. No language or country is inferred or silently rewritten. English remains an optional human-reviewed translation target. Device backup is not connected; the redesign does not enable cloud preservation or validate ASR.

## Deploy to Netlify

Connect this repository to a Netlify site and use the settings in `netlify.toml`: Netlify installs dependencies with `npm ci`, runs `npm run build`, and publishes `dist`. The `public/_headers` file sets security and service-worker revalidation headers and is included in the production output for both Git-connected and manual deployments. The site is a static PWA; its service worker and microphone capture require HTTPS, which Netlify provides. Netlify now builds the protected hosted-Whisper gateway; configure its server-side runtime secrets as described in [netlify/README.md](netlify/README.md). The optional `/api/stories` sync backend, C2PA signing and remote story storage remain separate integrations. Story audio and lesson records remain in each browser's IndexedDB.

The repository also includes `pamchenga-preview.zip` for manual deployment: extract it and drag the extracted contents (with `index.html` at the root) to https://app.netlify.com/drop. Regenerate the ZIP from `dist` after application changes. Static ZIP uploads do not deploy Netlify Functions; use a Git-connected deployment for hosted transcription.

GitHub **Code → Download ZIP** downloads the source repository, including this deployment ZIP. To develop the source, follow the steps below.

## Develop

Use Node.js 22.12+ (validated with Node 24), then:

```sh
npm ci
npm run dev
```

Microphone, Web Crypto and service workers require HTTPS or localhost. Allow microphone access when recording. The browser captures with noise suppression, echo cancellation and automatic gain disabled. Device hardware may still apply processing. Obtain storyteller permission and choose appropriate community licensing. Audio is kept locally until the user explicitly queues it for sync. Browser storage can be evicted: export important originals and passports for backup.

## Validate

```sh
npm test
npm run build
npm run preview
node tests/browser.mjs
```

The browser integration check uses Playwright Chromium and fake microphone input, exercising capture, hashing, reload persistence, notes, export, retry scheduling, offline shell loading and mobile overflow. The preview server must be running. If Chromium is installed at a non-default path, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable before running the test. Service workers cache the application shell and production assets at installation so the first controlled page can reload offline; use the production build when verifying offline behavior. Development HMR is not an offline production workflow.

## Pipeline boundaries

See `AGENTS.md` and `.agents/skills/pamchenga-orchestrator/SKILL.md`.

- `opening-agent`: timestamped transcript ritual tagging in the first 30 seconds. It does not perform acoustic recognition.
- `folklore-agent`: typed contracts for localized transcription and structured wisdom extraction. Whisper Large V3/Turbo transcription is available through the protected Netlify/Groq gateway or optional self-hosted Python backend; weights are not bundled.
- `provenance-agent`: real browser SHA-256 over original bytes and unsigned JSON-LD origin metadata; typed interfaces for real signing and content-addressable storage.

`audio-storage-mcp` and `c2pa-signer-mcp` were unavailable during implementation. Browser IndexedDB is the storage fallback. C2PA embedding, certificate validation, device signing and IPFS/Arweave publication require configured integrations. Whisper supports a protected hosted gateway and a separate self-hosted backend. Hosted mode requires server-side Groq credentials; self-hosted mode requires downloaded weights. A SHA-256 fingerprint alone is not a C2PA credential; JSON-LD passports explicitly state unsigned status.

## Optional sync service contract

Only the service worker sends network sync requests. The UI first commits recordings and metadata to IndexedDB, then queues selected stories in a separate durable transaction. Failed requests retain the job with exponential backoff capped at one hour. Background Sync retries where supported; online events and a periodic foreground tick also ask the worker to drain due jobs. Jobs survive reloads. A closed app in a browser without Background Sync retries on the next visit.

Provide a same-origin `POST /api/stories` endpoint accepting multipart `audio` and JSON `metadata`. Honor `Idempotency-Key` to avoid duplicate stories. Return JSON `{ "id": "<story id>", "audioSha256": "<verified audio hash>" }` only after durable storage and verification. Static hosting alone has no sync endpoint: stories stay queued, never falsely marked synced. Add authentication, access controls, consent-aware sharing and server-side validation before exposing this service. C2PA signing must be performed by a real configured signer and verified before showing a signed state.

The install action appears when the browser offers installation; supported browsers also offer installation through their own menu. No remote fonts or assets are required.

Deployment exposes a static build only. It does not configure a custom domain, connect a Netlify account, or provision a sync API.

## Education workflow and Codex evidence

The intended initial use case is teachers and community facilitators working with Chichewa- and Nyanja-speaking learners in Malawi and Zambia where connectivity is intermittent. See [the impact model](docs/IMPACT.md) for beneficiaries, the concrete classroom journey, meaningful activity indicators and limitations. No school partnership or measured learning gain is claimed.

Open a saved story and use **Prepare a learning card** to write an audience, objective, native proverb and meaning, discussion question and activity. Cards remain editable offline and persist in IndexedDB with their source story. Separate classroom permission is required before exporting a credited Markdown handout. Unsaved changes must be saved before export. Recording permission alone does not grant classroom use. The learning panel counts device-local lesson cards, languages with lessons and facilitator-reported sessions; it does not invent learner reach or outcomes.

The app’s **Built with Codex** panel exposes the actual [plan](docs/PLAN.md), [architecture rules](AGENTS.md), [review evidence](docs/REVIEW.md), [impact documentation](docs/IMPACT.md) and reusable development skill. Export its engineering handoff to continue work with Codex. The handoff contains public repository context only, no private story or lesson data. This is evidence of Codex’s development workflow; no live Codex agent is embedded in the browser. Repository planning was used; special UI plan mode and parallel agents are not claimed.

## Whisper Large V3 / Turbo transcription

Open a saved story and find **Transcribe with OpenAI Whisper**. Select Turbo or Large V3 and spelling cues; automatic detection is the only hint offered for this edition, and grant permission to send the original audio to the configured server. The request is saved in IndexedDB before the service worker sends it. Uploads and polls retry durably. Generated drafts retain timestamps and stay separate from handwritten notes until reviewed; the app appends approved text without overwriting existing notes. Opening ritual cues use timestamped text matching, not independent acoustic detection.

For the selected site https://pamchenga.netlify.app/, follow [Netlify activation instructions](netlify/README.md): the function calls Groq's hosted Whisper models, with a server-side provider key and a separate pilot access code. Original hosted uploads are capped at 4 MiB, never cropped, and require explicit Groq permission. Missing access pauses the local queue; credentials are not persisted in jobs. The hosted function and browser flow have passed fixture-based tests; a real Groq request still requires secure runtime configuration.

The optional [self-hosted Python backend](server/README.md) retains a 100 MiB upload limit and needs downloaded weights. After network access was enabled, genuine Turbo (8.1 seconds) and Large V3 (12.1 seconds) API tests passed on OpenAI's public English test sample; Turbo also passed the actual full PWA workflow. PyAV is pinned to the compatible 16.1.0 release. No OpenAI API key is needed for self-hosting. The multilingual models cover 99+ languages with variable accuracy; not every African language has an explicit hint. These checks are not field validation across African languages. The old static ZIP alone cannot deploy hosted functions.

## Storyteller copies, conditions and agreements

The return-only **Give the storyteller their copy** action downloads the unchanged original and unsigned passport together in a ZIP, with an explicit return-only confirmation and a local download-request note. It does not need sharing permission; the separate audio/passport exports still do. Consent v2 records attribution wording, benefit conditions and specific commercial agreement parties/date/terms. A commercial checkbox alone remains ineffective and is flagged for review. Capture and consent editing explain public CC license conflicts and authorization; withdrawing prior permission warns that exported copies cannot be recalled. All records stay local, remain self-reported/unverified and provide no legal verification, payment mechanism or guaranteed delivery. See [docs/CONSENT.md](docs/CONSENT.md) for the schema, migration, gates and limits.

## Classroom edition and translations (work-in-progress pilot phase)

Pamchenga's **Classroom** workspace is a device-local, teacher-controlled story circle. Choose a saved recording with current teaching permission or import a local audio file, select a class range, confirm suitability, then open the classroom and play the unchanged original. Direct imports record specific local-storage and classroom-teaching permission; no other rights are inferred. Importing the same fingerprint does not overwrite existing consent. No lesson card or transcription is required. A matching, completed and separately permitted learning card and its credited handout are optional. No learner accounts, names, child recordings, claimed school partnerships or verified outcomes. The country profiles are proposed learning-area connections, not approved curriculum materials.

**Translate the story** opens a separate local workspace alongside the original voice and native-language reviewed segments. Save a human-authored translation or paste a permitted AI-assisted draft in English or a Chichewa/Nyanja language label, keep cultural notes and mark unresolved issues. A separately named bilingual reviewer must check the complete translation against the source and attest that no issues remain. Editing the translation removes the attestation; editing/reconfirming the native transcript makes the older translation historical and unavailable for reviewed use. Drafts and historical versions stay on the device. Classroom mode and its handout include only a selected reviewed translation; audio-only teaching is possible without transcription. Sharing a reviewed translation outside the classroom requires separate sharing permission. Neither authorship nor review identity is independently authenticated; no automatic translation/model provider is connected by this change, and no audio/text is sent by these features. Follow community restrictions and return originals to storytellers.

See [Chichewa ASR benchmark](benchmarks/README.md) for reproducible evaluation instructions and limits. This is a separate research task and does not change the protected Whisper service or claim support for all African languages.

For field evaluation and adoption, see the [proposed classroom pilot guide](docs/CLASSROOM-PILOT.md).

### Malawi and Zambia

The Classroom workspace now offers country-specific suggested learning areas and school stages: Malawi P-Class/lower primary and Zambia ECE (ages 3–5)/Grades 1–3. The teacher selects the education country separately from the speaker's recording origin. Zambia's Ministry of Education publishes [ECE syllabi](https://www.edu.gov.zm/wp-content/uploads/2025/02/EARLY-CHILDHOOD-EDUCATION-Syllabi-3-to-5-Year-5-02-2024-FINAL-CORRECTED-FOR-PRINTING-23.pdf#page=6), [lower-primary syllabi](https://www.edu.gov.zm/wp-content/uploads/2025/04/LOWER-PRIMARY-SYLLABI-GRADE-1-3-FINAL-CAMERA-REDY-1.pdf#page=9) and [Cinyanja teaching modules](https://www.edu.gov.zm/?page_id=1142). These links inform the suggested areas, not official alignment or approval. Learners gather around the original voice, with educator-reviewed age suitability and local sharing permissions intact.

Record the chosen language name as spoken: Chichewa, Nyanja, Cinyanja, Chinyanja or Chewa. The optional country and self-described variety accompany the original fingerprint and textual review. The names share a research code (`nya`) for model evaluation, not a replacement for the speaker's identity or an API language hint. Translation/localization between the recorded names remains possible, but independently reviewed with cultural context. Old records do not acquire inferred origins. The current app does not claim validated automatic Chichewa or Zambian Nyanja transcription.
