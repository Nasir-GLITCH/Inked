# Decision records

Short records of choices that affect architecture or future maintenance. Newest last.

## ADR-001 — Name

The product is **Inked**. Designs that say "Inkslate" are superseded. (Owner decision, 2026-10-26.)

## ADR-002 — No end-to-end encryption

End-to-end encryption is not required. Data is encrypted in transit (HTTPS) and at rest by the provider. Consequences: server-side search and AI synthesis are possible; no vault key recovery problem; the designs' "RSA-4096 / AES-256 / Zero Cloud" copy must not ship. Any privacy claim in the UI must describe what the app actually does.

## ADR-003 — Android first, iOS-compatible

Owner develops on Windows with no Mac and wants a minimum budget. Android is built and tested first (local builds are free; Play Console is a one-time fee). iOS requires a paid Apple Developer account for any device install or release, so it is deferred. Code must stay iOS-compatible. Sign in with Apple is only required once iOS ships with Google sign-in.

## ADR-004 — TypeScript

TypeScript (strict) from day one, by owner decision. The project rule against introducing TypeScript into an existing JavaScript project does not apply (greenfield).

## ADR-005 — English only

English-first. No Greek/Latin OCR or localisation in the first release. UI strings should still be kept out of deep logic so localisation stays possible.

## ADR-006 — Free app, Pro-ready

The app launches free. To make a later Pro tier cheap to add: store a plan/entitlement on the user profile from the first schema, and gate features through a single `hasEntitlement()` helper rather than ad-hoc checks. Billing integration (e.g. RevenueCat) is deferred. Cost control: AI synthesis has a per-user daily quota enforced server-side from day one, because every call costs money.

## ADR-007 — OCR on device (provisional)

On-device OCR avoids per-scan cost, which suits a free app and a minimal budget. Provisional until the M1 spike measures accuracy on real pages.

## ADR-008 — Accepted `npm audit` findings (tooling only)

`npm audit` reports high-severity advisories in `@expo/cli` (via `node-forge` and `zod`). These are in the dev server / build tooling, not in the shipped app bundle. The suggested `npm audit fix --force` downgrades Expo to v44 and must **not** be applied. Revisit when a newer SDK patch is released.

## ADR-009 — Test files never live under `src/app/`

Expo Router treats every file under `src/app/` as a route and bundles it. A test file there broke the production bundle. Screens live in `src/features/<name>/` and route files are one-line re-exports.

## ADR-010 — Icon imports

Import icons from the family path (`@expo/vector-icons/MaterialIcons`), not the package root. The root import bundled every icon font and roughly doubled the export size (8.3 MB vs 4.3 MB measured).

## ADR-011 — Account deletion lives in an edge function

Deleting an auth user needs the Supabase secret key, which must never ship in the app. The `delete-account` edge function (`verify_jwt = true`) re-validates the caller's token and deletes only that user; the id is never read from the request body. `public.profiles` is removed by `ON DELETE CASCADE`. **Whenever a table or storage bucket with user data is added, this function must also delete that data** (cascade it, or delete it explicitly) and a test must prove it. Play Store and App Store both require in-app account deletion.

## ADR-012 — Entitlements are server-controlled

`profiles.plan` (`free` | `pro`) is readable by the user but writable only with the server-side key (column-level grant: clients can update `display_name` only). The app maps any unknown value to `free`. Feature gating must go through one helper (to be added with the first gated feature), and sensitive limits (such as the AI daily quota) are enforced on the server, never only in the app.

## ADR-013 — Session handling and route guards

- The session is stored encrypted: an AES key in the device keystore (`expo-secure-store`), the encrypted session in AsyncStorage (SecureStore alone cannot hold a full session). Tokens refresh only while the app is in the foreground.
- Navigation uses `Stack.Protected` driven by auth state. Guards only choose which screens the user sees; **access to data is enforced by RLS**, never by the guards.
- Auth failures are mapped to a small set of safe messages. Raw server messages are never shown, and passwords, tokens and emails are never logged.
- `EXPO_PUBLIC_*` values are bundled into the app and public. Only the Supabase URL and the **publishable** key belong there.

## ADR-014 — Auth screen deviations from the supplied designs (pending owner approval)

The Sign In and Create Account designs contain items that are false for this product or not buildable yet. They are **omitted or reworded in code but not yet approved by the owner**:

| Design element                                                    | Built as                             | Reason                                                                     |
| ----------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| "Master Key (Password)", "End-to-End Encrypted", "AES-256" labels | "Password" with no encryption claims | ADR-002: no E2EE, claims would be false                                    |
| "Local On-Device OCR · Zero Cloud" toggle                         | Omitted                              | Images will sync to cloud storage; claim would be false                    |
| "Daily E-Paper Digest" toggle                                     | Omitted                              | E-paper / Kindle features were dropped                                     |
| Apple ID button                                                   | Omitted                              | Android first (ADR-003)                                                    |
| Google button                                                     | Omitted                              | Needs Google OAuth set up in Google Cloud and Supabase first               |
| "Forgot password?" link                                           | Omitted                              | Needs an email-link and deep-link flow; must be built before launch        |
| "Unlock with Face ID" card                                        | Omitted                              | Belongs to the app-lock feature, not built yet                             |
| Top bar with back arrow and person icon on the auth screens       | Omitted                              | Nothing to go back to; the person icon had no destination while signed out |
| "AI SYNTHESIS" chip and ring on the logo                          | Omitted                              | Decoration; real logo asset not supplied yet (placeholder icon used)       |
| Footer "Inkslate Technical Protocol v3.4.1"                       | "Inked v<app version>"               | Name decision (ADR-001)                                                    |
| Privacy/terms line only on Sign In                                | Shown on both screens                | Consent is needed at sign-up                                               |

Profile screen: only the identity header, Sign out and Delete account are built so far. Delete account is not in the design but is required by the stores. Stats, storage meter, OCR engine and preference rows wait for the features that feed them.

## ADR-015 — OCR approach and page scanner

- **Recognition:** Google ML Kit text recognition (Latin script, bundled model, fully offline, free) through a small local Expo module, `modules/inked-ocr` (Android only for now). Existing React Native wrappers do not return confidence scores, which the Transcription Editor needs to mark uncertain words, so the module returns text, line and word frames, line angle and per-line/per-word confidence. The native result is treated as untrusted and validated with zod in `src/features/ocr/recognitionSchema.ts`.
- **Scanning:** Google's ML Kit Document Scanner through `react-native-document-scanner-plugin` (pinned at 2.0.4). It gives automatic edge detection, deskew and cleanup without building a camera screen yet. The custom camera screen from the design comes later.
- **Known limits of the scanner plugin:** no import from the gallery; requires Google Play services; version 2.0.4 can leave the promise unresolved if the scanner returns an unexpected result code. Any of these may push us to a custom camera sooner.
- **Handwriting:** ML Kit's Latin model is built for printed text. Handwriting accuracy is exactly what the OCR lab (dev-only) is for measuring on the owner's real pages before any more is built on top. If it is poor, the options are a cloud model for handwriting (cost and privacy trade-offs to be decided with the owner).
- **Confidence:** a page's score is the average of its line scores weighted by character count; lines under 70% are flagged "Check". These numbers are ML Kit's own estimates, not measured accuracy.
- **Unverified:** the Kotlin module has not been compiled; the build environment has no Android SDK. First build on the owner's machine is the first real test.

## ADR-016 — Cloud OCR evaluation (Gemini via an edge function)

- **Why:** the on-device engine (ADR-015) scored 66% on a photographed handwritten form. Printed and handwritten pages are both in scope, so a cloud engine is evaluated side by side before any engine is chosen.
- **How:** the OCR lab sends each page to the `ocr-cloud` edge function, which calls Google's Gemini API (`generateContent`, default model `gemini-3.1-flash-lite`, override with the `GEMINI_MODEL` secret). The key lives only in the function secret `GEMINI_API_KEY`; the function requires a signed-in user (`verify_jwt`). The app never sees the key.
- **Privacy:** page images leave the device and go to Google. On the free tier Google may use submitted content to improve its products, so **only non-sensitive pages should be tested**. This conflicts with any "your notes never leave your device" claim, so no such claim may be made in the app until the final engine is chosen.
- **Evaluation endpoint only:** no per-user quota, rate limiting or cost cap. These must exist before any public release (ADR-012: limits are enforced on the server).
- **No confidence from the cloud engine:** it returns plain text. The Transcription Editor's per-word uncertainty marking would need another approach (for example the on-device scores as a hint, or Google Cloud Vision, which returns confidence).
- **Open:** engine choice and the cost/privacy trade-off, pending the owner's side-by-side results.

**Result of the first comparison (owner, 2026-11-08):** cloud accuracy on handwriting was good and clearly better than on-device. `gemini-3.8-flash` timed out on every request (two 30 s attempts, confirmed in the function logs), and the results came from the fallback `gemini-3.1-flash-lite` (about 5 s of model time). Server time per page was about 65 s because of the timeouts; the default model is now the lite one. Remaining latency work: downscale and compress images before upload (the photos were 3 to 4 MB), and show the on-device text immediately while the cloud text improves it in the background.

## ADR-017 — Capture-to-note loop: local-first storage and draft handling

- **Storage:** notes, categories and tags are saved in an on-device SQLite database (`expo-sqlite`), one file per signed-in user (`inked-<userId>.db`) so accounts on one phone never see each other's notes. Schema changes are versioned migrations (`PRAGMA user_version`), each run in a transaction. Notes go to the server later (sync milestone); until then **deleting the app deletes the notes**. The owner approved "on the phone first, sync after".
- **Page images** are copied from the scanner's cache into app storage (`pages/<userId>/<noteId>.<ext>`) when a note is saved, and removed again if the database write fails or the note is deleted.
- **Draft merging:** on-device text appears immediately and cloud text (ADR-016) replaces it when it arrives, unless the user has already edited, in which case the cloud text is offered ("Use cloud text") and never applied silently. A late on-device result never replaces cloud text. An empty cloud result is ignored. Rules live in `draftReducer.ts` and are unit-tested.
- **Confidence display:** the cloud engine returns no score, so cloud text shows the badge **CLOUD TEXT** and never a percentage. A percentage is shown only for on-device text, where it is ML Kit's real estimate (owner's choice: "hide % for cloud text").
- **Privacy:** the Capture screen states that the page image is also sent to Google for cloud reading.
- **No categories are pre-created.** The first filing prompts the user to create one.
- **Known gaps:** no edit of a saved note, no search, no category rename/delete, no sync, no export. Deleting an account does not yet remove the local database or page images.

### Design deviations in the capture loop (pending owner approval, as with ADR-014)

| Design element                                      | Built as                          | Reason                                                                          |
| --------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------- |
| Live camera view on Capture                         | Google document scanner + gallery | Custom camera screen is planned; owner approved scanner first                   |
| Editor: Quick Markup, sliders icon                  | Omitted                           | No function behind them yet                                                     |
| Editor: "Synced" indicator, "Neural Engine v4"/LIVE | Omitted                           | Nothing is synced; labels would be untrue                                       |
| Editor: confidence % on every page                  | "CLOUD TEXT" badge for cloud text | Cloud engine gives no score; a made-up % would be false                         |
| Filing: AI summary toggle, Nook/e-reader card       | Omitted                           | AI synthesis is a later milestone; e-reader features were dropped               |
| Filing: filing preferences                          | "Pin to home" only                | The only preference with a working effect today                                 |
| Tab bar on Editor and Filing                        | Hidden (pushed full-screen)       | Keeps the two-step flow focused; back arrow returns to the previous step        |
| Notes tab: single reader card with pagination       | Built to the design (see ADR-018) | Reader card, notebook bar, chips, Prev/Next, scanner card, floating Scan button |

## ADR-018 — Screens must match the supplied designs (owner instruction, 2026-11-24)

The owner reviewed the built screens and found most did not follow the designs in `png2pdf.pdf`. From now on:

- Every screen is built to look like its design page. Visible changes need the owner's approval **before** they are built, not after.
- A control or section that has no feature behind it yet is still shown, and pressing it says "Coming soon" (`showComingSoon`) or it carries a "Soon" tag. It is not silently dropped and it never pretends to work.
- Anything in a design that would be **untrue** for this app (for example "End-to-End Encrypted", "AES-256", "Zero Cloud", a fake "CLOUD SYNCED" status) is not copied. Each such item is listed for the owner to decide.
- Sample content from the designs (quotes, folio names) is never shown as if it were the user's data.

Built so far under this rule: the shared top bar (`AppHeader`: menu, logo, brand with the real plan tag, subtitle, search, profile; a `compact` variant for the Filing design), the Notes reader (`NoteReaderCard`, `NotebookPicker`) and the Filing & Taxonomy screen.

Notes reader, how the design maps to real data (owner to confirm):

| Design element                          | Built as                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| "INKSLATE" + PRO tag                    | "INKED" + the account's real plan (FREE or PRO)                                                   |
| Menu and search icons, grid-view button | Shown; pressing says "Coming soon"                                                                |
| "Page 1 of 4" with Prev/Next            | "Note 1 of N": Prev/Next move through the notes in the chosen notebook (a note is one page today) |
| "FOLIO 01 / section name"               | "NOTE 01" and the note's index memo                                                               |
| "#MS-88-PL" id in the date line         | The note's tags                                                                                   |
| "98.4% OCR" badge                       | Real % for on-device text; "CLOUD TEXT" for cloud text (no score exists)                          |
| AI synthesis card and text-selection AI | Card shown with a "Soon" tag; Copy and Save Sticky say "Coming soon"; no invented insight text    |
| "OPTICAL STACK READY / STANDBY"         | "Scanner" card that opens Capture; no hardware claims                                             |
| "..." menu                              | Delete note (with confirmation)                                                                   |
| Status line "CLOUD SYNCED / ENCRYPTED"  | Not built: it is not true yet (ADR-002, no sync)                                                  |

Known gap: the reader design has no place for the original page image, so it is not shown in the Notes tab yet. It is still stored with the note. Where it should appear is a question for the owner.

Still to be rebuilt to match their designs: Profile, Capture (live camera), Batch Queue, Library, Sticky Notes, the Folio Intelligence sheet, and the top bars of Library and Sticky.

Filing & Taxonomy, how the design maps to real data (owner to confirm):

| Design element                                                  | Built as                                                                                                             |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Header "INKSLATE / LIBRARY", bare search, no menu               | "INKED / LIBRARY" (`AppHeader compact`)                                                                              |
| "ARCHIVE_ID #892-C"                                             | The first characters of the id the note will really be saved under                                                   |
| Top-right "SAVE NOTE" pill and "SAVE & INDEX NOTE"              | Both save; both stay disabled until a category is chosen                                                             |
| "CONFIDENCE: 98.4%"                                             | Real % for on-device text; "CLOUD TEXT" for cloud text                                                               |
| Category subtitle and "14 NOTES"                                | Real subtitle (optional when creating a category) and real note count                                                |
| "ARCHIVAL PLATE 01 / Ink-Index Matrix / Nook sync" + desk photo | Same card with the user's own scanned page as the picture; text says "Stored on this phone" (no Nook feature exists) |
| "Auto-generate AI executive summary" (shown ticked)             | Shown unticked with a "Soon" tag; pressing says "Coming soon"                                                        |
| "Pin to Home Screen container" ("tactile carousel")             | Works as "pin to the top of the Notes list"; description reworded to say that                                        |
| Footer "E-PAPER MODE READY"                                     | "INKED ARCHIVAL LEDGER • STORED ON THIS PHONE" (no e-paper feature)                                                  |
| Bottom tab bar with Library highlighted                         | Not shown: Editor and Filing are full-screen steps of Capture. **Owner to decide.**                                  |
| "Discard" (not in the design)                                   | Removed from this screen; Discard / Retake stays on the Editor                                                       |

## ADR-019: Multi-page notes and the Batch OCR Queue

Status: accepted (owner approval of the deviations below pending)

- A note can hold up to 20 pages (`note_pages` table, migration 2; existing single-image notes are backfilled as page 1). The note body is the page texts joined by a blank line.
- Scanning or importing adds pages to an in-memory batch (`BatchProvider`). Every page is read on the device at once and in the cloud two at a time. The user can add more pages at any time from the queue ("Add Page from Camera / Roll").
- Review is page by page in the Transcription Editor ("Page i of N"), then one Filing step saves the whole note. Filing and the editor have no bottom tab bar, as the owner confirmed.
- Design deviations to approve: "Auto-Deskew & Crease Fix" and "Recognition model" are shown as "Soon"; the stitch switch is locked on (the only mode); the design's "approx. 3 sec" estimate is omitted because it cannot be known; the progress bar shows real finished/total counts.
- Reordering: hold and drag a card (PanResponder, no native module); the card's menu also has Move earlier / Move later for screen-reader users. Drag is not yet verified on a device.

## ADR-020: Screens rebuilt to the designs (Editor, Library, Sticky Notes, Profile, Capture)

Status: accepted by the owner for the choices marked (owner), others pending approval.

- Capture is a live in-app camera (`expo-camera`, needs a native rebuild) (owner). Each photo is a page in the batch. Import and the Google scanner ("Auto-Crop Scan") add to the same batch. Dropped as untrue: "98% NEURAL LOCK", "Document Detected: Ancient Folio Page", "CAM_042 · LIVE". The corner frame is a guide only. Book Spread, Handwritten Jot, B&W Contrast, Deskew and the tune button say "Coming soon". The tab bar stays visible on the Capture tab.
- Profile has no bottom tab bar (owner). It shows real counts (folios, stickies, words). Replaced as untrue: Vault Capacity / Encrypted / AES (now "Storage · Local only"), "End-to-End Encryption Key" (now "Password & Sign-in", Soon), "Neural Ink v4.2" (now the real engines), "AI Synced · 99.8% Local" (now "Stored on this phone"), "Crafted for..." footer kept off. Optical presets, AI model, export formats, e-paper sync, biometric lock and archive export are "Soon".
- Library: real search, collection chips, sort (recent/oldest), New Collection. "SYNCED 2M AGO" became "On this phone". "AI Summarized", "Hand-inked" and "High Contrast" labels are not shown. Grid view, Select, filters, voice search and Import PDF/ZIP are "Soon".
- Sticky Notes: new on-phone store (`stickies`, migration 3) for notes and to-dos. The design's INKSLATE brand, "Vol. 04", ⌘K hint, sample plate and card types we cannot produce (confidence, references, correction rules) are not shown.
- Transcription Editor: "CAM_042 · LIVE" became "PAGE i OF N"; "Neural Engine v4" shows the real engine; "Synced" became "Local only"; Quick Markup is "Soon".
