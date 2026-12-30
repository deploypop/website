// Components are mounted in a dedicated container. Only library templates use HTML.
const registry = new Map(),
  instances = new WeakMap()
let serial = 0
const define = (key, name, states, hint, render) =>
  registry.set(key, { key, name, states: states.split(' '), hint, render })
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const btn = (label, attr = '', kind = '') =>
  `<button class="dp-button" type="button" data-variant="${kind}" ${attr}>${label}</button>`
const primary = (label, attr = '') => btn(label, attr, 'primary')
const row = (s) => '<div class="dx-row">' + s + '</div>'
const stack = (s) => '<div class="dx-stack">' + s + '</div>'
const note = (s) => '<small>' + s + '</small>'
const input = (attr = '') => '<input class="dp-input" ' + attr + '>'
const field = (label, attr = '') => '<label class="dx-stack">' + label + input(attr) + '</label>'
const disabled = (flag) => (flag ? 'disabled' : '')
const names = ['日落跑道', '海岛周末', '城市色卡', '晨间咖啡']
const address = 'sunset-run.apps.deploypop.example'
const status = (s, t = '') => `<span class="dp-status" data-tone="${t}">${s}</span>`
const config = (items) => items.map((t, i) => btn(esc(t), 'data-i="' + i + '"')).join('')
function mount(host, key, opts = {}) {
  const def = registry.get(key)
  if (!host.closest('.dp-ui')) host.classList.add('dp-ui')
  if (!def) throw Error('Unknown component ' + key)
  instances.get(host)?.destroy()
  const id = 'dp' + ++serial,
    controller = new AbortController(),
    { signal } = controller
  const el = document.createElement('div')
  el.className = 'dx'
  el.dataset.component = key
  const live = document.createElement('div')
  live.className = 'dp-status dx-live'
  live.setAttribute('role', 'status')
  host.replaceChildren(el, live)
  const q = (s) => el.querySelector(s),
    all = (s) => [...el.querySelectorAll(s)]
  const listen = (target, type, fn, options = {}) => target.addEventListener(type, fn, { ...options, signal })
  const on = (s, type, fn) => all(s).forEach((node, i) => listen(node, type, (e) => fn(node, i, e)))
  const click = (s, fn) => on(s, 'click', fn)
  const emit = (action, value) => {
    if (!signal.aborted) opts.onAction?.(action, value)
  }
  const say = (msg = '', tone = '') => {
    if (!signal.aborted) {
      live.textContent = msg
      live.dataset.tone = tone
      emit('status', msg)
    }
  }
  const html = (s) => {
    el.innerHTML = s
  }
  const timers = new Set()
  const after = (fn, ms = 850) => {
    const t = setTimeout(() => {
      timers.delete(t)
      if (!signal.aborted) fn()
    }, ms)
    timers.add(t)
    return t
  }
  const api = {
    destroy() {
      if (signal.aborted) return
      controller.abort()
      timers.forEach(clearTimeout)
      all('dialog[open]').forEach((d) => d.close())
      all('video').forEach((v) => v.pause())
      host.replaceChildren()
      instances.delete(host)
    },
  }
  instances.set(host, api)
  const index = typeof opts.state === 'string' ? def.states.indexOf(opts.state) : (opts.state ?? 0)
  if (!def.states[index]) throw Error('Invalid preset ' + opts.state)
  const is = (s) => def.states[index] === s
  const items = Array.isArray(opts.items) ? opts.items.map(String) : names
  def.render({ el, q, all, listen, on, click, emit, say, html, after, signal, id, is, index, key, opts, items })
  return api
}
function arrowList(e, list, idx, select, loop = true) {
  if (!list.length || e.isComposing) return
  let n
  if (e.key === 'Home') n = 0
  else if (e.key === 'End') n = list.length - 1
  else if (['ArrowDown', 'ArrowRight'].includes(e.key)) n = idx + 1
  else if (['ArrowUp', 'ArrowLeft'].includes(e.key)) n = idx - 1
  else return
  e.preventDefault()
  select(loop ? (n + list.length) % list.length : Math.max(0, Math.min(n, list.length - 1)))
}
function spin(b, yes) {
  b.disabled = yes
  b.setAttribute('aria-busy', String(yes))
}
async function copyText(text, b, c) {
  if (b.disabled) return
  b.disabled = true
  const orig = b.innerHTML
  try {
    if (c.is('复制失败')) throw Error()
    await navigator.clipboard.writeText(text)
    b.textContent = '已复制'
    c.say('已复制到剪贴板', 'success')
  } catch {
    b.textContent = '手动复制'
    c.say('浏览器没有允许复制，请选中下方内容手动复制。', 'warning')
    let t = c.q('.manual')
    if (!t) {
      t = document.createElement('textarea')
      t.className = 'dp-input manual'
      t.setAttribute('aria-label', '手动复制')
      t.readOnly = true
      c.el.append(t)
    }
    t.value = text
    t.select()
  } finally {
    c.after(() => {
      b.innerHTML = orig
      b.disabled = false
    }, 1300)
  }
}
function matchList(c, fieldNode, box, values, choose, multi = false) {
  const { id, listen } = c
  let active = -1
  const choices = () => [...box.querySelectorAll('[role=option]:not([disabled])')]
  function mark(i) {
    active = i
    choices().forEach((b, j) => {
      b.classList.toggle('current', i === j)
    })
    const node = choices()[i]
    if (node) {
      fieldNode.setAttribute('aria-activedescendant', node.id)
      node.scrollIntoView({ block: 'nearest' })
    } else fieldNode.removeAttribute('aria-activedescendant')
  }
  function close() {
    box.hidden = true
    fieldNode.setAttribute('aria-expanded', 'false')
    mark(-1)
  }
  function draw() {
    const s = fieldNode.value.trim().toLowerCase()
    box.hidden = false
    fieldNode.setAttribute('aria-expanded', 'true')
    const result = values.filter((v) => v.toLowerCase().includes(s))
    box.innerHTML =
      result
        .map(
          (t, i) =>
            `<button type="button" role="option" id="${id}-opt-${i}" tabindex="-1" aria-selected="${multi && multi.has(t)}">${esc(t)}</button>`,
        )
        .join('') || note('没有匹配「' + esc(s) + '」的结果')
    choices().forEach((b, i) => {
      b.onmousedown = (e) => e.preventDefault()
      b.onmousemove = () => {
        if (active !== i) mark(i)
      }
      b.onclick = () => {
        choose(result[i])
        if (multi) {
          fieldNode.value = ''
          draw()
          mark(i)
        } else close()
      }
    })
    mark(-1)
  }
  fieldNode.setAttribute('role', 'combobox')
  fieldNode.setAttribute('aria-controls', id + '-list')
  fieldNode.setAttribute('aria-autocomplete', 'list')
  box.id = id + '-list'
  box.role = 'listbox'
  box.classList.add('dx-list')
  if (multi) box.setAttribute('aria-multiselectable', 'true')
  listen(fieldNode, 'input', draw)
  listen(fieldNode, 'focus', draw)
  listen(fieldNode, 'click', draw)
  listen(fieldNode, 'keydown', (e) => {
    if (e.isComposing) return
    if (e.key === 'Escape' && !box.hidden) {
      e.preventDefault()
      close()
      return
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      if (box.hidden) draw()
      arrowList(e, choices(), active === -1 && e.key === 'ArrowUp' ? 0 : active, mark)
    }
    if (e.key === 'Enter' && !box.hidden) {
      e.preventDefault()
      choices()[Math.max(0, active)]?.click()
    }
  })
  listen(fieldNode, 'blur', close)
  close()
  return { draw, close }
}
