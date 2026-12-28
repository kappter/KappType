# The Dictionary Journey

This public collection contains personally chosen discoveries with original study definitions, not dictionary page scans or private journal contents.

## Permanent links (after the feature is released to GitHub Pages)
- `/KappType/kappstudy/dictionary-journey/` — collection home
- `/KappType/kappstudy/dictionary-journey/latest.csv` — latest cumulative vocabulary
- `/KappType/kappstudy/dictionary-journey/snapshots/YYYY-MM-DD.csv` — unchanging release archive
- `/KappType/kappstudy/dictionary-journey/additions/YYYY-MM-DD.csv` — differences since prior release
- `/KappType/kappstudy/?journey=latest` — preselect latest collection in the existing KappStudy app
- `/KappType/kappstudy/?journey=YYYY-MM-DD` — preselect a specific dated snapshot
- `/KappType/kappstudy/?journey=YYYY-MM-DD&set=additions` — preselect the release's additions

Each URL preselects a set after visitors choose one of the two existing study modes. The app never requires a manual CSV upload when using these links.

## Daily update
1. Export a cumulative, reviewed UTF-8 CSV with exactly `term,definition` from the private dictionary workflow. Exclude personal details, journals, student information, scanned pages, and unreviewed semantic advisory suggestions. Use original study definitions.
2. From the repository root, run:

```sh
python3 tools/update_dictionary_journey.py /path/to/reviewed.csv --date 2026-12-29 --through 2026-12-28 --pages-recorded 121
```

3. Review the changed files. Only `latest.csv`, `manifest.json` and two new dated files should change. The publisher rejects duplicate/blank entries, mismatched current snapshots, changed or removed previous definitions, backward releases and existing dates. It never commits or publishes for you.
4. Commit the reviewed files and publish via the usual pull-request process. The permanent latest URL does not need to change. Do not edit prior snapshots.

The initial public archive includes the two verified exports from December 25 and December 28, 2026. The 18 new entries in the second release came from reflections recorded during the intervening period. A new snapshot can include zero additions; the UI hides the additions study link then.

## Integration note
The current KappStudy React source is not in this repository, only its generated bundle. A narrowly scoped extension to the active bundle adds a permanent latest option and validated release deep links, keeping the original bundle as a rollback. If the full React source becomes available, move that small integration into the source and rebuild instead of maintaining the generated patch.
