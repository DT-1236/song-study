# Click-through walkthroughs

Two pages that show every screen of the app, made from screenshots of the
real app in the browser harness: one for a phone (iPhone 13, 390 × 664 CSS
px, the page area of Safari), and one for a desktop (1280 × 800). Each page
is one HTML file with all its images in it. It loads nothing from the
network, so it works offline and as an email attachment.

The output goes to `$WALKTHROUGH_OUT`, or `~/Dev/personal/song-study-mockups`
if it is not set:

| Path                                                   | What                                       |
| ------------------------------------------------------ | ------------------------------------------ |
| `screenshots/phone/*.png`, `screenshots/desktop/*.png` | The screenshots, at the device's density.  |
| `screenshots/screens.json`                             | The screens and their measured tap areas.  |
| `walkthrough/song-study-phone-walkthrough.html`        | The phone walkthrough.                     |
| `walkthrough/song-study-desktop-walkthrough.html`      | The desktop walkthrough.                   |
| `walkthrough/song-study-walkthroughs.zip`              | Both pages, made only when all tests pass. |

## Make them again

From `frontend/`:

```bash
make -C .. browser-up FRESH=1            # a new seed: the study cards start unanswered
node browser/walkthrough/capture.mjs     # about 3 minutes; the screenshots and screens.json
node browser/walkthrough/build.mjs       # the pages, then the test, then the zip
```

- `capture.mjs --only phone` (or `desktop`) captures one device, and
  `--screen <id>` one screen. The other screens keep their earlier data.
- Capture after `FRESH=1`. The capture answers a study card, so a second
  capture on the same seed shows a different first card.
- `build.mjs --no-test` skips the test, and leaves the zip as it was.

## Change a screen

`screens.mjs` lists the screens, in the order of the pages' side list. Each
screen has its route, a `setup` that puts the page in the state to show, and
its tap areas as selectors. `capture.mjs` measures each tap area on the page
itself: it is the part of the element that a click reaches, so a part under
the top bar or the player bar is not in it. Thus a change to the app's
layout needs no change here, but a changed selector does.

- `CHROME` holds the app's own navigation (the side bar on a desktop; ☰ and
  Dict on a phone). Every screen gets it, except a screen with
  `chrome: false`.
- A tap area can go to a screen id or to `back`. A screen that has no
  history goes back to its `parent`.
- The search results are made up (`SONGS`, `LRCLIB`), so the capture reaches
  nothing outside the harness and shows no real song's lyrics. The lyrics
  are the seed's public-domain text.

The page layout and its frames (an iPhone with Safari, a browser window) are
in `template.html`.

## Test

`node browser/walkthrough/test.mjs` tests `screens.json` and the built pages
(about 1,500 checks, 20 seconds). `build.mjs` runs it.

- Data: every target and parent is a screen of the device, every tap area
  is inside the screen, and taps from the start screen open every screen.
- Pages: each image loads and has the shape of the viewport; a mouse click
  on the center of each tap area opens the correct screen; no other tap area
  covers that center; the Back button goes to the previous screen; a link
  such as `#doc-study` opens that screen; the frame fits a 1280 × 720 window
  and a phone's; there are no script errors and no network requests.
- The test cannot see if a tap area is on the correct button. To check that
  by eye, run `node browser/walkthrough/test.mjs --images <folder>`. It saves
  an image of each screen with its tap areas.
