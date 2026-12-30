import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ offline: true, viewport: { width: 540, height: 760 } })
  await p.goto(new URL('../../web/sample-run/index.html', import.meta.url).href)
  const ff = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '6',
      '-i',
      '-',
      '-an',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '33',
      new URL('pace.webm', import.meta.url).pathname,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = once(ff, 'exit')
  for (const [km, minutes] of [
    [5, 30],
    [3, 30],
    [10, 30],
    [10, 45],
    [10, 60],
    [5, 30],
  ]) {
    await p.click('[data-km="' + km + '"]')
    await p.locator('#minutes').evaluate((e, v) => {
      e.value = v
      e.dispatchEvent(new Event('input'))
    }, minutes)
    const frame = await p.screenshot()
    for (let i = 0; i < 8; i++) if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  if ((await done)[0]) throw Error('ffmpeg')
} finally {
  await browser.close()
}
