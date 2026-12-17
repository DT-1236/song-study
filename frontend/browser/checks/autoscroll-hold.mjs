// A pinned gloss or a selection holds the lyrics still while the song plays:
// the Auto-scroll toggle is dimmed and badged with which one, still switches
// the setting, and once the gloss is unpinned the lyrics scroll straight
// back to the line being sung. A click on Pause keeps the pin. On touch, a
// press holds them from its start, a tap's end scrolls back as an unpin
// does, and a swipe's doesn't.
import {
  afterEffects,
  center,
  check,
  DESKTOP,
  finger,
  isShown,
  PHONE,
  playedPast,
  playerReady,
  token,
  tokenized,
} from '../harness.mjs'

// LONG_PRESS_MS in DocumentViewPage.
const LONG_PRESS_MS = 500

// The Auto-scroll toggle on `page`, its hold badge, and what it shows.
const toggleOf = (page) => page.locator('.player-autoscroll-toggle')
const badgeOf = (page) => toggleOf(page).locator('.autoscroll-hold-badge')
const stateOf = (page) =>
  toggleOf(page).evaluate((el) => ({
    pressed: el.getAttribute('aria-pressed'),
    held: el.classList.contains('held'),
    title: el.title,
    badge: Boolean(el.querySelector('.autoscroll-hold-badge')),
  }))
// In the page: whether the line being sung is between the top of the
// screen and the player bar.
const playingLineInView = () => {
  const line = document.querySelector('.lyrics-box .playing')
  if (!line) return false
  const r = line.getBoundingClientRect()
  const bar = document.querySelector('.player-controls').getBoundingClientRect()
  return r.top >= 0 && r.bottom <= bar.top + 1
}
// Starts counting auto-scroll's scrolls to the line being sung on `page`.
const countScrollsToLine = (page) =>
  page.evaluate(() => {
    window.scrollsToLine = 0
    if (window.countingScrolls) return
    window.countingScrolls = true
    const scrollIntoView = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (...args) {
      if (this === document.querySelector('.lyrics-box .playing'))
        window.scrollsToLine += 1
      return scrollIntoView.apply(this, args)
    }
  })
const scrollsToLine = (page) => page.evaluate(() => window.scrollsToLine)
// Scrolls the lyrics on `page` to their end.
const scrollToEnd = (page) =>
  page.$eval('.content', (el) => (el.scrollTop = el.scrollHeight))

await check('autoscroll-hold', async (h) => {
  const id = await h.videoDocument()
  // The first line lasts long enough to check against while it's sung.
  await h.timeLines(id, { start: 0, step: 5 })
  const page = await h.open(`/documents/${id}`, DESKTOP)
  await tokenized(page)
  await playerReady(page)

  const toggle = toggleOf(page)
  const badge = badgeOf(page)
  const state = () => stateOf(page)

  h.step('nothing pinned')
  let s = await state()
  h.expect(
    s.pressed === 'true' && !s.held && !s.badge,
    'auto-scroll is on and not dimmed',
    JSON.stringify(s),
  )

  h.step('pin a gloss')
  const first = await token(page, '蜘蛛')
  await first.click()
  await page.waitForSelector('.gloss-popup')
  await badge.waitFor()
  s = await state()
  h.expect(
    s.held && s.badge && s.title === 'Paused while a gloss is pinned',
    'the toggle is dimmed with a pin badge',
    JSON.stringify(s),
  )
  await h.screenshot(page, 'pinned')

  h.step('switch auto-scroll while pinned')
  await toggle.click()
  s = await state()
  h.expect(
    s.pressed === 'false' && !s.held && !s.badge,
    'a click turns auto-scroll off, and the badge goes',
    JSON.stringify(s),
  )
  h.expect(
    await isShown(page, '.gloss-popup'),
    'the gloss stays pinned after the toggle is clicked',
  )
  await toggle.click()
  s = await state()
  h.expect(
    s.pressed === 'true' && s.held && s.badge,
    'a second click turns it on, dimmed with the badge again',
    JSON.stringify(s),
  )

  h.step('play while pinned, scrolled to the end')
  // Unpinned first, so the gloss pinned at the end is the one held.
  await first.click()
  await scrollToEnd(page)
  const last = page.locator('.lyrics-box .token.has-gloss').last()
  await last.click()
  await page.waitForSelector('.gloss-pinned')
  const scrollTop = () =>
    page.$eval('.content', (el) => Math.round(el.scrollTop))
  // After the pin's own effects, which may scroll.
  await afterEffects(page)
  const before = await scrollTop()
  await page.keyboard.press('Space')
  await playedPast(page, 1.5)
  h.expect(
    (await scrollTop()) === before && !(await page.evaluate(playingLineInView)),
    'the first line plays above the screen while a gloss is pinned',
  )

  h.step('unpin')
  await last.click()
  await page.waitForFunction(() => !document.querySelector('.gloss-pinned'))
  h.expect(
    await page
      .waitForFunction(playingLineInView, null, { timeout: 3_000, polling: 50 })
      .then(
        () => true,
        () => false,
      ),
    'the line being sung scrolls back on screen',
  )
  await badge.waitFor({ state: 'detached' })
  s = await state()
  h.expect(!s.held && !s.badge, 'the badge goes', JSON.stringify(s))

  h.step('pause while pinned')
  const playToggle = page.locator('.player-play-toggle')
  await scrollToEnd(page)
  // A word at the top of the screen, so its gloss doesn't cover the bar.
  const topWord = page
    .locator('.lyrics-box .token.has-gloss')
    .nth(
      await page.evaluate(() =>
        [
          ...document.querySelectorAll('.lyrics-box .token.has-gloss'),
        ].findIndex((el) => el.getBoundingClientRect().top > 0),
      ),
    )
  await topWord.click()
  await page.waitForSelector('.gloss-pinned')
  await afterEffects(page)
  await countScrollsToLine(page)
  await playToggle.click()
  await page.waitForSelector('.player-play-toggle[aria-label="Play"]')
  await afterEffects(page)
  h.expect(
    (await isShown(page, '.gloss-pinned')) && (await scrollsToLine(page)) === 0,
    'a click on Pause keeps the pin, and nothing scrolls',
  )

  h.step('play while pinned')
  await playToggle.click()
  await page.waitForSelector('.player-play-toggle[aria-label="Pause"]')
  await afterEffects(page)
  h.expect(
    !(await isShown(page, '.gloss-pinned')) &&
      (await scrollsToLine(page)) > 0 &&
      (await page.evaluate(playingLineInView)),
    'a click on Play unpins, and the lyrics scroll back once it plays',
  )
  await page.keyboard.press('Space')

  h.step('select words')
  await page.evaluate(() =>
    document.querySelector('.content').scrollTo({ top: 0 }),
  )
  await (await token(page, '蜘蛛')).click({ modifiers: ['Shift'] })
  await page.waitForSelector('.selection-panel')
  // The toggle hears of the selection one render after the panel shows it.
  await badge.waitFor()
  s = await state()
  h.expect(
    s.held && s.badge && s.title === 'Paused while words are selected',
    'a selection dims the toggle with a tap badge',
    JSON.stringify(s),
  )
  await h.screenshot(page, 'selected')
  await toggle.click()
  h.expect(
    await isShown(page, '.selection-panel'),
    'the selection stays after the toggle is clicked',
  )

  h.step('phone: a press shows the pin badge only once it pins')
  const phone = await h.open(`/documents/${id}`, PHONE)
  await tokenized(phone)
  await playerReady(phone)
  const phoneBadge = badgeOf(phone)
  // Records whether the badge ever shows, however briefly.
  const watchBadge = () =>
    phone.evaluate(() => {
      window.badgeShown = false
      new MutationObserver(() => {
        if (document.querySelector('.autoscroll-hold-badge'))
          window.badgeShown = true
      }).observe(document.querySelector('.player-autoscroll-toggle'), {
        childList: true,
        subtree: true,
      })
    })
  const f = await finger(phone)
  const at = await center(await token(phone, '蜘蛛'))
  await watchBadge()
  await f.down(at.x, at.y)
  await f.up()
  await phone.waitForSelector('.gloss-popup')
  await afterEffects(phone)
  h.expect(
    !(await phone.evaluate(() => window.badgeShown)),
    'a tap never shows the badge',
  )
  await phone.locator('.gloss-popup .gloss-close').tap()
  await f.down(at.x, at.y)
  await phoneBadge.waitFor({ timeout: LONG_PRESS_MS * 2 })
  h.expect(
    (await phone
      .locator('.gloss-pinned, .gloss-popup button[aria-label^="Pinned"]')
      .count()) === 1 &&
      (await stateOf(phone)).title === 'Paused while a gloss is pinned',
    'a hold shows the pin badge once it pins',
  )
  await f.up()
  await phone.locator('.gloss-popup .gloss-close').tap()
  await phoneBadge.waitFor({ state: 'detached' })

  h.step('phone: a tap while playing scrolls to the line, then the word')
  await phone.locator('.player-controls button[aria-label="Play"]').tap()
  // Playing, not only marked: the first line is marked sung while paused.
  await phone.waitForSelector('.player-controls button[aria-label="Pause"]')
  await scrollToEnd(phone)
  // What each scroll into view is to: the line being sung (auto-scroll), the
  // word whose preview opened, or something else.
  await phone.evaluate(() => {
    window.scrolledTo = []
    const scrollIntoView = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (...args) {
      window.scrolledTo.push(
        this.classList.contains('gloss-open')
          ? 'word'
          : this === document.querySelector('.lyrics-box .playing')
            ? 'line'
            : 'other',
      )
      return scrollIntoView.apply(this, args)
    }
  })
  // Held as the element itself: the preview opens inside it, and could
  // change what a selector matches.
  const lastWord = await phone
    .locator('.lyrics-box .token.has-gloss')
    .last()
    .elementHandle()
  const box = await lastWord.boundingBox()
  await f.down(box.x + box.width / 2, box.y + box.height / 2)
  await f.up()
  await phone.waitForSelector('.gloss-popup')
  await afterEffects(phone)
  h.expect(
    await lastWord.evaluate((el) => el.classList.contains('gloss-open')),
    "the tapped word's preview is the one open",
  )
  const scrolledTo = await phone.evaluate(() => window.scrolledTo)
  h.expect(
    scrolledTo.includes('line') && scrolledTo.at(-1) === 'word',
    "a tap's end scrolls to the line being sung, then the preview to its word",
    JSON.stringify(scrolledTo),
  )
  const wordBox = await lastWord.boundingBox()
  const sheetTop = (await phone.locator('.gloss-popup').boundingBox()).y
  h.expect(
    wordBox.y >= 0 && wordBox.y + wordBox.height <= sheetTop + 0.5,
    'the tapped word ends in view above the sheet',
    JSON.stringify({ wordBox, sheetTop }),
  )

  h.step('phone: a swipe from a word while playing does not scroll back')
  await phone.locator('.gloss-popup .gloss-close').tap()
  await scrollToEnd(phone)
  await phone.evaluate(() => (window.scrolledTo = []))
  const from = await center(
    phone.locator('.lyrics-box .token.has-gloss').last(),
  )
  await f.swipe(from.x, from.y, 120)
  await afterEffects(phone)
  h.expect(
    !(await phone.evaluate(() => window.scrolledTo.includes('line'))),
    'the lyrics are not scrolled back to the line being sung',
  )
  await phone.locator('.player-controls button[aria-label="Pause"]').tap()
})
