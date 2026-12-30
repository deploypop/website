import {mkdirSync} from 'node:fs'
mkdirSync(new URL('../../dist/',import.meta.url),{recursive:true})
import { readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const path = (f) => new URL(f, import.meta.url),
  read = (f) => readFileSync(path(f), 'utf8')
const data = (f, t) => 'data:' + t + ';base64,' + readFileSync(path(f)).toString('base64')
const save = (f, s) => writeFileSync(path(f), s)
const src = '../../web/',
  run = src + 'sample-run/'
const css = ['../spec/tokens.css', '../spec/components.css', 'library.css'].map(read).join('\n')
const fonts = ['geist', 'jetbrains-mono']
const font = fonts
  .map(
    (f) =>
      '@font-face{font-family:' +
      f +
      ';font-weight:100 ' +
      (f === 'geist' ? 900 : 800) +
      ';src:url(' +
      data(src + 'fonts/' + f + '.woff2', 'font/woff2') +
      ')}',
  )
  .join('\n')
const preview = read(run + 'index.html')
  .replace(
    '<link rel="stylesheet" href="pace.css"><script src="pace.js" defer></script>',
    '<style>' + read(run + 'pace.css') + '</style>',
  )
  .replace('track.svg', data(run + 'track.svg', 'image/svg+xml'))
  .replace('</body>', () => '<script>' + read(run + 'pace.js') + '</script></body>')
const refs = JSON.parse(read('geist.json'))
const source = ['core', 'forms', 'overlays', 'data', 'display', 'tools'].map((n) => read(n + '.js')).join('\n')
const js = `globalThis.DeployPopUI=(()=>{'use strict'
const preview=${JSON.stringify(preview).replaceAll('<', '\\u003c')},clip='${data('pace.webm', 'video/webm')}'
${source}
return {mount,catalog:[...registry.values()].map(({key,name,states,hint})=>({key,name,states,hint}))}
})()`
const { catalog } = runInNewContext(js)
if (Object.keys(refs).length !== 76 || Object.keys(refs).some((k) => !catalog.find((i) => i.key === k)))
  throw Error('Missing Geist entry')
const groups = JSON.parse(read('groups.json'))
const keys = Object.values(groups).join(' ').split(' ')
if (
  new Set(keys).size !== keys.length ||
  keys.length !== catalog.length ||
  catalog.some((i) => !keys.includes(i.key))
)
  throw Error('Check groups ' + catalog.filter((i) => !keys.includes(i.key)).map((i) => i.key))
const names = { ...refs, chart: 'Traffic Chart', otp: 'Verification Code', 'file-drop': 'File Drop' }
const meta = { groups, names, refs }
const count = catalog.reduce((n, i) => n + i.states.length, 0)
let legacy = read('../spec/guide.html')
  .replace('@@logo@@', data('../../web/art/logo.png', 'image/png'))
  .replace(
    '@@css@@',
    () =>
      font +
      css +
      read('../spec/guide.css') +
      'header,nav,footer{display:none!important}.layout{display:block;width:100%}main{margin:auto;padding:32px 5%}html{scroll-padding-top:15px}',
  )
  .replace(
    '@@js@@',
    () =>
      read('../../bridge/health/labels.mjs').replace(/^export /gm, '') +
      read('../spec/guide.js') +
      ';window.addEventListener("message",e=>{if(e.source===parent&&["dark","light"].includes(e.data)){root.dataset.theme=e.data;paint()}})',
  )
  .replace('@@notices@@', '')
const parts = {
  css: font + css + read('shell.css'),
  js:
    js +
    '\nconst meta=' +
    JSON.stringify(meta) +
    ',manual=' +
    JSON.stringify(legacy).replaceAll('<', '\\u003c') +
    ';\n' +
    read('shell.js'),
  logo: data('../../web/art/logo.png', 'image/png'),
  notices: fonts
    .map((f) => read(src + 'fonts/' + f + '.txt'))
    .join('\n')
    .replaceAll('--', '–'),
}
save(
  '../../dist/DeployPop-Design-System-v0.3.html',
  read('shell.html').replace(/@@(\w+)@@/g, (_, k) => {
    if (!parts[k]) throw Error(k)
    return parts[k]
  }),
)
save('deploypop-ui.js', js)
save('deploypop-ui.css', css)
save(
  'inventory.md',
  '# 组件与状态索引\n\n[打开交互手册](../../dist/DeployPop-Design-System-v0.3.html) · [Geist 目录](https://vercel.com/geist/introduction) · ' +
    catalog.length +
    ' 项，' +
    count +
    ' 个可切换预设。预设是 DeployPop 的实现范围。\n\n' +
    Object.entries(groups)
      .map(
        ([g, keys]) =>
          '## ' +
          g +
          '\n\n| 组件 | 参考或扩展 | 本地预设 |\n| --- | --- | --- |\n' +
          keys
            .split(' ')
            .map((k) => {
              const d = catalog.find((i) => i.key === k)
              return (
                '| ' +
                d.name +
                ' `' +
                k +
                '` | ' +
                (refs[k]
                  ? '[' + refs[k] + '](https://vercel.com/geist/' + (k === 'pill' ? 'badge' : k) + ')'
                  : 'DeployPop') +
                ' | ' +
                d.states.join('、') +
                ' |'
              )
            })
            .join('\n'),
      )
      .join('\n\n') +
    '\n',
)
console.log('Built', keys.length, 'components,', count, 'presets')
