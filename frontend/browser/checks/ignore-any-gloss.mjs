import {
  check,
  DESKTOP,
  openMoreOptions,
  PHONE,
  tapOrClick,
  token,
  tokenized,
} from '../harness.mjs'

await check('ignore-any-gloss', async (h) => {
  const documentId = h.seed.document_id
  try {
    for (const device of [DESKTOP, PHONE]) {
      h.step(`${device.name}: open a glossed word's More options`)
      const page = await h.open(`/documents/${documentId}`, device)
      await tokenized(page)
      await tapOrClick(page, await token(page, '蜘蛛'))
      const popup = page.locator('.gloss-popup')
      await popup.waitFor()
      h.expect(
        (await popup.locator('.gloss-senses li').count()) > 0,
        `[${device.name}] the word has a gloss`,
      )
      await openMoreOptions(page, popup)
      const button = popup.locator('.ignore-gloss button')
      await button.waitFor()
      h.expect(
        (await button.textContent()) === 'Ignore — no gloss needed',
        `[${device.name}] More options offers to ignore it`,
      )
      await h.screenshot(page, 'offered')

      h.step(`${device.name}: ignore it, then stop`)
      await tapOrClick(page, button)
      const note = popup.getByText('Ignored: no gloss expected.')
      await note.waitFor()
      h.expect(
        (await popup.locator('.gloss-senses li').count()) === 0,
        `[${device.name}] an ignored word's gloss is hidden`,
      )
      await h.screenshot(page, 'ignored')
      await tapOrClick(page, popup.getByText('Stop ignoring'))
      await popup.getByText('Ignore — no gloss needed').waitFor()
      h.expect(
        (await popup.locator('.gloss-senses li').count()) > 0,
        `[${device.name}] the gloss comes back on Stop ignoring`,
      )
      h.expect(!(await note.isVisible()), `[${device.name}] ignoring is undone`)
    }
  } finally {
    // So a failure part way through doesn't leave the seed's 蜘蛛 ignored for
    // the checks after it.
    const { tokens } = await h.api('GET', `/documents/${documentId}/tokens`)
    const ignored = tokens.filter(
      (t) => t.surface === '蜘蛛' && t.gloss_ignored,
    )
    if (ignored.length > 0) {
      await h.api('POST', `/documents/${documentId}/tokens/ignored`, {
        token_ids: ignored.map((t) => t.id),
        ignored: false,
      })
    }
  }
})
