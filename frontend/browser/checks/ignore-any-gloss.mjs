import {
  check,
  DESKTOP,
  PHONE,
  tapOrClick,
  token,
  tokenized,
} from '../harness.mjs'

await check('ignore-any-gloss', async (h) => {
  for (const device of [DESKTOP, PHONE]) {
    h.step(`${device.name}: open a glossed word's More options`)
    const page = await h.open(`/documents/${h.seed.document_id}`, device)
    await tokenized(page)
    await tapOrClick(page, await token(page, '蜘蛛'))
    const popup = page.locator('.gloss-popup')
    await popup.waitFor()
    h.expect(
      (await popup.locator('.gloss-popup-reading, .sense-list, li').count()) >
        0,
      `[${device.name}] the word has a gloss`,
    )
    await tapOrClick(page, popup.locator('.more-options > summary'))
    const button = popup.locator('.ignore-gloss button')
    await button.waitFor()
    h.expect(
      (await button.textContent()) === 'Ignore — no gloss needed',
      `[${device.name}] More options offers to ignore it`,
    )
    await h.screenshot(page, 'offered')

    h.step(`${device.name}: ignore it, then stop`)
    await tapOrClick(page, button)
    await popup.getByText('Stop ignoring').waitFor()
    h.expect(
      await popup.getByText('Ignored: no gloss expected.').isVisible(),
      `[${device.name}] it shows as ignored`,
    )
    await h.screenshot(page, 'ignored')
    await tapOrClick(page, popup.getByText('Stop ignoring'))
    await popup.getByText('Ignore — no gloss needed').waitFor()
    h.expect(true, `[${device.name}] ignoring is undone`)
  }
})
