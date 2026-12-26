// Run against the Pages build with Playwright available locally. No form submissions.
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const url = process.argv[2] || 'http://127.0.0.1:4183/doronin-store/'

async function verify(browser, width, height, size = 100) {
  const page = await browser.newPage({ viewport: { width, height } })
  try {
    page.setDefaultTimeout(7500)
    await page.goto(url)
    await page.locator('.both.all .entry').first().waitFor()
    await page.evaluate(async scale => {
      document.documentElement.style.fontSize = scale + '%'
      await document.fonts.ready
    }, size)
    const read = () => page.evaluate(() => {
      const tiles = Array.from(document.querySelectorAll('.rack .item'), tile => tile.dataset.id)
      const rows = Array.from(document.querySelectorAll('.lines .entry'), row => {
        const name = row.querySelector('.ident')
        const {x, y} = name.getBoundingClientRect()
        const price = name.querySelector('.price').getBoundingClientRect()
        return {id: row.dataset.id, metrics: [x, y, price.right, price.top, parseFloat(getComputedStyle(name).fontSize)]}
      })
      return {tiles, rows}
    })
    const {rows: base} = await read()
    const step = base[1].metrics[1] - base[0].metrics[1]
    for (const action of ['men','women','men','all','zoom','women','men','all','men','zoom','women','all']) {
      await page.locator(action === 'zoom' ? '.density' : '[data-filter="' + action + '"]').click()
      const {tiles, rows} = await read()
      assert.deepEqual(rows.map(row => row.id), tiles)
      for (const [i, row] of rows.entries()) {
        // Compare occupied lines, not the original position of each SKU.
        const delta = row.metrics.map((n,k) => Math.abs(n - base[i].metrics[k]))
        assert.ok(Math.max(...delta) < 0.5, action + ' ' + row.id + ' ' + delta.join(' '))
        if (i) assert.ok(Math.abs(row.metrics[1] - rows[i-1].metrics[1] - step) < 0.5, action + ' ' + row.id)
      }
    }
    console.log(browser.browserType().name(), width, height, size + '%', 'OK')
  } finally { await page.close() }
}

;(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      await Promise.all([verify(browser,1512,862), verify(browser,1024,768), verify(browser,1440,900,200)])
    } finally { await browser.close() }
  }
})()
