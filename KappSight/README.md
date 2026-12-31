# KappSight v1.3.0 — Public photo sets and progressive recall

- Public library: [Studio Equipment](https://kappter.github.io/KappType/KappSight/?set=studio-equipment) (30 AI-generated equipment illustrations), [Computer Hardware](https://kappter.github.io/KappType/KappSight/?set=computer-hardware) (30 AI-generated hardware illustrations), [Drafting Tools & Equipment](https://kappter.github.io/KappType/KappSight/?set=drafting-tools) (30), [VEX V5 Robotics Parts](https://kappter.github.io/KappType/KappSight/?set=vex-robotics) (30), [Music Theory — Root + Mode](https://kappter.github.io/KappType/KappSight/?set=music-theory) (30), and [Music Theory — Fundamentals](https://kappter.github.io/KappType/KappSight/?set=music-theory-fundamentals) (30). Each link opens the selected set in Photo choices mode. The library provides CSV downloads. The six public sets each contain 30 entries (180 total). The separate built-in synthetic demo still has its original eight hardware photos.
- Photo CSV imports a single UTF-8 file with exact headers `term,photo,aliases,definition,hint` (hint optional). The photo column holds a quoted complete JPEG, PNG or WebP data URL with real base64 bytes. Use distinct photos, pipe-separated aliases, and optionally repeat a term with another photo. 50 MB total, 2,000 rows, 5 MB per photo. Remote URLs and HTML are rejected.
- Create a set with AI generates a copyable prompt for any topic and 4–40 items. A compatible external AI tool must create/read real images and output the downloadable CSV; KappSight does not contact any AI service.
- Static quiz and mastery drill now have Next letter, which reveals one additional character without replacing the answer input. Assisted attempts do not earn mastery; in mastery drill, they return later. Authored hint behavior is unchanged.
- Public sets are explicitly curated and bundled as static scripts (`assets/public-sets.js`, `assets/public-computer-hardware.js`, `assets/public-drafting-tools.js`, `assets/public-vex-robotics.js`, and `assets/public-music-theory.js`). Add a set object with a unique slug `id`, label, count, description, and validated `csvText` string. Its permanent URL is `?set=<id>`. Do not put private Focus reports, student photos, or unlicensed images in this file. Importing a local set does not publish it or create a public link. No new network permissions were added.
- Music Theory — Root + Mode asks for both the tonal center and mode. An unlabeled two-octave keyboard uses rings for the tonic and octave and dots for other scale tones; cues do not rely on hue alone. Start with the seven G-family modes, then practice C, D, A and E-family examples. Use full answers such as `G Ionian` or `E Aeolian`, including `F# Locrian` or its sharp-symbol alias. The separate fundamentals set covers illustrated scale patterns, intervals, chord qualities and single-note rhythmic values. Both contain original educational PNG diagrams, not recordings or excerpts. Generate them with `python3 tools/generate-music-theory.py > KappSight/assets/public-music-theory.js` (Python 3, Pillow, DejaVu Sans).
- [Root + Mode Lab](https://kappter.github.io/KappType/KappSight/fretboard/) is a fresh randomized exercise, distinct from the static banks. Switch Guitar and Piano roll views without resetting the question, selections, or score. Guitar shows open strings and frets 1–5 in Drop D (default) or Standard tuning; piano roll presents the same eight-note scale ascending through the fixed two-octave keyboard. Rings identify the tonic/octave and dots identify other scale tones, with no pitch-name answer printed in the diagram. Choose a root and mode (four distinct options each), receive both partial and complete-answer scores, and advance to a different question. Practice seven G-family modes or all 84 root/mode combinations (sharp spellings). Everything stays in browser memory. Run `node tests/mode-lab.test.cjs` and `node tests/mode-lab-ui.test.cjs` from the repo root.
- [Chord Lab](https://kappter.github.io/KappType/KappSight/chords/) generates original chord-identification diagrams independently of the static card banks: 12 roots × 7 chord qualities = 84 root/quality pairs; advanced mode includes all 288 root/quality/inversion combinations. Foundations uses four triad qualities; Mixed adds major, dominant and minor sevenths; Advanced asks for inversion as well. Guitar selects one note per sounded string in Drop D or Standard, frets 0–7, with at most four frets between the highest and lowest fretted notes (open strings excluded). Muted strings are marked; voicings are pitch-valid, not individually tested for comfortable fingering. The two-octave piano and guitar preserve the same chord tones, designated root and bass pitch class, but can use different registers/voicings. Orange/ring = root (including symmetric augmented chords), blue/dot = chord tone, dashed outline = bass. Show note names optionally; feedback reveals correct tertian spelling, including accidentals. Switch views or names without resetting score; tuning/difficulty resets the session. No audio, network, accounts or persistent data. Tests: `node tests/chord-lab.test.cjs` and `node tests/chord-lab-ui.test.cjs`.
- The prepared studio photos are generated educational illustrations, not photos of Skyline's specific equipment. Inspect unfamiliar connectors before relying on them for model-specific assessment. Drafting and VEX sets use original AI-generated educational illustrations; VEX images represent common V5-style part categories, not exact manufacturer product photographs or model/SKU specifications.

# KappSight v1.2.0 — direct Focus CSV import

## Import a Focus class report

1. In Focus, open **Print Class Lists**, choose CSV and the desired class/period, and include **Last, First M** and **Profile Photo**. Download the report. The app expects a photo embedded in each row (not a remote URL).
2. Open KappSight and choose **Focus CSV**. Choose or drop the downloaded CSV. Focus login is not needed after downloading.
3. Select a class/period if the report contains more than one. Review the practice name (first token of given names plus the printed surname; edit compound given names or preferred names as needed) and optionally add hints. Rows with missing names or unusable images are skipped and flagged.
4. Start first-letter learning, static, photo choices, falling cards, or mastery review. Shared first/last names remain separate students with independent mastery; falling cards automatically use one active photo when answers collide.
5. Optionally select **Save class ZIP** for a reusable private photo-map.csv set. Exports include only practice names, optional hints and photo bytes; IDs, grade, school, teacher and other metadata are omitted. Identical full labels must be made distinct before ZIP export because the legacy CSV map intentionally groups identical terms.

The Focus importer never renders HTML from the CSV and never fetches its remote URLs. It accepts embedded JPEG, PNG or WebP with validated signatures and browser decoding. Import data and edits are held in tab memory. Report limit: 50 MB and 2,000 rows; portrait limit: 5 MB. Use local downloads and follow your school/district rules; do not commit or distribute student records without appropriate authorization. The sample and automated tests use fictional names and synthetic hardware illustrations only.

Run parser/export tests: `node tests/focus-csv-import.test.cjs` and UI/session tests: `node tests/focus-import-ui.test.cjs` from the repository root.

## v1.1.0 — focus and optional text hints (previous release)

- The untimed study modes place the portrait, name clue, typing field, optional hint and feedback in one centered card. Score and session controls remain secondary.
- The CSV header may be `term,photo,aliases,definition` or `term,photo,aliases,definition,hint`. Older four-column sets are unchanged. A nonempty hint is shown on request (Offer hints in quiz/falling/mastery, or directly in first-letter learning). With no authored hint, conventional quiz modes retain the existing letter-pattern hint.
- New Photo choices mode: pick a name from up to four randomized, distinct choices, see the answer near the portrait, then advance. Wrong or hinted selections enter the same mastery-review queue; correct unhinted choices are recognized as mastered within this quiz. The first-letter learning behavior and missed/hinted-answer mastery review are preserved. No classroom data is bundled.

# KappSight

**Offline, local-only photo study for KappStudy.** KappSight is the third study mode beside Ken Kapptie's Type and Quiz modes: instead of a text definition, the prompt is a photograph. Type the name or object, and KappSight checks it entirely inside your browser tab. It is built first for teachers practicing student names by hand, and it works equally well for technical objects such as the synthetic computer-hardware set included here.

KappSight has **no network code, no accounts, no uploads, no analytics, no remote fonts, no server storage, no cookies or browser storage, and no facial recognition**. Everything it needs — HTML, CSS, JavaScript, fonts, and the built-in synthetic demo — is inside this folder. The only app-provided ways to retain data are explicit local actions such as **Save class ZIP**, **Export JSON**, or **Print**. When hosted, the browser loads app assets from the host; no student records are included in those asset requests.

- Version: 1.2.0
- Target: current desktop Chrome, Edge, Firefox, or Safari on macOS; responsive down to phone widths
- Product artifact: `KappSight-v1.2.0-Focus-Import.zip` (fully self-contained; unzip and open)
- Direct Focus import: `feature/focus-csv-import`. This release contains only app code and synthetic data.

---

## 1. Quick start (offline)

1. Unzip `KappSight-v1.2.0-Focus-Import.zip`. You get a `KappSight/` folder.
2. Turn off Wi-Fi or unplug the network if you want to verify offline behavior.
3. Open `KappSight/index.html` by double-clicking it. It runs from `file://` in a normal browser tab; nothing needs to be installed or started.
4. Either click **Try the synthetic demo** (eight embedded hardware photos, zero setup), or:
   - keep **CSV map** selected,
   - click **Choose a local folder**,
   - choose the `KappSight/sample-data` folder from the unzipped package.
5. KappSight reads the folder locally and shows **8 answers / 8 photos**. Pick a mode and press **Start**.

The built-in demo and `sample-data/` contain the same eight AI-generated synthetic hardware illustrations. They are not photographs of people or of any specific branded product.

If a particular browser refuses a directory picker on `file://`, use the built-in synthetic demo, or serve the folder from a loopback-only static server while still offline, for example `python3 -m http.server 8000 --bind 127.0.0.1` inside the unzipped `KappSight/` folder and open `http://127.0.0.1:8000/`. The app makes no requests of its own either way.

---

## 2. What is in the box

```
KappSight/
├── index.html                 App shell, CSP, classic script tags
├── README.md                  This document
├── assets/
│   ├── styles.css             All styling, responsive layout, print styles
│   ├── core.js                Pure validation, CSV, answer-matching, metrics (UMD)
│   ├── demo-data.js           Embedded 8-photo synthetic demo (base64 JPEG data URIs)
│   ├── shared.js              App state, import pipeline, prefs, modal, reset
│   ├── setup.js               Setup screen rendering and controls
│   ├── session.js             Falling cards, static quiz, mastery drill engine
│   ├── results.js             Results report, export, print, replay, practice review
│   ├── main.js                Bootstrap and global bindings
│   └── fonts/
│       ├── InstrumentSans-Variable.ttf   (+ InstrumentSans-OFL.txt)
│       ├── IBMPlexMono-Regular.ttf       (+ IBMPlexMono-OFL.txt)
│       └── IBMPlexMono-Medium.ttf
└── sample-data/
    ├── photo-map.csv          Sample manifest (8 hardware answers)
    ├── sample-photos/         8 synthetic JPEGs
    └── README.txt             Sample-pack note
```

In the source repository (`kappsight/`), the same runtime files sit next to `MANUS_BRIEF.md`, the sample `photo-map.csv` + `sample-photos/`, `tests/`, `test-evidence/`, and `release/`. The offline ZIP intentionally contains only the runnable app, README, and sample data; it excludes the brief, tests, evidence, and release folder.

---

## 3. Importing a photo set

Choose one of four source modes on the setup screen. KappSight requires explicit selection or dropping of local files; it never scans or uploads anything on its own.

| Mode | What it reads | Answer label | Multiple photos per answer |
| --- | --- | --- | --- |
| **CSV map** | `photo-map.csv` at the root of the selected folder | `term` column | Repeat the same `term` on several rows |
| **Subfolders** | Every supported image under a top-level subfolder | Subfolder name | Yes — all photos under that subfolder belong to it |
| **Filenames** | Every supported image in the selected folder tree | Filename stem | No — each file is its own answer |
| **Focus CSV** | Focus Print Class Lists CSV with embedded portraits | Editable first and last name | Each roster row is a separate student identity |

Supported formats are JPEG (`.jpg`, `.jpeg`), PNG (`.png`), and WebP (`.webp`). Hidden files/folders (names starting with `.`) and `Thumbs.db` / `desktop.ini` are ignored. Unrelated documents are ignored; unsupported image-like files (`.gif`, `.bmp`, `.tif`, `.heic`, `.avif`, `.svg`, etc.) are reported rather than silently dropped.

### 3.1 CSV map format

The root manifest must be named `photo-map.csv` (one only) with these four required columns and an optional fifth `hint` column:

```
term,photo,aliases,definition
```

- `term` — canonical answer shown in feedback and results (required, ≤ 160 characters).
- `photo` — path relative to the folder containing `photo-map.csv` (required). Absolute paths, URLs, `..` traversal, and backslash tricks are rejected; `\` is normalized to `/`. Case-insensitive path matching is allowed only when it identifies exactly one file.
- `aliases` — optional alternatives separated by `|` (for example `CPU|processor|microprocessor`). Surrounding whitespace is trimmed, duplicates are removed, and aliases are compared case-insensitively with the term.
- `definition` — optional short feedback line shown after an answer is revealed or missed.
- `hint` — optional plain-text mnemonic or clue shown when requested; a blank cell preserves the normal letter-pattern hint in standard study modes.

Quoted fields, escaped quotes, commas and newlines inside quotes, UTF-8/BOM, Unicode, and CRLF/LF line endings are supported. Unrecognized extra columns fail with a clear row error. Both the old four-column sample below and a five-column manifest with hints are accepted:

```csv
term,photo,aliases,definition
Central Processing Unit,sample-photos/CPU.jpg,CPU|processor|microprocessor,Executes instructions and carries out general-purpose computation.
Random Access Memory,sample-photos/RAM.jpg,RAM|memory|DIMM,Temporarily holds programs and data that the computer is actively using.
Motherboard,sample-photos/Motherboard.jpg,motherboard|mainboard|system board,Connects the computer's main components and allows communication among them.
```

Validation happens before any session can start. Errors block Start and are listed on the setup screen; warnings are shown without blocking. Checks include:

- missing manifest, multiple root manifests, empty manifest, wrong header;
- missing photos, case-ambiguous paths, duplicate rows, one photo assigned to two answers;
- unsupported referenced image types, unreferenced photos (warning), unsupported unreferenced image-like files (warning);
- answer conflicts — a term or alias accepted for two different answers in full-answer mode;
- more than 10,000 rows.

### 3.2 Subfolder mode

- The **first subfolder below the selected root** is the answer. Nested folders inside it are allowed and belong to the same answer.
- Multiple supported photos under one answer rotate on each exposure and still count as **one unique answer**.
- Images directly in the selected root are ignored with a warning because they have no answer folder.
- Folder names are normalized by replacing `_` with spaces and collapsing whitespace; two folders that normalize to the same answer (case-insensitively) are flagged as duplicates.
- Answers are listed alphabetically.

### 3.3 Filename mode

- Each supported image is one answer; the filename stem is the label with `_` replaced by spaces and whitespace collapsed.
- Two files whose stems normalize to the same label are flagged as duplicates; rename one or use subfolder mode to group them.
- Answers are listed alphabetically.

### 3.4 What stays hidden

Filenames, folder names, and manifest paths are **never** shown in a photo prompt, image `alt` text, or stage caption. During play the image is rendered from an in-memory `blob:` URL created from the local file, and its alt text is a generic `Photo prompt`. Labels appear only after an answer is resolved and in the results review.

---

## 4. Study modes

### Photo choices

An untimed photo quiz with up to four distinct names. Select one, see the answer below the portrait, and continue. Correct responses score one point; accuracy is correct selections divided by attempts, and WPM is not applicable. Missed or hinted choices enter the existing mastery drill.

### First letter → reveal (corrected in v1.0.2)

This is a **learning** exercise, not a recall test. Choose First name, Last name, or Full answer. Look at the photo and type the one displayed initial. The complete name appears immediately, with the typed initial retained and the cursor still in the answer field. Copy the selected answer while looking at the portrait, then press Enter to check and Enter again to continue. The Reveal button is an alternative to typing the initial. Incomplete or incorrect copying keeps the name on screen so you can fix it; no miss is recorded and the card does not advance. Correct copying counts as assisted practice, not unassisted mastery. Use Static quiz or Mastery drill after you have learned the names.

The original browser evidence below is for v1.0.0. The v1.1.0 and v1.2.0 upgrades pass JavaScript and simulated-DOM tests. The new Focus workflow still needs live-browser verification; no live-browser test is claimed for v1.2.0.

### 4.1 Falling cards

Photo cards descend toward a miss line. Type the answer and press Enter (or **Check**).

- Correct answers clear the card immediately and add score.
- Wrong answers and cards that cross the miss line cost one life; the card is **requeued** so it appears again later in the same run. The correct answer, accepted alternatives, and definition are shown after a miss.
- The run ends when every answer has been cleared at least once (**Set cleared**), when lives reach 0 (**Out of lives**), or when an optional time limit expires (**Time's up**).
- **Difficulty** is Level 1–10: each level raises fall speed and shortens spawn spacing by 7.5%. Every 10 correct responses advances a wave (up to wave 10), which also speeds up descent. At level 1 / wave 1 a card takes 24 seconds to cross; up to three cards are on the stage at once (one at a time when accepted names collide).
- **Lives** are 1–5 (default 3). **Time limit** is optional, 5–3600 seconds, and applies only to falling cards.
- **Pause** (button or Esc) freezes the timer and descent and disables input. Switching tabs or hiding the window also pauses automatically.
- **Mastery** for an answer means its first resolved attempt in the run was correct and unhinted. A card missed and then answered correctly on a later exposure still counts for **coverage** (it was exposed) and is cleared for the run, but it does not earn mastery and stays in the review queue.

### 4.2 Static quiz

An untimed, one-pass photo quiz for accessibility or low-pressure practice.

- One photo at a time, in source order or randomized.
- Blank submissions do nothing (no attempt, no miss).
- A wrong answer records a miss, reveals the answer, alternatives, and definition, and waits for **Next photo**. The quiz then moves on; the missed answer stays in the review queue.
- An answer can be hinted; a hinted correct answer counts for coverage and clears the card, but does not earn mastery.
- The quiz ends after every answer has been shown once (**Quiz complete**). Use **Practice review** on the results screen to drill the misses.

### 4.3 Mastery drill

The mastery drill targets the previous session's review queue: answers that were missed or hinted in falling/static, or answers not yet mastered in a previous mastery drill.

- It is untimed and repeats cards until each one is answered correctly **without a hint**.
- A wrong or hinted answer is requeued; multi-photo answers rotate to the next photo on each exposure.
- Once an answer is answered correctly without a hint, it is mastered and removed from the queue. The drill ends when the queue is empty (**Drill complete**).
- Mastery drill becomes available on the setup screen after any session that leaves at least one review answer. **Practice review** on the results screen starts it directly with the same answer format, alias, hint, and case settings (time limit and answer count are cleared).
- Coverage in a drill counts unique answers exposed; mastery counts unique answers cleared without a hint.

---

## 5. Answer matching, name modes, hints

### 5.1 Answer formats

- **Full answer** (default) — the whole term and whole aliases.
- **First name** — the first whitespace-separated token of the term and of each alias.
- **Last name** — the last whitespace-separated token of the term and of each alias.

With **Accept aliases** on (default), every accepted form is valid. With it off, only the canonical term in the selected format is accepted. The canonical form is always listed first in feedback and results.

Before starting, KappSight checks whether two different answers would accept the same text in the selected format. For example, `Maya Chen` and `Maya Patel` collide in First name mode on `Maya`; `Maya Chen` and `Leo Chen` collide in Last name mode on `Chen`. When that happens, untimed modes score each displayed photo's separate identity. Falling cards use one active photo at a time, and photo choices deduplicate identical display options. The legacy CSV map still groups identical full terms at import and rejects overlapping full aliases.

### 5.2 Normalization

Comparison folds typographic quotes, applies Unicode NFC, collapses repeated whitespace, and trims ends. Matching is **case-insensitive by default** (`CPU`, `cpu`, and `Cpu` all match). Turn on **Case-sensitive answers** to require exact capitalization after normalization. Punctuation and diacritics are otherwise preserved; `solid-state drive` and `solid state drive` are different unless both are listed as aliases.

### 5.3 Hints

Hints are off by default and must be enabled on the setup screen. On request, KappSight reveals a pattern for the current card: the first letter or digit of each word stays visible, remaining letters/digits become `_`, punctuation is preserved, and the word/letter count is shown. The hint applies to that attempt only and is recorded as a hint use. A hinted correct answer counts for coverage/clearing in falling and static, but never earns mastery; in the mastery drill it keeps the card in the queue for another exposure. Hints are counted separately on the results screen.

---

## 6. Metrics and reports

| Metric | Definition |
| --- | --- |
| **Score** | Each correct response adds `max(5, 2 × typed answer length)` after whitespace normalization. Wrong/expired answers add nothing. |
| **Accuracy** | `round(correctChars ÷ typedChars × 100)`, or 0 when nothing was typed. A typed character counts as correct when the growing input remains a prefix of at least one accepted answer (case-insensitive unless case-sensitive mode is on). |
| **WPM** | `round((correctChars ÷ 5) ÷ (elapsedMs ÷ 60000))`, or 0 when no time has elapsed. Elapsed time excludes pauses. |
| **Coverage** | Unique answers exposed at least once, out of the session pool. Two photos of one answer count once. |
| **Mastery** | Unique answers mastered. Falling/static: first resolved attempt correct and unhinted. Mastery drill: answered correctly without a hint at least once. |
| **Review queue** | Falling/static: exposed answers that are not mastered (missed or only hinted-correct). Mastery drill: answers not yet mastered. |

The results screen shows score, accuracy, WPM, coverage, mastery, review queue, per-answer status (Mastered, Needs review, Hinted, Not shown, Open), exposures, corrects, misses, accepted forms, definitions, session settings, and elapsed time. Actions:

- **Practice review** — start a mastery drill for the review queue (shown when the queue is non-empty).
- **Replay** — run the same pool again with the same settings.
- **New setup** — return to setup with the current photo set and settings; mastery unlocks when a review queue exists.
- **Export JSON** — download a local `kappsight-report-<timestamp>.json`.
- **Print / Print report** — open the browser's print dialog with print styles.
- **Clear** (top bar) — confirm, then wipe photos, labels, session, and results from memory and revoke blob URLs.

### 6.1 Exported report

The on-screen report object contains internal answer IDs and photo metadata for rendering. The **exported JSON deliberately omits** answer IDs, photo files, photo paths, blob URLs, and local folder paths. It contains:

- app name, version, export timestamp, `localOnly: true`;
- the session summary (mode, answer format, aliases/hints/case settings, level, lives, time limit, end reason, elapsed time, score, accuracy, WPM, correct/typed characters, coverage, mastery, correct responses, misses, hints used, start time);
- settings summary text;
- `review: { count, terms }` — the count and labels still needing review;
- per-answer public rows (term, accepted forms, definition, photo count, exposures, attempts, corrects, misses, hint use, mastered/cleared flags, status).

Reports exist only in the browser tab until you export or print. Reloading the page clears everything.

---

## 7. Privacy, offline, and security model

KappSight is designed so that a teacher can practice real names and photos without those files ever leaving the computer.

- **No network APIs.** Runtime files contain no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, remote script/style/font URLs, iframes, or form actions. The offline audit fails the build if any appear.
- **Strict Content-Security-Policy.** `index.html` sets `default-src 'none'`; scripts, styles, fonts, and images are restricted to `'self'` plus the local `file:` scheme (and `blob:`/`data:` for locally read or embedded images); `connect-src 'none'`, `media-src 'none'`, `object-src 'none'`, `frame-src 'none'`, `base-uri 'none'`, `form-action 'none'`. There is no `'unsafe-eval'` and no wildcard source. Inline styles are allowed only because the HTML sets a few CSS custom properties and swatch colors.
- **No storage or tracking.** No `localStorage`, `sessionStorage`, `indexedDB`, cookies, service worker, cache API, analytics, or fingerprinting. Display preferences live in JavaScript memory for the tab and reset on reload.
- **Local files only.** Photos are read with the browser's explicit directory picker and kept as in-memory `Blob`/`blob:` URLs. Nothing is uploaded, copied, or persisted. Clearing the session or closing the tab releases them.
- **No biometrics.** No facial recognition, face detection, embeddings, or biometric templates. KappSight is a manual photo-to-label typing drill.
- **No student data in the repository.** The public library contains only synthetic educational equipment illustrations. The automated name tests invent placeholder people (`Maya Chen`, `Priya Patel`, `Leo Ortiz`) and reuse those same hardware images in temporary folders; no real student names or photographs are requested or collected.
- **Local-only reports.** Export and print are explicit user actions handled by the browser. The exported JSON excludes photo data, IDs, and paths.
- **Classic scripts.** All JavaScript is loaded as classic local files rather than ES modules so the app works from `file://` without module/CORS restrictions.

The E2E suite runs Chromium with the browser context set to offline and logs every request. The verified evidence shows only `file:` and `blob:` requests and zero external requests; see `test-evidence/e2e-summary.json` and `test-evidence/audit-offline.json`.

---

## 8. Display preferences and keyboard

**Display** in the top bar opens a tab-only popover:

- **Theme** — Light or Dark.
- **Text & shape style** — Instrument (crisp, restrained), Soft (rounded, fluid), Arcade (hard-edged, game-like).
- **Accent color** — picker plus cobalt `#315bea` (default), green `#277c61`, coral `#cf614d`, and violet `#6b4bd8` swatches.
- **Reset display** restores defaults. Preferences are not saved across reloads.

The visual system uses a slate playfield, cream control panel, cobalt accent, green `#277c61` for correct feedback, and coral `#cf614d` for misses. Motion is limited to the descending cards and small state transitions; `prefers-reduced-motion` is respected.

Keyboard: **Enter** submits an answer or advances after feedback; **Esc** closes an open dialog/popover, otherwise toggles pause during play. In falling mode the input stays focused so a teacher can type continuously.

---

## 9. Testing and evidence

All commands run from the `kappsight/` source folder (or from `KappSight/` in the extracted package, where the `tests/` folder is not included).

### 9.1 Core unit tests

```bash
node --test tests/core.test.cjs
```

18 tests cover CSV parsing/quoting, path validation, import modes, alias/conflict rules, first/last/full answer modes, hint masking, scoring, metrics, and stats summaries. Current result: **18 passed, 0 failed**.

### 9.2 Browser E2E acceptance suite

```bash
python3 tests/e2e_test.py --app index.html --data-dir . --label repo-source
```

Requires Python 3 with Playwright and Chromium at `/usr/bin/chromium` (edit `CHROMIUM` at the top of the script for another path). The suite opens the app from `file://` in an offline browser context and runs 14 cases:

1. offline load, local fonts, CSP, zero page/console errors;
2. local folder selection imports 8 answers / 8 photos with previews;
3. built-in synthetic demo loads offline;
4. falling cards: CPU alias, canonical answers, blank input, wrong answer, lives, pause freeze/resume, timer, coverage/mastery/score agreement, hint behavior;
5. static quiz: blank, wrong, hint pattern, alias acceptance, first/last/full metrics, results DOM;
6. mastery drill: review queue, requeue, hinted answer does not master, multi-photo rotation, coverage counts once;
7. mastery unlock from setup after a session with a miss;
8. time-limit ending and out-of-lives ending;
9. display preferences, Esc pause, clear/reset, no persistence across reload;
10. first/last name conflicts, first-name aliases, case sensitivity, aliases off, early end, not-shown rows;
11. folder/filename/CSV import modes and validation errors (missing file, referenced/unreferenced GIF, duplicate labels, remote URL, traversal, repeated photo, bad header, empty manifest);
12. results export (download contents exclude IDs/photos/paths), print CSS, replay, clear, storage check;
13. mobile 390×844 layout with no horizontal overflow through setup, play, and results;
14. zero external requests across the entire suite.

Current result: **14 passed, 0 failed**. The run writes `test-evidence/e2e-summary.json`, `test-evidence/exported-report-sample.json`, and 23 screenshots under `test-evidence/screenshots/`.

### 9.3 Static offline audit

```bash
python3 tests/audit_offline.py
```

Scans every runtime file for network/storage/eval APIs, verifies HTML and CSS references resolve locally, checks 14 CSP conditions, validates the 8 embedded demo JPEGs, checks bundled fonts and OFL licenses, and folds in the E2E request log when present. Current result: **PASS**, 0 forbidden pattern hits.

### 9.4 Build and verify the offline ZIP

```bash
python3 tests/build_offline_zip.py
```

Stages `KappSight/` (app, README, sample-data), writes `release/KappSight-offline-v1.0.0.zip`, verifies the archive, extracts it to a fresh temporary directory, and runs the E2E suite and offline audit against the extracted package. Evidence is written to `test-evidence/` with the label `offline-package-zip`. Use `--skip-e2e` for a quick package-only rebuild.

### 9.5 Test report

`test-evidence/TEST_REPORT.md` records the environment, commands, acceptance matrix against `MANUS_BRIEF.md`, unit/E2E/audit results, network request evidence, ZIP verification, screenshot index, and known limitations. `test-evidence/PR_DESCRIPTION.md` and `test-evidence/kappsight-proposed-commit.patch` accompany the branch commit.

**Honest testing limitation:** all automated tests ran in headless Chromium 156 on Linux (Ubuntu sandbox) against `file://`. The package is designed for macOS browsers and uses standard directory-upload and Blob APIs, but it was **not** physically run on macOS or Safari in this environment. The manual checklist below covers that final acceptance pass.

---

## 10. Manual Mac acceptance checklist

1. Unzip `KappSight-v1.2.0-Focus-Import.zip`; confirm `KappSight/index.html`, its `assets/`, and `sample-data/` are present.
2. Disable Wi-Fi/network. Open `KappSight/index.html` in Chrome, Safari, or Firefox.
3. Click **Choose a local folder**, select `KappSight/sample-data`. Confirm the setup screen reports 8 answers and 8 photos, with no errors.
4. Start **Falling cards** with the default settings. Confirm all eight hardware photos appear; type `CPU` for the processor, `processor` for another exposure, and the full canonical term for another; confirm blank Enter does nothing and a wrong answer costs a life and reveals the answer.
5. Press **Esc** (or Pause) mid-descent and confirm both the timer and cards freeze; resume and confirm they continue. Let the timer or lives run out once to see the matching end reason.
6. Return to setup, choose **Static quiz** with hints enabled, request a hint, answer with an alias, and confirm hinted answers show as hinted rather than mastered. Finish and confirm coverage, mastery, and review queue agree with the answer review.
7. Click **Practice review** and confirm missed/hinted answers repeat until answered correctly without a hint.
8. Import a folder with two photos under one subfolder (or a CSV with a repeated term) and confirm the photo rotates while coverage counts one unique answer.
9. Try a folder with a missing referenced photo or duplicate labels and confirm Start is blocked with a clear message.
10. Open browser DevTools → Network, reload, and run a short session. Confirm only `file://` and `blob:` entries appear and there are zero external requests.
11. Export JSON and open it in a text editor: confirm no photo data, IDs, blob URLs, or local paths are present. Print the report if desired.
12. Click **Clear**, confirm, and reload: confirm photos, labels, and results are gone and display preferences reset.

---

## 11. Design and implementation notes

- **Architecture:** `core.js` is a dependency-free UMD module (browser + Node) holding validation, answer matching, hint masking, scoring, and metrics. `shared.js` owns app state and the import pipeline. `setup.js`, `session.js`, and `results.js` render and control the three screens. `main.js` wires bootstrap, Escape, visibility pause, clear, and unload cleanup.
- **Photo rotation:** each answer gets a shuffled photo cycle at session start; every exposure advances the cursor, so consecutive appearances show different photos. Exposures increment per appearance; coverage and mastery are keyed by answer ID.
- **Pause and timing:** elapsed time accumulates from a 100 ms ticker that stops while paused, a modal is open, or the tab is hidden; falling animation uses `requestAnimationFrame` and stops under the same conditions. The time limit is checked against elapsed running time only.
- **State lifecycle:** no persistence layer exists. `resetAll` revokes all object URLs, clears the dataset/report/session, and returns to setup. `beforeunload` aborts the session and revokes URLs.
- **Security posture:** all dynamic text is escaped before insertion; CSV values are treated as text, never HTML; no `eval` or `new Function`; CSP blocks connections and remote code.
- **Fonts:** Instrument Sans (variable) and IBM Plex Mono (regular, medium) are bundled under the SIL Open Font License 1.1, with license texts in `assets/fonts/`. No Google Fonts or CDN.
- **Synthetic sample pack:** the eight hardware JPEGs were generated as illustrative images. Some small hardware details are illustrative rather than manufacturer-accurate.

### Known limitations and intentional choices

- Static quiz is a **single pass**; missed answers are not re-asked in the same pass. They go to the review queue, where **Mastery drill** repeats them until cleared without a hint. Falling mode repeats missed cards within the run.
- Reports are JSON and browser print only; there is no PDF writer or gradebook integration.
- Import accepts JPEG/PNG/WebP only; other formats are reported and must be converted.
- The manifest cannot be edited inside KappSight; edit `photo-map.csv` in any text editor and reselect the folder.
- Display preferences are deliberately tab-only and not persisted.
- Directory selection depends on the browser's `webkitdirectory` support; if unavailable, use the built-in demo or a loopback static server.
- macOS Safari was not physically exercised in the Linux test environment; see the manual checklist.

---

## 12. License and attribution

KappSight is part of Ken Kapptie's KappType/KappStudy suite. Bundled fonts are licensed under the SIL Open Font License 1.1 (license files alongside the fonts). Sample photographs are AI-generated synthetic illustrations included for offline practice and testing. No real student data is included or requested.
