// The screens of the click-through walkthrough (README.md in this folder),
// in the order its side list shows them. capture.mjs opens each one in the
// harness, takes its screenshot and measures its tap areas.
//
// A screen:
//   id, section, title, note   what the walkthrough's panel shows
//   devices                    'phone', 'desktop' or both (the default)
//   path                       the route it opens, with :doc for the song's id
//   parent                     where Back goes when there's no history
//   entry: 'list'              opens only from the side list, not by a tap
//   chrome: false              without the app's own navigation tap areas
//   setup(page, ctx)           what to do on the page before the screenshot
//   hot                        tap areas: { sel, text?, nth?, to, devices? }.
//                              `to` is a screen id or 'back'. Each is
//                              measured where `sel` (with `text`) is drawn.

// Made-up search results, so the capture reaches nothing outside the
// harness and shows no real song's lyrics.
const SONGS = [
  ['蜘蛛の糸', 'サンプル歌手', 'サンプル盤', 236],
  ['蜘蛛の糸 (Acoustic)', 'サンプル歌手', null, 251],
  ['極楽の蓮池', 'Sample Band', 'Sample Album', 198],
].map(([title, artists, album, duration_seconds], i) => ({
  video_id: `sample${i}`,
  title,
  artists,
  album,
  duration_seconds,
  thumbnail_url: null,
}))

// The preview lines are from the seeded public-domain text: 芥川龍之介
// 「蜘蛛の糸」 (Aozora Bunko), as in backend/tests/fixtures/kumo_no_ito.py.
const PREVIEW = [
  'ある日の事でございます。',
  '御釈迦様は極楽の蓮池のふちを、',
  '独りでぶらぶら御歩きになっていらっしゃいました。',
]
const LRCLIB = [
  ['蜘蛛の糸', 'サンプル歌手', 'サンプル盤', 236, true, 'whole', 0],
  ['蜘蛛の糸', 'サンプル歌手', null, 241, false, 'whole', 5],
  ['蜘蛛の糸 (Live)', 'サンプル歌手', 'Live', 262, true, 'partial', 26],
].map(
  (
    [track_name, artist_name, album_name, duration, synced, match, delta],
    i,
  ) => ({
    id: 900 + i,
    uri: `https://lrclib.net/api/get/${900 + i}`,
    track_name,
    artist_name,
    album_name,
    duration,
    synced,
    title_match: match,
    duration_delta: delta,
    within_tolerance: delta <= 10,
    preview: PREVIEW,
  }),
)

// Scrolls the page so that `selector` is `margin` px under the top of the
// page's area (below the top bar, if there is one). The page scrolls in
// .content, not the window.
async function scrollTo(page, selector, margin = 12) {
  await page.evaluate(
    ([selector, margin]) => {
      const content = document.querySelector('.content')
      const el = document.querySelector(selector)
      const delta =
        el.getBoundingClientRect().top - content.getBoundingClientRect().top
      content.scrollTop += delta - margin
    },
    [selector, margin],
  )
}

// Scrolls the page so that the bottom of `selector` is `margin` px above the
// bottom of the page's area.
async function scrollToBottom(page, selector, margin = 12) {
  await page.evaluate(
    ([selector, margin]) => {
      const content = document.querySelector('.content')
      const el = document.querySelector(selector)
      const delta =
        el.getBoundingClientRect().bottom -
        content.getBoundingClientRect().bottom
      content.scrollTop += delta + margin
    },
    [selector, margin],
  )
}

async function stubSearches(h, page) {
  await h.stub(page, '**/api/songs/search?*', () => ({ json: SONGS }))
  await h.stub(page, '**/api/lrclib/search?*', () => ({ json: LRCLIB }))
  await h.stub(page, '**/api/lrclib/tracks/*', () => ({
    json: { text: PREVIEW.join('\n'), lines: null },
  }))
}

// A word of the first lyric line: its gloss is the one the walkthrough shows.
const WORD = '極楽'

export const SCREENS = [
  // ---------------------------------------------------------------- Add a song
  {
    id: 'new',
    section: 'Add a song',
    title: 'New document',
    note: 'The start page. Search for a song, or paste lyrics and a title.',
    path: '/new',
    hot: [
      {
        sel: '.search-dropdown:has(#song-search-query) .search-dropdown-button',
        to: 'new-song-search',
      },
      {
        sel: '.search-dropdown:has(#lrclib-search-query) .search-dropdown-button',
        to: 'new-lrclib',
      },
    ],
  },
  {
    id: 'new-song-search',
    section: 'Add a song',
    title: 'Search for a song',
    note: 'Songs from YouTube Music. Picking one fills in the title and finds its lyrics. (Sample results.)',
    path: '/new',
    parent: 'new',
    async setup(page, { h }) {
      await stubSearches(h, page)
      await page.locator('#song-search-query').fill('蜘蛛の糸')
      await page.locator('#song-search-query').press('Enter')
      await page.locator('.search-result-title').first().waitFor()
    },
    hot: [],
  },
  {
    id: 'new-lrclib',
    section: 'Add a song',
    title: 'Lyrics from LRCLIB',
    note: 'Tracks from LRCLIB, with their first lines and whether they have line timings. (Sample results.)',
    path: '/new',
    parent: 'new',
    async setup(page, { h }) {
      await stubSearches(h, page)
      await page.locator('#lrclib-search-artist').fill('サンプル歌手')
      await page.locator('#lrclib-search-query').fill('蜘蛛の糸')
      await page.locator('#lrclib-search-query').press('Enter')
      await page.locator('.search-result-title').first().waitFor()
    },
    hot: [],
  },

  // ----------------------------------------------------------------- Documents
  {
    id: 'documents',
    section: 'Songs',
    title: 'Existing documents',
    note: 'Every song, with how ready it is to sing: words known, enrolled, and due.',
    path: '/documents',
    async setup(page) {
      await page.locator('.clickable-row').first().waitFor()
    },
    hot: [{ sel: '.clickable-row', text: '(video)', to: 'doc' }],
  },
  {
    id: 'doc',
    section: 'Songs',
    title: 'A song',
    note: 'The lyrics with furigana, and the video in the player bar.',
    path: '/documents/:doc',
    parent: 'documents',
    hot: [
      { sel: '.document-header a', text: 'Study this song', to: 'doc-study' },
      { sel: '.document-header a', text: 'Run through it', to: 'run-through' },
      {
        sel: 'button.lyrics-edit-toggle',
        text: 'Link to LRCLIB',
        to: 'doc-lrclib',
      },
      {
        sel: '.lyrics-header button',
        text: 'Edit lyrics',
        to: 'doc-edit-lyrics',
      },
      { sel: '.lyrics-header button', text: 'Edit timings', to: 'doc-timings' },
      {
        sel: '.document-header a',
        text: 'View settings',
        to: 'settings',
        devices: ['phone'],
      },
      { sel: '.player-video-toggle', to: 'doc-video' },
      { sel: '.lyrics-box', to: 'doc-lyrics', devices: ['phone'] },
      { sel: '.token', text: WORD, to: 'gloss', devices: ['desktop'] },
    ],
  },
  {
    id: 'doc-lyrics',
    devices: ['phone'],
    section: 'Songs',
    title: 'A song: the lyrics',
    note: 'The same page, scrolled to the lyrics. Underlines mark the words to learn.',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page) {
      await scrollTo(page, '.lyrics-box')
    },
    hot: [
      { sel: '.token', text: WORD, to: 'gloss' },
      { sel: '.player-video-toggle', to: 'doc-video' },
    ],
  },
  {
    id: 'gloss',
    section: 'Songs',
    title: 'A word’s gloss',
    note: 'Meanings, the reading, and the grammar of a word. A plus adds it to study. Desktop: hover or click a word. Phone: tap it.',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page, { device, tap, token }) {
      await scrollTo(page, '.lyrics-box')
      const word = await token(page, WORD)
      if (device === 'desktop') await word.click()
      else await tap(word)
      await page.locator('.gloss-popup').first().waitFor()
    },
    hot: [
      { sel: '.gloss-popup .more-options > summary', to: 'gloss-more' },
      {
        sel: '.gloss-sheet-header button[aria-label="Close"]',
        to: 'back',
        devices: ['phone'],
      },
    ],
  },
  {
    id: 'gloss-more',
    section: 'Songs',
    title: 'A word’s gloss: more options',
    note: 'Corrections for a word that the app read or split wrongly.',
    path: '/documents/:doc',
    parent: 'gloss',
    async setup(page, { device, tap, token }) {
      await scrollTo(page, '.lyrics-box')
      const word = await token(page, WORD)
      if (device === 'desktop') await word.click()
      else await tap(word)
      await page.locator('.gloss-popup .more-options > summary').click()
    },
    hot: [
      {
        sel: '.gloss-sheet-header button[aria-label="Close"]',
        to: 'doc',
        devices: ['phone'],
      },
    ],
  },
  {
    id: 'doc-video',
    section: 'Songs',
    title: 'The video',
    note: 'The Video button shows the video over the lyrics. (The sample video is Big Buck Bunny, CC BY 3.0, Blender Foundation.)',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page, { playerReady }) {
      await playerReady(page)
      await page.locator('.player-video-toggle').click()
      await page.waitForTimeout(1500)
    },
    hot: [{ sel: '.player-video-toggle', to: 'back' }],
  },
  {
    id: 'doc-edit-lyrics',
    section: 'Songs',
    title: 'Edit lyrics',
    note: 'Saving the lyrics processes the furigana and glosses again.',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page) {
      await page
        .locator('.lyrics-header button', { hasText: 'Edit lyrics' })
        .click()
      await scrollTo(page, '.lyrics-header')
    },
    hot: [{ sel: '.lyrics-editor-actions button', text: 'Cancel', to: 'doc' }],
  },
  {
    id: 'doc-timings',
    section: 'Songs',
    title: 'Edit timings',
    note: 'Set when each line starts, from the video. The play buttons and auto-scroll use these times.',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page) {
      await page
        .locator('.lyrics-header button', { hasText: 'Edit timings' })
        .click()
      await page
        .locator('.lyrics-header button', { hasText: 'Save timings' })
        .waitFor()
      await scrollTo(page, '.lyrics-header')
    },
    hot: [{ sel: '.lyrics-header button', text: 'Cancel', to: 'doc' }],
  },
  {
    id: 'doc-lrclib',
    section: 'Songs',
    title: 'Link to LRCLIB',
    note: 'Take the line timings (or the lyrics too) from an LRCLIB track. (Sample results.)',
    path: '/documents/:doc',
    parent: 'doc',
    async setup(page, { h }) {
      await stubSearches(h, page)
      await page
        .locator('button.lyrics-edit-toggle', { hasText: 'Link to LRCLIB' })
        .click()
      await page.locator('.search-result-title').first().waitFor()
      await scrollTo(page, '#title')
    },
    hot: [],
  },

  // --------------------------------------------------------------------- Study
  {
    id: 'doc-study',
    section: 'Study',
    title: 'Study this song',
    note: 'One card for each enrolled word, in its line of the song. Pick what the word means or does there.',
    path: '/documents/:doc/study',
    parent: 'doc',
    async setup(page, { device }) {
      await page.locator('.study-option').first().waitFor()
      // The passage is a paragraph of prose, much longer than a line of a
      // song, so on a phone the options are below it.
      if (device === 'phone') await scrollToBottom(page, '.study-options', 24)
    },
    hot: [{ sel: '.study-option', nth: 0, to: 'doc-study-answered' }],
  },
  {
    id: 'doc-study-answered',
    section: 'Study',
    title: 'Study: the answer',
    note: 'The answer, the word, and its note. The line plays from the video.',
    path: '/documents/:doc/study',
    parent: 'doc-study',
    async setup(page) {
      await page.locator('.study-option').first().click()
      await page.locator('.study-next').waitFor()
      await scrollTo(page, '.study-reveal')
    },
    hot: [],
  },
  {
    id: 'study',
    section: 'Study',
    title: 'Study (all songs)',
    note: 'The due cards of every song together.',
    path: '/study',
    async setup(page) {
      await page
        .locator('.study-option, .study-summary, .study-page p')
        .first()
        .waitFor()
    },
    hot: [],
  },
  {
    id: 'run-through',
    section: 'Study',
    title: 'Run through the song',
    note: 'Plays the song from start to finish, and stops after each line with a word you’re forgetting.',
    path: '/documents/:doc/run-through',
    parent: 'doc',
    hot: [],
  },

  // ----------------------------------------------------------------- Reference
  {
    id: 'nav',
    devices: ['phone'],
    section: 'Reference',
    title: 'Menu',
    note: 'On a phone, the side bar opens from ☰.',
    path: '/documents/:doc',
    parent: 'doc',
    chrome: false,
    async setup(page, { settle }) {
      await page.locator('.top-bar button[aria-label="Menu"]').tap()
      await settle(page)
    },
    hot: [
      { sel: '.sidebar a', text: 'New Document', to: 'new' },
      { sel: '.sidebar a', text: 'Existing Documents', to: 'documents' },
      { sel: '.sidebar > .sidebar-scroll > a', text: 'Study', to: 'study' },
      { sel: '.sidebar-tabs a', to: 'doc' },
      {
        sel: '.sidebar-references button',
        text: 'Parts of Speech',
        to: 'pos-legend',
      },
      {
        sel: '.sidebar-references button',
        text: 'Grammar Rules',
        to: 'grammar-legend',
      },
      { sel: '.sidebar-footer a', to: 'settings' },
      { sel: '.drawer-backdrop', to: 'back' },
    ],
  },
  {
    id: 'lookup',
    section: 'Reference',
    title: 'Dictionary lookup',
    note: 'Search JMDict by word, or by romaji. On a phone, it opens from Dict.',
    path: '/documents/:doc',
    parent: 'doc',
    chrome: false,
    async setup(page, { device, settle }) {
      if (device === 'phone') {
        await page.locator('.top-bar button', { hasText: 'Dict' }).tap()
        await settle(page)
      }
      const input = page.locator('.jmdict-search-input').first()
      await input.fill('蜘蛛')
      await page.locator('.jmdict-search-results-wrap li').first().waitFor()
    },
    hot: [{ sel: '.drawer-backdrop', to: 'back', devices: ['phone'] }],
  },
  {
    id: 'pos-legend',
    section: 'Reference',
    title: 'Parts of speech',
    note: 'What each part-of-speech color and label means.',
    path: '/documents/:doc',
    parent: 'doc',
    chrome: false,
    async setup(page, { device, settle }) {
      if (device === 'phone') {
        await page.locator('.top-bar button[aria-label="Menu"]').tap()
        await settle(page)
      }
      await page
        .locator('.sidebar-references button', { hasText: 'Parts of Speech' })
        .click()
      await page.locator('dialog.pos-legend-dialog[open]').waitFor()
      await settle(page)
    },
    hot: [],
  },
  {
    id: 'grammar-legend',
    section: 'Reference',
    title: 'Grammar rules',
    note: 'Conjugations and particles, with examples.',
    path: '/documents/:doc',
    parent: 'doc',
    chrome: false,
    async setup(page, { device, settle }) {
      if (device === 'phone') {
        await page.locator('.top-bar button[aria-label="Menu"]').tap()
        await settle(page)
      }
      await page
        .locator('.sidebar-references button', { hasText: 'Grammar Rules' })
        .click()
      await page.locator('dialog.grammar-legend-dialog[open]').waitFor()
      await settle(page)
    },
    hot: [],
  },
  {
    id: 'settings',
    section: 'Reference',
    title: 'Settings',
    note: 'The account, and the text size, furigana and highlight of this device.',
    path: '/settings',
    hot: [],
  },
]

// The app's own navigation, measured on every screen that isn't `chrome: false`.
export const CHROME = {
  phone: [
    { sel: '.top-bar button[aria-label="Menu"]', to: 'nav' },
    { sel: '.top-bar button', text: 'Dict', to: 'lookup' },
  ],
  desktop: [
    { sel: '.sidebar a', text: 'New Document', to: 'new' },
    { sel: '.sidebar a', text: 'Existing Documents', to: 'documents' },
    { sel: '.sidebar > .sidebar-scroll > a', text: 'Study', to: 'study' },
    { sel: '.sidebar-tabs a', to: 'doc' },
    {
      sel: '.sidebar-references button',
      text: 'Parts of Speech',
      to: 'pos-legend',
    },
    {
      sel: '.sidebar-references button',
      text: 'Grammar Rules',
      to: 'grammar-legend',
    },
    { sel: '.sidebar-footer a', to: 'settings' },
    { sel: '.jmdict-search-input', nth: 0, to: 'lookup' },
  ],
}
