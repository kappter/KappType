# Shared optional hint field

KappType and KappStudy support `term,definition,hint` with case-insensitive headers. Existing `Term,Definition` and `term,definition` files still work, as do KappStudy's optional strand fields. The hint column is optional, including individual blank cells. Hints are plain text and shown only on request.

KappSight supports `term,photo,aliases,definition,hint` at the root of a local folder; the first four columns and their order remain required, the fifth can be omitted. When two photos share a term, each row's hint is specific to that image. In the standard study modes turn on Offer hints, and the app uses text if provided or its built-in letter pattern otherwise. In First letter → reveal, an authored hint is optional.

Try `examples/hint-vocabulary.csv` in KappType or KappStudy and the built-in KappSight synthetic hardware demo. KappSight student folders stay local: do not add them to this repository.

KappSight v1.1.0: consolidated photo, clue, answer and feedback; new Photo choices mode, with missed/hinted choices routed to mastery review. KappType and KappStudy retain their existing scoring conventions. Multiple-choice photo quiz uses choice accuracy rather than typing WPM.

KappStudy's editable sources are not present on this repository, so this update keeps the previous compiled bundle untouched and adds a cache-busted version with two small parser/rendering changes. Test the actual browser flow before merging.
