import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const url = new URL('../../dist/DeployPop-Design-System-v0.3.html', import.meta.url).href
try {
  const p = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
  const issues = []
  p.on('pageerror', (e) => {
    if (issues.length < 10) console.log(e.stack)
    issues.push(e.message)
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) issues.push(r.url())
  })
  p.setDefaultTimeout(3000)
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForSelector('#host .dx')
  const snap = async (name) =>
    p.screenshot({ path: new URL('../../dist/' + name + '.jpg', import.meta.url).pathname, quality: 91 })
  const keys = await p.evaluate(() => DeployPopUI.catalog.map((i) => i.key))
  assert.equal(keys.length, 79)
  const go = async (k) => {
    await p.evaluate((k) => (location.hash = k), k)
    await p.waitForSelector('[data-component="' + k + '"]')
  }
  for (const [w, h] of [
    [1280, 820],
    [390, 844],
    [320, 740],
    [860, 810],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    if (w === 860) await p.click('#theme')
    await go('button')
    await p.click('#reset')
    if ([390, 1280].includes(w)) await snap('library-' + w)
    const stats = await p.evaluate(async (keys) => {
      const overflow = [],
        bad = []
      let total = 0
      for (const k of keys) {
        history.replaceState({}, '', '#' + k)
        try {
          route()
          const host = document.querySelector('#host'),
            main = document.querySelector('#component')
          const opts = document.querySelectorAll('#options button')
          for (const [idx, b] of [...opts].entries()) {
            if (idx) b.click()
            const root = host.querySelector('.dx')
            if (
              root.dataset.component !== k ||
              (!root.innerText.trim() && !root.querySelector('video,input,.dx-meter,.dp-skeleton'))
            )
              bad.push([k, idx])
            if (
              document.documentElement.scrollWidth > innerWidth ||
              main.scrollWidth > main.offsetWidth ||
              host.scrollWidth > host.offsetWidth + 2
            ) {
              overflow.push([k, idx, host.scrollWidth - host.offsetWidth, main.scrollWidth - main.offsetWidth])
            }
            total++
          }
        } catch (e) {
          bad.push([k, e.message])
        }
      }
      return { total, overflow, bad }
    }, keys)
    console.log(w, JSON.stringify(stats).slice(0, 1350))
    if (stats.bad.length || stats.overflow.length || stats.total !== 356) issues.push(w)
  }
  console.log(issues.slice(0, 15))
  assert.equal(issues.length, 0)
} finally {
  await browser.close()
}
