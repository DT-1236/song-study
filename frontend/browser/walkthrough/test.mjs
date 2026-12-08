// Tests the walkthroughs: the data capture.mjs wrote, and the pages
// build.mjs made from it (README.md in this folder).
//
//   node browser/walkthrough/test.mjs [--images DIR] [--only phone|desktop]
//
// --images saves an image of each screen with its tap areas shown, to check
// by eye that each area is on its button: the test can't see that.
// Exit code 0 if all tests pass, 1 if one fails.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { launchBrowser } from '../harness.mjs'

const OUT =
  process.env.WALKTHROUGH_OUT ??
  join(homedir(), 'Dev/personal/song-study-mockups')
const DATA = JSON.parse(
  readFileSync(join(OUT, 'screenshots', 'screens.json'), 'utf8'),
)
const pageFile = (device) =>
  join(OUT, 'walkthrough', `song-study-${device}-walkthrough.html`)

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const imagesDir = option('--images')
const devices = option('--only')
  ? [option('--only')]
  : Object.keys(DATA.devices)

const failures = []
let passed = 0
const check = (ok, message) => {
  if (ok) passed++
  else failures.push(message)
}

// ------------------------------------------------------------------- 1. data
function testData() {
  const ids = new Set(DATA.screens.map((s) => s.id))
  check(ids.size === DATA.screens.length, 'screen ids are not unique')
  for (const device of devices) {
    const screens = DATA.screens.filter((s) => s.devices[device])
    const here = new Set(screens.map((s) => s.id))
    check(here.has(DATA.start), `(${device}) the start screen is not a screen`)
    for (const s of screens) {
      if (s.parent) {
        check(
          here.has(s.parent),
          `${s.id} (${device}): parent "${s.parent}" is not a screen`,
        )
      }
      for (const h of s.devices[device].hot) {
        const [x1, y1, x2, y2, to] = h
        const where = `${s.id} (${device}) [${h.join(', ')}]`
        check(h.length === 5, `${where}: a tap area needs 5 values`)
        check(
          to === 'back' || here.has(to),
          `${where}: target "${to}" is not a screen`,
        )
        check(
          [x1, y1, x2, y2].every((v) => v >= 0 && v <= 100),
          `${where}: values must be 0 to 100`,
        )
        check(x1 < x2 && y1 < y2, `${where}: x1 < x2 and y1 < y2 are necessary`)
      }
    }

    // Every screen opens from the start screen with taps. A screen with
    // "entry": "list" opens only from the side list, so a search starts
    // from it too.
    const reach = new Set()
    const queue = [
      DATA.start,
      ...screens.filter((s) => s.entry === 'list').map((s) => s.id),
    ]
    while (queue.length) {
      const id = queue.shift()
      if (reach.has(id) || !here.has(id)) continue
      reach.add(id)
      const s = screens.find((x) => x.id === id)
      for (const h of s.devices[device].hot)
        if (h[4] !== 'back') queue.push(h[4])
    }
    for (const s of screens) {
      check(
        reach.has(s.id),
        `${s.id} (${device}): no tap path opens this screen. Add a tap area, or "entry": "list".`,
      )
    }
  }
}

// ------------------------------------------------------------------- 2. page
async function testPage(browser, device) {
  const spec = DATA.devices[device]
  const screens = DATA.screens.filter((s) => s.devices[device])
  const file = pageFile(device)
  const context = await browser.newContext({
    viewport: { width: 1440, height: 950 },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // The page loads nothing from the network.
  const requests = []
  page.on('request', (r) => {
    if (!/^(file|data):/.test(r.url())) requests.push(r.url())
  })
  await page.goto(`file://${file}`)
  await page.waitForFunction(
    () => typeof state === 'object' && document.querySelector('#list button'),
  )

  // Opens a screen with an empty history, as the side list does.
  const open = (id) =>
    page.evaluate((id) => {
      state.history = []
      state.screen = id
      render(false)
    }, id)
  const current = () => page.evaluate(() => state.screen)

  for (const s of screens) {
    await open(s.id)

    // The image loads, and its shape is the shape of the device's viewport.
    const img = await page.evaluate(async () => {
      const src = DATA.images[state.screen]
      const shown = document.getElementById('img').src === src
      const el = new Image()
      el.src = src
      await el.decode().catch(() => {})
      return { w: el.naturalWidth, h: el.naturalHeight, shown }
    })
    check(img.shown, `${s.id} (${device}): the page does not show its image`)
    check(img.w > 0, `${s.id} (${device}): the image does not load`)
    if (img.w > 0) {
      check(
        Math.abs(img.h / img.w - spec.height / spec.width) < 0.01,
        `${s.id} (${device}): the image is not the shape of the viewport`,
      )
    }

    if (imagesDir) {
      mkdirSync(imagesDir, { recursive: true })
      await page.evaluate(() => {
        state.showHot = true
        render(false)
      })
      const n = String(DATA.screens.indexOf(s) + 1).padStart(2, '0')
      await page
        .locator('#screen')
        .screenshot({ path: join(imagesDir, `${device}-${n}-${s.id}.png`) })
      await page.evaluate(() => {
        state.showHot = false
        render(false)
      })
    }

    // Click the center of each tap area with the mouse.
    const count = await page.locator('.hot').count()
    for (let i = 0; i < count; i++) {
      await open(s.id)
      const hot = await page.evaluate((i) => {
        const el = document.querySelectorAll('.hot')[i]
        const r = el.getBoundingClientRect()
        const x = r.left + r.width / 2
        const y = r.top + r.height / 2
        return {
          to: el.dataset.to,
          x,
          y,
          covered: document.elementFromPoint(x, y) !== el,
        }
      }, i)
      const where = `${s.id} (${device}) tap area to "${hot.to}"`
      check(!hot.covered, `${where}: another tap area covers its center`)
      await page.mouse.click(hot.x, hot.y)
      const want = hot.to === 'back' ? s.parent : hot.to
      if (hot.to === 'back') {
        check(
          !!s.parent,
          `${where}: "back" has nowhere to go with no history. Add a parent.`,
        )
      }
      if (want) {
        const now = await current()
        check(
          now === want,
          `${where}: the click opened "${now}", not "${want}"`,
        )
      }
    }
  }

  // Back goes to the screen that opened the current screen.
  const withLink = screens.find((s) =>
    s.devices[device].hot.some((h) => h[4] !== 'back'),
  )
  const to = withLink.devices[device].hot.find((h) => h[4] !== 'back')[4]
  await open(withLink.id)
  await page.evaluate((to) => go(to), to)
  await page.click('#back')
  check(
    (await current()) === withLink.id,
    `(${device}) the Back button does not go to the previous screen`,
  )

  // A link to a screen opens it.
  const last = screens[screens.length - 1].id
  await page.goto(`file://${file}#${last}`)
  await page.reload()
  await page.waitForFunction(() => typeof state === 'object')
  check(
    (await current()) === last,
    `(${device}) the link #${last} opened ${await current()}`,
  )

  // The whole frame shows in a small laptop's window and in a phone's, and
  // the page doesn't scroll sideways.
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport)
    await page.evaluate(() => layout())
    const fit = await page.evaluate(() => {
      const r = document.getElementById('frameBox').getBoundingClientRect()
      return {
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        page: document.documentElement.scrollWidth,
        win: innerWidth,
      }
    })
    const size = `${viewport.width} × ${viewport.height}`
    check(
      fit.left >= 0 && fit.right <= fit.win,
      `(${device}) in a ${size} window, the frame is wider than the window`,
    )
    check(
      fit.page <= fit.win,
      `(${device}) in a ${size} window, the page scrolls sideways`,
    )
  }

  check(errors.length === 0, `(${device}) script errors: ${errors.join('; ')}`)
  check(
    requests.length === 0,
    `(${device}) network requests: ${requests.join(', ')}`,
  )
  await context.close()
}

// -------------------------------------------------------------------- run
for (const device of devices) {
  if (!existsSync(pageFile(device))) {
    console.error(`Not found: ${pageFile(device)}. Run build.mjs first.`)
    process.exit(1)
  }
}
testData()
const browser = await launchBrowser()
try {
  for (const device of devices) await testPage(browser, device)
} catch (e) {
  failures.push(`the page test stopped: ${e.message.split('\n')[0]}`)
} finally {
  await browser.close()
}
for (const f of failures) console.log(`FAIL ${f}`)
console.log(
  `${passed} checks passed, ${failures.length} failed (${DATA.screens.length} screens, devices: ${devices.join(', ')}).`,
)
if (imagesDir) console.log(`Images of the tap areas: ${imagesDir}`)
process.exit(failures.length ? 1 : 0)
