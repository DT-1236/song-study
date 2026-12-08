// Builds the walkthroughs from capture.mjs's screenshots: one HTML file for
// each device, with every image inside it, so that it works offline and as
// an email attachment (README.md in this folder).
//
//   node browser/walkthrough/build.mjs [--no-test]
//
// Reads <out>/screenshots, writes <out>/walkthrough/song-study-<device>-walkthrough.html,
// then runs test.mjs. If all tests pass, it makes <out>/walkthrough/song-study-walkthroughs.zip.
// <out> is $WALKTHROUGH_OUT or ~/Dev/personal/song-study-mockups.
import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser } from '../harness.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT =
  process.env.WALKTHROUGH_OUT ??
  join(homedir(), 'Dev/personal/song-study-mockups')
const SHOTS = join(OUT, 'screenshots')
const PAGES = join(OUT, 'walkthrough')
const ZIP = join(PAGES, 'song-study-walkthroughs.zip')

// The image width, in multiples of the device's CSS px: enough for sharp text
// on a Retina display, at about 40 to 120 KB an image.
const SCALE = { phone: 2, desktop: 1.25 }
const QUALITY = 0.8
const NAMES = { phone: 'phone', desktop: 'desktop' }

const pageFile = (device) => `song-study-${device}-walkthrough.html`

// The PNG at `path` as a WebP data URI `width` px wide, encoded by the
// browser's own canvas.
async function webp(page, path, width) {
  const png = `data:image/png;base64,${readFileSync(path).toString('base64')}`
  const uri = await page.evaluate(
    async ([src, width, quality]) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round((img.naturalHeight * width) / img.naturalWidth)
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', quality)
    },
    [png, width, QUALITY],
  )
  if (!uri.startsWith('data:image/webp')) {
    throw new Error('this browser cannot encode WebP')
  }
  return uri
}

const data = JSON.parse(readFileSync(join(SHOTS, 'screens.json'), 'utf8'))
const template = readFileSync(join(HERE, 'template.html'), 'utf8')
// Prettier formats template.html, so the build stops if it moves these.
for (const mark of ['/*__TITLE__*/', '/*__DATA__*/ null']) {
  if (!template.includes(mark)) throw new Error(`template.html has no ${mark}`)
}
const devices = Object.keys(data.devices)
mkdirSync(PAGES, { recursive: true })

const browser = await launchBrowser()
const page = await browser.newPage()
for (const device of devices) {
  const spec = data.devices[device]
  const screens = data.screens
    .filter((s) => s.devices[device])
    .map(({ devices: perDevice, ...s }) => ({
      ...s,
      hot: perDevice[device].hot,
    }))
  const images = {}
  for (const s of data.screens.filter((s) => s.devices[device])) {
    images[s.id] = await webp(
      page,
      join(SHOTS, device, s.devices[device].file),
      Math.round(spec.width * SCALE[device]),
    )
  }
  const other = devices.find((d) => d !== device)
  const pageData = {
    device,
    devices: { [device]: spec },
    start: data.start,
    other: other && { name: NAMES[other], file: pageFile(other) },
    screens,
    images,
  }
  const html = template
    .replace('/*__TITLE__*/', `${NAMES[device]} walkthrough`)
    // A function, so that a `$` in the data isn't read as a pattern.
    .replace('/*__DATA__*/ null', () =>
      JSON.stringify(pageData).replace(/</g, '\\u003c'),
    )
  const file = join(PAGES, pageFile(device))
  writeFileSync(file, html)
  const mb = (statSync(file).size / 1e6).toFixed(1)
  console.log(`wrote ${file} (${mb} MB, ${screens.length} screens)`)
}
await browser.close()

// Make the zip only if all tests pass, so that a zip never holds a page that
// failed them.
if (process.argv.includes('--no-test')) {
  console.log('tests skipped (--no-test); the zip did not change')
} else {
  try {
    execFileSync('node', [join(HERE, 'test.mjs')], { stdio: 'inherit' })
  } catch {
    rmSync(ZIP, { force: true })
    console.error(`tests failed: ${ZIP} removed`)
    process.exit(1)
  }
  rmSync(ZIP, { force: true })
  execFileSync('zip', [
    '-9',
    '-j',
    '-q',
    ZIP,
    ...devices.map((d) => join(PAGES, pageFile(d))),
  ])
  console.log(`wrote ${ZIP} (${(statSync(ZIP).size / 1e6).toFixed(1)} MB)`)
}
