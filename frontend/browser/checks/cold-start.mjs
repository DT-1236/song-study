import { check, DESKTOP, PHONE, isShown } from '../harness.mjs'

// While the server is slow to answer (a cold start or a slow connection),
// each page says that it is waiting, and after a few seconds that it is
// still waiting, instead of showing a blank screen or an empty list.
await check('cold-start', async (h) => {
  for (const device of [PHONE, DESKTOP]) {
    const page = await h.open('/documents', device)

    // Holds the login check and the list back until each is looked at.
    let releaseUser, releaseList
    const userReleased = new Promise((resolve) => (releaseUser = resolve))
    const listReleased = new Promise((resolve) => (releaseList = resolve))
    await h.stub(page, /\/api\/auth\/me$/, () => userReleased)
    await h.stub(page, /\/api\/documents\?/, () => listReleased)

    h.step(`${device.name}: reload while the login check waits`)
    await page.goto('/documents')
    await page.waitForSelector('.login-page .loading-note')
    h.expect(
      await isShown(page, '.login-page .loading-note .spinner'),
      `[${device.name}] shows a spinner, not a blank page`,
    )
    await page.waitForSelector('.loading-note-slow', { timeout: 6000 })
    h.expect(
      (await page.locator('.loading-note-slow').innerText()).includes(
        'longer than usual',
      ),
      `[${device.name}] says the wait is longer than usual`,
    )
    await h.screenshot(page, 'login-wait')

    h.step(`${device.name}: the list waits`)
    releaseUser()
    await page.waitForSelector('.documents-list .loading-note')
    h.expect(
      (await page.locator('.empty-state').count()) === 0,
      `[${device.name}] does not say there are no documents`,
    )
    const pagination = await page.locator('.pagination span').innerText()
    h.expect(
      !pagination.includes('total'),
      `[${device.name}] does not give a total yet`,
      pagination,
    )
    await h.screenshot(page, 'list-wait')

    h.step(`${device.name}: once the list arrives`)
    releaseList()
    await page.waitForSelector('tr.clickable-row')
    h.expect(
      (await page.locator('.loading-note').count()) === 0,
      `[${device.name}] removes the loading note`,
    )
    h.expect(
      (await page.locator('.pagination span').innerText()).includes('total'),
      `[${device.name}] gives the total`,
    )
  }
})
