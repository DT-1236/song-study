// Takes the walkthrough's screenshots in the browser harness, and measures
// the tap areas of each screen (README.md in this folder).
//
//   make browser-up FRESH=1
//   node browser/walkthrough/capture.mjs [--only phone|desktop] [--screen id]
//
// Writes <out>/screenshots/<device>/<id>.png and <out>/screenshots/screens.json,
// where <out> is $WALKTHROUGH_OUT or ~/Dev/personal/song-study-mockups.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { CHROME, SCREENS } from './screens.mjs'

// About 4 seconds a screen, so the harness's 100-second default is too short.
// It's read when the harness loads, so set it before the import.
process.env.BROWSER_CHECK_TIMEOUT ??= '600'
const { check, PHONE, playerReady, settle, tapOrClick, token, tokenized } =
  await import('../harness.mjs')

const OUT =
  process.env.WALKTHROUGH_OUT ??
  join(homedir(), 'Dev/personal/song-study-mockups')
const SHOTS = join(OUT, 'screenshots')

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}

// The harness's desktop, at a Retina display's density so that text stays
// sharp when the walkthrough shows it.
const DESKTOP = {
  name: 'desktop',
  options: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 },
}
const DEVICES = {
  phone: { device: PHONE, label: 'iPhone 13' },
  desktop: { device: DESKTOP, label: 'Desktop' },
}

// Moves the app to `path` without a page load, as a link in the app does:
// the side bar's document tabs live only in the page's memory.
async function navigate(page, path) {
  await page.evaluate((path) => {
    history.pushState(history.state, '', path)
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
  await page.waitForURL(`**${path}`)
}

// The part of the element that a tap reaches, in percent of the viewport: the
// box of the points of a grid over it where it's the topmost element. A
// part under the top bar or the player bar, or outside the viewport, isn't
// in it. Null if no part is.
async function tapArea(locator) {
  const handle = await locator
    .elementHandle({ timeout: 1000 })
    .catch(() => null)
  if (!handle) return null
  return handle.evaluate((el) => {
    const box = el.getBoundingClientRect()
    // Only the part inside the viewport, so that the grid is fine where it
    // counts on an element much taller than the screen (the lyrics).
    const r = {
      left: Math.max(0, box.left),
      top: Math.max(0, box.top),
      right: Math.min(innerWidth, box.right),
      bottom: Math.min(innerHeight, box.bottom),
    }
    if (r.right <= r.left || r.bottom <= r.top) return null
    const N = 40
    const sx = (r.right - r.left) / N
    const sy = (r.bottom - r.top) / N
    let x1 = Infinity
    let y1 = Infinity
    let x2 = -Infinity
    let y2 = -Infinity
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        // The center of each cell of the grid.
        const x = r.left + sx * (i + 0.5)
        const y = r.top + sy * (j + 0.5)
        const hit = document.elementFromPoint(x, y)
        if (!hit || !(hit === el || el.contains(hit))) continue
        x1 = Math.min(x1, x - sx / 2)
        y1 = Math.min(y1, y - sy / 2)
        x2 = Math.max(x2, x + sx / 2)
        y2 = Math.max(y2, y + sy / 2)
      }
    }
    if (x1 === Infinity) return null
    const pct = (v, size) =>
      Math.round(Math.min(100, Math.max(0, (v / size) * 100)) * 100) / 100
    return [
      pct(x1, innerWidth),
      pct(y1, innerHeight),
      pct(x2, innerWidth),
      pct(y2, innerHeight),
    ]
  })
}

async function measure(page, spec) {
  let locator
  if (spec.sel === '.token' && spec.text) {
    locator = await token(page, spec.text).catch(() => null)
    if (!locator) return null
  } else {
    locator = page
      .locator(spec.sel, spec.text ? { hasText: spec.text } : {})
      .nth(spec.nth ?? 0)
    if ((await locator.count()) === 0) return null
  }
  return tapArea(locator)
}

await check('walkthrough', async (h) => {
  const only = option('--only')
  const onlyScreen = option('--screen')
  const docId = await h.videoDocument()
  // Every lyric line five seconds long, from 30 s in, so each has a play
  // button and the player bar can follow along.
  await h.timeLines(docId, { start: 30, step: 5 })
  const resolve = (path) => path.replace(':doc', docId)

  // An earlier run's data, so that --only and --screen keep the rest.
  const dataPath = join(SHOTS, 'screens.json')
  const old = existsSync(dataPath)
    ? JSON.parse(readFileSync(dataPath, 'utf8'))
    : { screens: [] }
  const oldById = Object.fromEntries(old.screens.map((s) => [s.id, s]))

  const screens = SCREENS.map((s) => ({
    id: s.id,
    section: s.section,
    title: s.title,
    note: s.note,
    ...(s.parent && { parent: s.parent }),
    ...(s.entry && { entry: s.entry }),
    path: resolve(s.path),
    devices: { ...oldById[s.id]?.devices },
  }))

  for (const [key, { device }] of Object.entries(DEVICES)) {
    if (only && only !== key) continue
    mkdirSync(join(SHOTS, key), { recursive: true })
    for (const [i, s] of SCREENS.entries()) {
      const devices = s.devices ?? ['phone', 'desktop']
      if (!devices.includes(key)) {
        delete screens[i].devices[key]
        continue
      }
      if (onlyScreen && onlyScreen !== s.id) continue
      h.step(`${key}: ${s.id}`)

      // Open the song first, so that the side bar has its tab, then go to
      // the screen's own page.
      const docPath = resolve('/documents/:doc')
      const page = await h.open(docPath, device)
      await tokenized(page)
      const path = resolve(s.path)
      if (path !== docPath) await navigate(page, path)
      await page.waitForLoadState('networkidle').catch(() => {})
      await settle(page)
      await s.setup?.(page, {
        h,
        device: key,
        tap: (locator) => tapOrClick(page, locator),
        token,
        settle,
        playerReady,
      })
      await page.evaluate(() => document.fonts.ready)
      await settle(page)

      const file = `${s.id}.png`
      await page.screenshot({
        path: join(SHOTS, key, file),
        animations: 'disabled',
      })

      const specs = [
        ...s.hot.filter((spec) => !spec.devices || spec.devices.includes(key)),
        ...(s.chrome === false ? [] : CHROME[key]),
      ]
      const hot = []
      for (const spec of specs) {
        const area = await measure(page, spec)
        h.expect(
          area !== null,
          `${key} ${s.id}: tap area ${spec.sel} ${spec.text ?? ''} → ${spec.to}`,
        )
        if (area) hot.push([...area, spec.to])
      }
      // The smaller areas last, so that they're on top of a larger one that
      // holds them (a word in the lyrics box).
      const size = ([x1, y1, x2, y2]) => (x2 - x1) * (y2 - y1)
      hot.sort((a, b) => size(b) - size(a))
      screens[i].devices[key] = { file, hot }
      await page.context().close()
    }
  }

  const data = {
    start: 'new',
    devices: Object.fromEntries(
      Object.entries(DEVICES).map(([key, { device, label }]) => [
        key,
        {
          name: label,
          width: device.options.viewport.width,
          height: device.options.viewport.height,
          scale: device.options.deviceScaleFactor ?? 1,
        },
      ]),
    ),
    screens: screens.filter((s) => Object.keys(s.devices).length > 0),
  }
  writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n')
  console.log(`wrote ${dataPath}`)
})
