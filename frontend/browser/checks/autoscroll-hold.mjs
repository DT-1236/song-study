// A pinned gloss or a selection holds the lyrics still while the song plays:
// the Auto-scroll toggle is dimmed and badged with which one, still switches
// the setting, and once the gloss is unpinned the lyrics scroll straight
// back to the line being sung. On touch, a press holds them from its start,
// and its end scrolls back as an unpin does.
import {
  center,
  check,
  DESKTOP,
  finger,
  isShown,
  PHONE,
  playerReady,
  token,
  tokenized,
  videoFrame,
} from '../harness.mjs'

await check('autoscroll-hold', async (h) => {
  const id = await h.videoDocument()
  // The first line lasts long enough to check against while it's sung.
  await h.timeLines(id, { start: 0, step: 5 })
  const page = await h.open(`/documents/${id}`, DESKTOP)
  await tokenized(page)
  await playerReady(page)

  const toggle = page.locator('.player-autoscroll-toggle')
  const badge = toggle.locator('.autoscroll-hold-badge')
  const state = () =>
    toggle.evaluate((el) => ({
      pressed: el.getAttribute('aria-pressed'),
      held: el.classList.contains('held'),
      title: el.title,
      badge: Boolean(el.querySelector('.autoscroll-hold-badge')),
    }))
  // Whether the line being sung is between the top of the screen and the
  // player bar.
  const playingInView = () =>
    page.evaluate(() => {
      const line = document.querySelector('.lyrics-box .playing')
      if (!line) return null
      const r = line.getBoundingClientRect()
      const bar = document
        .querySelector('.player-controls')
        .getBoundingClientRect()
      return r.top >= 0 && r.bottom <= bar.top + 1
    })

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
  await page.evaluate(() => {
    const content = document.querySelector('.content')
    content.scrollTo({ top: content.scrollHeight })
  })
  const last = page.locator('.lyrics-box .token.has-gloss').last()
  await last.click()
  await page.waitForSelector('.gloss-pinned')
  const scrollTop = () =>
    page.$eval('.content', (el) => Math.round(el.scrollTop))
  const before = await scrollTop()
  await page.keyboard.press('Space')
  await page.waitForSelector('.lyrics-box .playing')
  const frame = await videoFrame(page)
  await frame.waitForFunction(
    () => document.querySelector('video').currentTime > 1.5,
    null,
    { timeout: 15_000, polling: 250 },
  )
  h.expect(
    (await scrollTop()) === before && (await playingInView()) === false,
    'the first line plays above the screen while a gloss is pinned',
  )

  h.step('unpin')
  await last.click()
  await page.waitForFunction(() => !document.querySelector('.gloss-pinned'))
  await page
    .waitForFunction(
      () => {
        const line = document.querySelector('.lyrics-box .playing')
        const bar = document
          .querySelector('.player-controls')
          .getBoundingClientRect()
        const r = line?.getBoundingClientRect()
        return r && r.top >= 0 && r.bottom <= bar.top + 1
      },
      null,
      { timeout: 3_000, polling: 50 },
    )
    .catch(() => {})
  h.expect(await playingInView(), 'the line being sung scrolls back on screen')
  await badge.waitFor({ state: 'detached' })
  s = await state()
  h.expect(!s.held && !s.badge, 'the badge goes', JSON.stringify(s))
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

  h.step('phone: a press holds from its start')
  const phone = await h.open(`/documents/${id}`, PHONE)
  await tokenized(phone)
  await playerReady(phone)
  const phoneBadge = phone.locator(
    '.player-autoscroll-toggle .autoscroll-hold-badge',
  )
  const f = await finger(phone)
  const word = await token(phone, '蜘蛛')
  let at = await center(word)
  await f.down(at.x, at.y)
  await phoneBadge.waitFor({ timeout: 400 })
  h.expect(
    (await phone.locator('.player-autoscroll-toggle').getAttribute('title')) ===
      'Paused while a gloss is pinned',
    'a touch held on a word badges the toggle with a pin before it pins',
  )
  await f.up()
  await phoneBadge.waitFor({ state: 'detached' })
  h.expect(
    (await isShown(phone, '.gloss-popup')) &&
      (await phone
        .locator('.gloss-pinned, .gloss-popup button[aria-label^="Pinned"]')
        .count()) === 0,
    'a tap opens a preview, and the badge goes',
  )
  await phone.locator('.gloss-popup .gloss-close').tap()

  h.step('phone: a tap while playing scrolls to the line, then the word')
  await phone.locator('.player-controls button[aria-label="Play"]').tap()
  // Playing, not only marked: the first line is marked sung while paused.
  await phone.waitForSelector('.player-controls button[aria-label="Pause"]')
  await phone.evaluate(() => {
    const content = document.querySelector('.content')
    content.scrollTo({ top: content.scrollHeight })
  })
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
  // Effects run before the next frame.
  await phone.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))),
  )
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
  await phone.locator('.player-controls button[aria-label="Pause"]').tap()
})
