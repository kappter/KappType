# KappSight — feature branch implementation brief

## Goal
Create the third study mode in the KappType/KappStudy suite: prompt with an image instead of a text definition, with the existing typing/quiz mechanics. The immediate application is manual practice of student names, but the sample is synthetic computer hardware. Target Mac desktop (local browser), responsive layout.

Repository: https://github.com/kappter/KappType
Feature branch: `feature/kappsight-photo-quiz`
Reference deployed suite: https://kappter.github.io/KappType/kappstudy/
Keep the existing KappType and KappStudy production behavior untouched. Work only in the feature branch; do not merge main or publish the student-data app without explicit owner approval.

## Required first deliverable
An entirely offline, self-contained, downloadable application package that opens locally in a mainstream desktop browser. It must work with the network disconnected, including images, fonts, reports, and every interaction. Eliminate Manus runtime, analytics, CDN calls, remote fonts, tracking, and external services in the exported artifact. No uploads, AI facial recognition, biometric templates, remote storage, or student data in a repository. Browser permissions require explicit local folder selection. No server account or backend required. No automatic deployment.

## Import
- Select a local folder; accept JPEG/PNG/WebP (report unsupported files instead of silently failing).
- Filename mode: filename stem with spaces/underscores normalized to the answer.
- Folder mode: subfolder name is the answer; multiple photos may share one answer. Randomly rotate images but measure coverage by unique answer.
- CSV mode: read `photo-map.csv` in root folder; exact header `term,photo,aliases,definition`; relative image paths; `|` separates aliases; definition optional feedback. Handle quotation, Unicode, case, missing/duplicate files, unsupported image types and duplicate-name ambiguity. Validate entries before play, with useful errors.
- No remote URLs in the manifest. Do not persist loaded image blobs or student names by default. Allow explicit local-only report export and a reset/clear session.

## Learning experience
- Third mode visually belongs beside Type Mode and Quiz Mode. Image-only prompt descends as the current definition prompt does; user types the expected answer, correct answers clear card, missed cards reappear. Also include static untimed photo quiz and mastery practice targeting misses.
- Reuse existing rules as closely as possible: levels/speed, lives 1–5, optional time limit, randomization, optional hints, accuracy, WPM (correct-character based), score, unique-person exposure/coverage, correctness/mastery, missed terms review, pause/end, and results.
- Toggle first-name / last-name / full-answer vs aliases, default full-answer with case-insensitive normalization. No visible filename that reveals answer. Hints are explicit and counted separately. In timed falling mode, allow pause and clear animation; offer static mode for accessibility.
- Progress coverage and mastery must be separate metrics; multiple photos of one person count once.
- Default synthetic practice set: 8 entries in the sample pack.

## Design
A restrained educational instrument: slate-black playfield, clean cream/light dashboard, cobalt #315bea accent, green #277c61 correct feedback, warm coral #cf614d misses, strong typography, photo-first cards. Give the image stage space and keep controls discoverable. No unnecessary copy or decorative badges. Match the current KappStudy suite functionally without copying third-party runtime elements.

## Acceptance tests
1. Unpack on a Mac, disable network, open app locally, select sample directory, import 8 distinct labels and present all 8 photos.
2. CPU, processor and full canonical term are accepted; wrong/blank answer is handled accurately; lives, timer, coverage and result metrics agree.
3. One answer with multiple different image files appears with rotated photos and counts as one unique item.
4. Quiz and falling modes both work; misses recur in mastery mode; pause stops timers and descent.
5. Missing/invalid files and duplicate labels are flagged before session. Filename stems never leak into visible photo prompts.
6. Inspect network activity: zero external requests; results are local only; no student data is committed. Sample pictures only may appear in public test resources.
7. Deliver editable implementation source, a complete offline ZIP, README, test evidence, and a proposed commit or pull request against the feature branch (not main).
