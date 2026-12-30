const $ = (s) => document.getElementById(s)
const { catalog, mount } = DeployPopUI
const info = (k) => catalog.find((d) => d.key === k)
const ids = Object.values(meta.groups).join(' ').split(' ')
const groupFor = (k) => Object.keys(meta.groups).find((g) => meta.groups[g].split(' ').includes(k))
let active, instance
const mobile = matchMedia('(max-width:840px)')
function theme() {
  const dark = document.documentElement.dataset.theme === 'dark'
  $('theme').innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round">' +
    (dark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>'
      : '<path d="M20.8 14.5A9 9 0 0 1 9.5 3.2a8.7 8.7 0 1 0 11.3 11.3Z"/>') +
    '</svg>'
  $('theme').ariaLabel = dark ? '切换浅色' : '切换深色'
  if (!$('manual').hidden) $('manual').contentWindow.postMessage(dark ? 'dark' : 'light', '*')
}
$('theme').onclick = () => {
  const r = document.documentElement
  r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'
  theme()
}
$('manual').onload = theme
function nav(open) {
  document.body.classList.toggle('open', open && mobile.matches)
  $('menu').ariaExpanded = String(open && mobile.matches)
  $('veil').hidden = !open || !mobile.matches
  $('rail').inert = mobile.matches && !open
  $('main').inert = mobile.matches && open
  if (open) $('find').focus()
}
mobile.onchange = () => nav(false)
$('menu').onclick = () => nav($('veil').hidden)
$('veil').onclick = () => nav(false)
function directory() {
  const s = $('find').value.trim().toLowerCase().replace(/[ -]/g, '')
  $('directory').replaceChildren()
  for (const [group, keys] of Object.entries(meta.groups)) {
    const matches = keys
      .split(' ')
      .filter((k) => (group + info(k).name + k + meta.names[k]).toLowerCase().replace(/[ -]/g, '').includes(s))
    if (!matches.length) continue
    const h = document.createElement('h2')
    h.textContent = group
    $('directory').append(h)
    for (const k of matches) {
      const a = document.createElement('a')
      a.href = '#' + k
      a.innerHTML = '<span>' + info(k).name + '</span><small>' + meta.names[k] + '</small>'
      if (k === active) a.setAttribute('aria-current', 'page')
      a.onclick = () => {
        nav(false)
        if (mobile.matches) $('menu').focus()
      }
      $('directory').append(a)
    }
  }
  if (!$('directory').children.length) $('directory').textContent = '没有匹配组件，请换一个关键词。'
  if (!s) {
    const match = $('directory').querySelector('[aria-current]')
    if (
      match &&
      (match.offsetTop < $('directory').scrollTop ||
        match.offsetTop + match.offsetHeight > $('directory').scrollTop + $('directory').clientHeight)
    )
      match.scrollIntoView({ block: 'nearest' })
  }
}
$('find').oninput = directory
$('find').onkeydown = (e) => {
  if (e.isComposing) return
  if (e.key === 'Enter') $('directory').querySelector('a')?.click()
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    $('directory').querySelector('a')?.focus()
  }
}
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.isComposing) return
  if (e.key === 'Escape' && (!$('veil').hidden || e.target === $('find'))) {
    if ($('find').value) {
      e.preventDefault()
      $('find').value = ''
      directory()
    } else {
      nav(false)
      $('menu').focus()
    }
  }
  if (
    !e.defaultPrevented &&
    ((e.key === '/' && !e.target.matches('input,textarea,select,[contenteditable]')) ||
      (e.key.toLowerCase() === 'k' &&
        (e.metaKey || e.ctrlKey) &&
        active !== 'command-menu' &&
        active !== 'keyboard-input')) &&
    !$('component').hidden
  ) {
    e.preventDefault()
    nav(true)
    $('find').select()
  }
})
function codeView(yes) {
  $('play').ariaPressed = String(!yes)
  $('source').ariaPressed = String(yes)
  $('code').hidden = !yes
  $('canvas').hidden = yes
  $('narrow').disabled = yes
}
$('play').onclick = () => codeView(false)
$('source').onclick = () => codeView(true)
$('narrow').onclick = () => {
  $('narrow').ariaPressed = String($('canvas').classList.toggle('narrow'))
}
$('copy').onclick = async () => {
  const pre = $('code').querySelector('pre')
  try {
    await navigator.clipboard.writeText(pre.textContent)
    $('event').textContent = '已复制用法'
  } catch {
    const r = document.createRange()
    r.selectNodeContents(pre)
    const s = getSelection()
    s.removeAllRanges()
    s.addRange(r)
    $('event').textContent = '已选中，请手动复制'
  }
}
function demo(i) {
  $('inspect').textContent = '移动到控件上或用 Tab 查看交互状态'
  const h = '#' + active + (i ? '/' + i : '')
  if (location.hash !== h) history.replaceState(null, '', h)
  const preset = info(active).states[i]
  $('options')
    .querySelectorAll('button')
    .forEach((b, j) => (b.ariaPressed = String(j === i)))
  $('event').textContent = '当前 · ' + preset
  instance = mount($('host'), active, {
    state: i,
    compare: active === 'button',
    onAction: (action, v) => {
      if (action !== 'status' && action !== 'change')
        $('event').textContent =
          '最近操作 · ' +
          ({
            command: '执行命令',
            confirm: '确认',
            select: '选择',
            submit: '提交',
            activate: '触发按钮',
            save: '保存',
            create: '新建',
            selection: '更新选择',
            filter: '筛选',
            navigate: '导航',
            page: '翻页',
            expand: '展开或收起',
            undo: '撤销',
            dismiss: '关闭',
            more: '加载更多',
            retry: '重试',
            verified: '验证通过',
          }[action] || action)
    },
  })
  const sample = active === 'button' ? ', label: "保存更改", run: async () => console.log("save")' : ''
  $('code').querySelector('pre').textContent =
    '<link rel="stylesheet" href="deploypop-ui.css">\n<div class="dp-ui" data-theme="dark">\n  <div id="example"></div>\n</div>\n<script src="deploypop-ui.js"><' +
    '/script>\n<script>\nconst view = DeployPopUI.mount(\n  document.querySelector("#example"),\n  "' +
    active +
    '",\n  { state: "' +
    preset +
    '"' +
    sample +
    ',\n    onAction: (action, value) => console.log(action, value) }\n)\n// 离开页面时调用 view.destroy()\n<' +
    '/script>'
}
$('reset').onclick = () => {
  codeView(false)
  demo(0)
}
// 只观察当前预览内的实际控件，不记录用户填写的内容。
let over, down
function inspect() {
  const a = document.activeElement
  const node = [down, over, a].find(
    (n) => n && $('host').contains(n) && n.matches('input,button,textarea,summary,select,[tabindex]'),
  )
  if (!node) {
    $('inspect').textContent = '移动到控件上或用 Tab 查看交互状态'
    return
  }
  const mode =
    node.ariaBusy === 'true'
      ? '加载中'
      : node.matches(':disabled')
        ? '禁用'
        : node === down
          ? '按下'
          : node.matches(':focus-visible')
            ? '键盘聚焦'
            : node === over
              ? '悬停'
              : '聚焦'
  const flags = ['aria-expanded', 'aria-selected', 'aria-pressed', 'aria-invalid']
    .map((s, i) => (node.getAttribute(s) === 'true' ? ['展开', '选中', '选中', '校验错误'][i] : ''))
    .filter(Boolean)
  if (node.matches(':checked')) flags.push('已选')
  $('inspect').textContent = [mode, ...flags, node.offsetWidth + ' × ' + node.offsetHeight + ' px'].join('  ·  ')
}
for (const type of ['pointerover', 'pointerdown', 'focusin', 'input', 'keydown', 'keyup', 'click']) {
  $('host').addEventListener(type, (e) => {
    const node = e.target.closest('button,input,textarea,select,summary,[tabindex]')
    if (type === 'pointerdown' || (type === 'keydown' && e.key === ' ')) down = node
    if (type === 'pointerover') over = node
    if (type === 'focusin' || type === 'keydown') over = null
    if (type === 'keyup') down = null
    inspect()
    requestAnimationFrame(inspect)
  })
}
$('host').addEventListener('pointerout', () => {
  over = null
  inspect()
})
for (const type of ['pointerup', 'pointercancel'])
  document.addEventListener(type, () => {
    down = null
    inspect()
  })
new MutationObserver(inspect).observe($('host'), {
  subtree: true,
  attributes: true,
  attributeFilter: ['aria-busy', 'aria-pressed', 'disabled', 'aria-checked', 'aria-invalid'],
})

function route() {
  const [raw, preset] = location.hash.slice(1).split('/')
  const key = raw || 'button'
  const guide = ['foundation', 'workflow'].includes(key)
  instance?.destroy()
  $('component').hidden = guide
  $('rail').hidden = guide
  $('menu').hidden = guide
  $('manual').hidden = !guide
  document.body.classList.toggle('reading', guide)
  nav(false)
  if (!guide) active = info(key) ? key : 'button'
  $('catalogLink').href = '#' + (active ?? 'button')
  document.querySelectorAll('.top nav a').forEach((a) => {
    if (a.hash === '#' + (guide ? key : active)) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  if (guide) {
    $('manual').srcdoc = manual.replace(
      '<body>',
      '<body class="' +
        key +
        '"><style>.workflow #colors,.workflow #type,.workflow #actions,.workflow #loading,.foundation #start,.foundation #journey,.foundation #review{display:none}</style>',
    )
    document.title = 'DeployPop · ' + (key === 'foundation' ? '设计基础' : '发布确认')
    return
  }
  const d = info(active),
    n = ids.indexOf(active)
  $('manual').removeAttribute('srcdoc')
  $('canvas').classList.remove('narrow')
  $('narrow').ariaPressed = 'false'
  document.title = d.name + ' · DeployPop UI'
  $('group').textContent = groupFor(active)
  $('index').textContent = n + 1 + ' / ' + ids.length
  $('ref').hidden = !meta.refs[active]
  $('ref').href = 'https://vercel.com/geist/' + (active === 'pill' ? 'badge' : active)
  $('title').textContent = d.name
  $('english').textContent = meta.names[active]
  $('hint').textContent = d.hint
  $('count').textContent = d.states.length + ' 项'
  $('options').replaceChildren()
  d.states.forEach((s, i) => {
    const b = document.createElement('button')
    b.textContent = s
    b.onclick = () => demo(i)
    $('options').append(b)
  })
  for (const [id, k] of [
    ['prev', ids.at(n - 1)],
    ['next', ids[(n + 1) % ids.length]],
  ]) {
    $(id).href = '#' + k
    $(id).textContent = id === 'prev' ? '←　' + info(k).name : info(k).name + '　→'
  }
  $('find').value = ''
  directory()
  codeView(false)
  demo(Number.isInteger(+preset) && d.states[+preset] ? +preset : 0)
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', route)
route()
theme()
