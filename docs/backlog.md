# Backlog

Improvements a review turned up that weren't worth doing in the change that
found them. Each entry says where it came from and what doing it would cost,
so it can be picked up without re-deriving the reasoning.

## /simplify on PRs #167–#170 (worktree install guard, split titles, ignore any gloss)

- **Make the title split a rule of `repair_boundaries`.** `_split_titles`
  in `backend/app/tokenization.py` is a second boundary pass wrapped around
  `repair_boundaries` (`backend/app/resplit.py`), with its own copy of the
  offset recount. Letting `repair_boundaries` take rules on one morpheme
  beside its pair rules in `_RULES` puts all re-splitting and offsets in one
  loop. It could also keep a title that is a JMDict headword whole, with
  resplit's `_is_dictionary_word`, though no such title is known yet.
  Costs: `repair_boundaries`' loop and the shape of its rules change.
  Opus 5, medium: a wrong boundary or offset is silent in every document.
- **Name the ignore option for what it does on a glossed word.** The option
  is now offered for every gloss, but it still says "Ignore — no gloss
  needed" and "Ignored: no gloss expected." (`IgnoreGlossButton` in
  `frontend/src/DocumentViewPage.tsx`). On a word with a gloss, its effect
  is to keep the word out of the study list (`cards.py`'s `_own_word` and
  `_unit_word`). Ask the user for the wording first. Then change the button,
  the note, and the docstrings of `set_tokens_ignored` (`main.py`) and
  `_unit_word`. Sonnet 5, low: text only, once the wording is decided.
- **Offer the ignore option only where it changes the study list.**
  `tokenDecisions` offers it for every token with a gloss, including
  particles, auxiliaries and the members of a predicate group after its
  head. Cards skip those before they read `gloss_ignored`
  (`is_grammar_word` in `_own_word`, and `_attached_grammar`), so the
  option does nothing there. Send a flag with each token for whether it
  can be studied on its own, as the backend decides it, and offer the
  option only where it is set. Sonnet 5, medium: the flag must match the
  rules in `cards.py`.
- **Stop `frontend-install` on a broken or mismatched link.** The Makefile
  skips the install whenever `frontend/node_modules` is a symlink, even if
  the link is dangling or the worktree's `package-lock.json` differs from
  the linked install's. Fail with a message in those cases. npm's
  `node_modules/.package-lock.json` has a different shape from
  `package-lock.json`, so compare with the main checkout's lockfile
  instead. Haiku 4.5, low.
- **Add a harness helper that opens "More options".** The selector
  `.more-options > summary` is typed by hand in
  `frontend/browser/checks/ignore-any-gloss.mjs`, `mobile-gloss-sheet.mjs`
  and `mobile-select.mjs`. An `openMoreOptions(page, scope)` in
  `frontend/browser/harness.mjs`, listed in `docs/browser-checks.md`,
  removes the copies. Haiku 4.5, low.

## /simplify on PR #166 (enrolling common words first)

- **Take a word's frequency band from its cached gloss entries.**
  `commonness.jmdict_bands` matches a word to its JMDict entries with its
  own SQL, mirroring `glosses._lookup_entries` and `_lookup` by hand, so the
  two can drift apart. `_lookup_entries` already reads the matching kana
  forms' `pri` (for `has_priority`) and drops it. Keeping it in each
  entry's JSON beside `kanji_forms`' would let the band come from the
  word's cached `gloss_lookups.entries`, narrowed by `picked_entries` for a
  card with an `idseq`. Costs: the gloss cache has to be emptied so its
  rows gain kana `pri` (allowed: see `gloss_sources`), and enrolling reads
  the heavy `entries` column from Postgres rather than querying SQLite.
  Opus 5, medium: the gloss cache's shape is shared by every gloss path.

## /simplify on backlog sweep 13 (PR #165, with PRs #160 and #161)

- **Cut a card line into its slices once.** `StudyCardView` calls
  `lineSlice` up to five times per card, and each call to `sliceSegments`
  in `frontend/src/cardText.ts` decides on its own whether it holds a
  straddling reading (the slice where the reading's run begins). They agree
  only because each applies the same rule.
  One function taking the line and its sorted cut points, returning every
  slice's segments with each reading placed once, makes "one slice shows
  each reading" explicit and lets the tests check a whole line at a time.
  Sonnet 5, medium.
- **Build the app's engine from a settable URL instead of at import.**
  `app/db.py` calls `create_engine(os.environ["DATABASE_URL"])` on import,
  so `tests/support.py` overwrites `DATABASE_URL` and hands the app's real
  URL to pytest-xdist workers in `SONG_STUDY_APP_DATABASE_URL`. A lazily
  built engine (or one tests can point elsewhere) lets every process see the
  real URL and drops the handoff and its fallback. Every importer of
  `engine` changes. Opus 5, medium: it moves the guard that keeps tests off
  the app database.
- **Copy each worker's test database from a migrated template.** Under
  `-n 4`, every worker replays all the migrations into its own database.
  Migrating `song_study_test` once (from the controller's
  `pytest_configure`, which has no `PYTEST_XDIST_WORKER`) and creating each
  worker's with `CREATE DATABASE … TEMPLATE song_study_test` replaces that
  with a file copy. Time the migrations first: it's only worth the
  coordination code if they're a noticeable share of a run. Sonnet 5,
  medium.
- **LRCLIB timing compares the database's clock with the app's.**
  `lrclib_checked_at` is set with Postgres's `now()`, but the refresh wait
  (`main.py`, `max(checked_at + wait - datetime.now(UTC), …)`) and the
  staleness checks measure it against Python's clock. Docker's Postgres
  lags the Mac's clock by the length of a sleep until it resyncs (1,033s
  after one on 2026-10-24), and then `test_lrclib.py`'s timing tests fail;
  a deployment with the database on another host would skew the same way.
  Compute the ages in SQL (`now() - lrclib_checked_at`) so one clock decides.
  Sonnet 5, medium.
