# Backlog

Improvements a review turned up that weren't worth doing in the change that
found them. Each entry says where it came from and what doing it would cost,
so it can be picked up without re-deriving the reasoning.

## Backlog sweep 14 (browser checks)

- **Fix the four failing steps of `mobile-gloss-sheet`.** On `main`
  (f3905d6), `frontend/browser/checks/mobile-gloss-sheet.mjs` fails 4 of
  its 33 steps: "a tap on blank lyrics space closes it", "the pinned sheet
  opened under the finger", "the hold's release clicks nothing in the
  sheet", and a `locator.tap` timeout at "phone: a hold low on the
  screen". Find whether the app or the check is wrong, and fix that one.
  Opus 5, medium: touch timing, and a wrong fix can hide a real bug.
