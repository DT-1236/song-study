# Backlog

Improvements a review turned up that weren't worth doing in the change that
found them. Each entry says where it came from and what doing it would cost,
so it can be picked up without re-deriving the reasoning.

## /simplify on backlog sweep 14 (PR pending, with PR #172)

- **Tap a token at its first line box, in the harness.** A token that wraps
  has a blank box center, so `token(page, surface).tap()` in
  `frontend/browser/harness.mjs` can land on the lyrics box instead. The
  gotcha in `docs/browser-checks.md` tells each check to avoid such tokens,
  and `mobile-gloss-sheet.mjs` filters them by hand. A harness function that
  taps or clicks the center of the token's first `getClientRects()` rect,
  used by the checks that tap tokens, replaces the gotcha and the filter.
  Sonnet 5, low.
- **Find why `cold-start` sometimes misses the slow note.** In about one
  run of three, `frontend/browser/checks/cold-start.mjs` fails at "phone:
  reload while the login check waits": `.loading-note-slow` doesn't appear
  within 6s, though `LoadingNote` shows it after 3s. Find whether the note
  remounts and restarts its timer (an app bug: a slow server would then
  never get the note) or the check's wait starts late, and fix that one.
  Opus 5, medium: the cause can be in the app or in the check.
