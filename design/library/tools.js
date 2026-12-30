for (const [key, title] of [
  ['copy-button', '复制按钮'],
  ['text-with-copy-button', '带复制的文本'],
  ['snippet', '命令片段'],
  ['code', '行内代码'],
  ['code-block', '代码块'],
]) {
  const states =
    key === 'code-block'
      ? '默认 切换语言 高亮行 增删行 隐藏行号 无文件名 复制失败'
      : key === 'snippet'
        ? '默认 多行 隐藏内容 无提示符 反色 复制失败'
        : key === 'code'
          ? '默认 长命令'
          : '默认 小号 禁用 复制失败'
  define(key, title, states, '选择文字或点击复制。浏览器拒绝剪贴板访问时，保留手动复制入口。', (c) => {
    const { html, q, click, is, opts } = c
    const block = key === 'code-block',
      snip = key === 'snippet'
    let value = String(
      opts.value ??
        (block
          ? 'const app = "sunset-run"\nconst state = "ready"\nconsole.log(app, state)'
          : snip
            ? is('多行')
              ? 'cd sunset-run\nnpm run build'
              : is('隐藏内容')
                ? 'EXAMPLE_ONLY_VALUE'
                : 'npm run build'
            : key === 'code'
              ? is('长命令')
                ? 'npm run build -- --outDir static-preview'
                : 'npm run build'
              : address),
    )
    const copy = btn('复制', 'data-copy ' + disabled(is('禁用')) + (is('小号') ? ' data-size="small"' : ''))
    if (block) {
      html(
        '<div class="dp-panel dx-stack">' +
          row(
            (is('切换语言')
              ? '<select aria-label="语言" class="dp-input"><option>JavaScript</option><option>Python</option></select>'
              : is('无文件名')
                ? ''
                : note('index.js')) + copy,
          ) +
          '<pre></pre></div>',
      )
      function draw() {
        q('pre').innerHTML = value
          .split('\n')
          .map(
            (l, i) =>
              '<span class="' +
              (is('高亮行') && i === 1
                ? 'highlight'
                : is('增删行')
                  ? i === 1
                    ? 'added'
                    : i === 0
                      ? 'removed'
                      : ''
                  : '') +
              '">' +
              (is('隐藏行号') ? '' : i + 1 + '　') +
              (is('增删行') ? (['- ', '+ ', '  '][i] ?? '') : '') +
              esc(l) +
              '</span>',
          )
          .join('\n')
      }
      draw()
      if (q('select'))
        q('select').onchange = (e) => {
          value = e.target.selectedIndex
            ? 'app = "sunset-run"\nprint(app)'
            : 'const app = "sunset-run"\nconsole.log(app)'
          draw()
        }
    } else {
      html(
        row(
          (snip && !is('无提示符') ? note('$') : '') +
            '<code>' +
            esc(is('隐藏内容') ? '••••••••' : value) +
            '</code>' +
            (is('隐藏内容') ? btn('显示', 'data-view') : '') +
            copy,
        ),
      )
      if (is('反色')) q('.dx-row').classList.add('invert')
      click('[data-view]', (b) => {
        const show = b.textContent === '显示'
        q('code').textContent = show ? value : '••••••••'
        b.textContent = show ? '隐藏' : '显示'
      })
    }
    click('[data-copy]', (b) => copyText(value, b, c))
  })
}
define('json-view', 'JSON 查看器', '默认 单行 自动换行 折叠 高亮', '折叠嵌套字段，或复制完整 JSON。', (c) => {
  const data = c.opts.value ?? { name: '日落跑道', version: 2, release: { url: address, status: 'ready' } }
  const encode = (v) => esc(JSON.stringify(v, null, c.is('单行') ? 0 : 2))
  c.html(
    stack(
      '<div class="dp-panel">' +
        (c.is('单行')
          ? '<code>' + encode(data) + '</code>'
          : Object.entries(data)
              .map(([k, v], i) =>
                typeof v === 'object'
                  ? '<details ' +
                    (c.is('折叠') ? '' : 'open') +
                    '><summary>' +
                    esc(k) +
                    '</summary><pre>' +
                    encode(v) +
                    '</pre></details>'
                  : '<div class="' +
                    (i === 1 && c.is('高亮') ? 'highlight' : '') +
                    '"><code>' +
                    esc(k) +
                    ': ' +
                    encode(v) +
                    '</code></div>',
              )
              .join('')) +
        '</div>' +
        btn('复制 JSON'),
    ),
  )
  if (c.is('自动换行')) c.all('pre').forEach((p) => (p.style.whiteSpace = 'pre-wrap'))
  c.click('button', (b) => copyText(JSON.stringify(data, null, 2), b, c))
})
define(
  'file-tree',
  '文件树',
  '展开 折叠 选中文件',
  '展开目录，选择文件查看内容。聚焦目录后用左右方向键展开和收起。',
  (c) => {
    const files = {
      'index.html': '<title>日落跑道</title>',
      'style.css': 'body { margin: 0; }',
      'app.js': 'console.log("ready")',
    }
    c.html(
      stack(
        '<details class="dp-panel" ' +
          (c.is('折叠') ? '' : 'open') +
          '><summary>sunset-run</summary>' +
          btn('index.html') +
          '<details open><summary>assets</summary>' +
          row(btn('style.css') + btn('app.js')) +
          '</details></details><pre hidden></pre>',
      ),
    )
    c.on('summary', 'keydown', (s, i, e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) s.parentNode.open = e.key === 'ArrowRight'
    })
    c.click('button', (b) => {
      c.all('button').forEach((n) => (n.ariaPressed = String(n === b)))
      const pre = c.q('pre')
      pre.hidden = false
      pre.textContent = files[b.textContent]
      c.emit('select', b.textContent)
    })
    if (c.is('选中文件')) c.q('button').click()
  },
)
define(
  'keyboard-input',
  '快捷键',
  '组合键 修饰键 小号',
  '聚焦按键区域后按下组合键。Tab 与 Esc 保持原有行为。',
  (c) => {
    c.html(
      btn('<kbd>' + (c.is('修饰键') ? 'Shift' : '⌘ + K') + '</kbd>', c.is('小号') ? 'data-size="small"' : '') +
        note('　点此试按快捷键'),
    )
    c.q('button').onkeydown = (e) => {
      if (['Tab', 'Escape'].includes(e.key) || e.isComposing) return
      e.preventDefault()
      c.q('kbd').textContent = [
        e.metaKey ? '⌘' : '',
        e.ctrlKey ? 'Ctrl' : '',
        e.altKey ? 'Alt' : '',
        e.shiftKey ? 'Shift' : '',
        ['Control', 'Meta', 'Alt', 'Shift'].includes(e.key) ? '' : e.key === ' ' ? 'Space' : e.key.toUpperCase(),
      ]
        .filter(Boolean)
        .join(' + ')
    }
  },
)
define(
  'book',
  '书籍封面',
  '默认 纹理 自定义颜色 小号',
  '悬停或聚焦查看书脊。点击翻开封面，再次点击合上。',
  (c) => {
    c.html(
      '<button class="dx-book" aria-expanded="false" style="--cover:' +
        (c.is('自定义颜色') ? '#214e46' : '#bd380f') +
        ';--book:' +
        (c.is('小号') ? 125 : 165) +
        'px"><span>DEPLOYPOP<br><br><b>' +
        esc(c.opts.title ?? '第一次发布') +
        '</b></span></button>',
    )
    const b = c.q('button'),
      orig = b.innerHTML
    if (c.is('纹理')) b.classList.add('texture')
    b.onclick = () => {
      b.ariaExpanded = String(b.ariaExpanded !== 'true')
      b.innerHTML = b.ariaExpanded === 'true' ? '<span>01　选择文件<br>02　本机预览<br>03　确认公开</span>' : orig
    }
  },
)
for (const [key, title] of [
  ['browser', '浏览器外框'],
  ['phone', '手机外框'],
]) {
  define(
    key,
    title,
    '默认 交互 加载中 错误',
    '预览内置配速计算器，切换距离并观察配速。点击重新加载恢复初始值。',
    (c) => {
      c.html(
        stack(
          '<div class="dx-frame ' +
            key +
            '">' +
            row(note(key === 'phone' ? '09:41　●' : address) + btn('↻', 'aria-label="重新加载"')) +
            '<div class="screen"></div></div>',
        ),
      )
      const host = c.q('.screen')
      function load() {
        const f = document.createElement('iframe')
        f.title = '配速计算器'
        f.setAttribute('sandbox', 'allow-scripts')
        f.inert = true
        f.style.visibility = 'hidden'
        host.setAttribute('aria-busy', 'true')
        host.classList.add('dp-skeleton')
        f.onload = () => {
          if (!f.isConnected || c.signal.aborted) return
          host.classList.remove('dp-skeleton')
          host.setAttribute('aria-busy', 'false')
          f.style.visibility = 'visible'
          f.inert = false
          if (c.is('交互')) c.say('试试点击 10 公里。滚动预览可操作时间滑块。')
        }
        f.srcdoc = preview
        host.replaceChildren(f)
      }
      c.q('button').onclick = load
      if (c.is('错误')) host.innerHTML = status('加载失败，请点上方刷新。', 'error')
      else if (c.is('加载中')) {
        host.innerHTML = '<div class="dp-skeleton" style="height:240px"></div>'
        c.after(() => { if (!host.querySelector('iframe')) load() }, 1600)
      } else load()
    },
  )
}
define(
  'video',
  '视频',
  '默认 循环 无原生控件 错误',
  '使用浏览器播放控件，或用外部按钮播放、暂停和重新开始。素材为无声示例。',
  (c) => {
    c.html(
      stack(
        '<video muted playsinline aria-label="日落跑道操作示例" ' +
          (c.is('循环') ? 'loop ' : '') +
          (c.is('无原生控件') ? '' : 'controls') +
          '></video>' +
          row(btn('播放') + btn('重新开始')),
      ),
    )
    const v = c.q('video'),
      [play, restart] = c.all('button')
    v.onplay = () => (play.textContent = '暂停')
    v.onpause = () => (play.textContent = '播放')
    v.onerror = () => c.say('视频不可用，请重新加载。', 'error')
    if (c.is('错误')) c.say('资源加载失败，点击重新开始。', 'error')
    else v.src = clip
    const run = () => v.play().catch(() => c.say('无法播放视频。', 'error'))
    play.onclick = () => {
      if (!v.hasAttribute('src')) restart.click()
      else if (v.paused) run()
      else v.pause()
    }
    restart.onclick = () => {
      v.src = clip
      c.say()
      run()
    }
  },
)
define(
  'file-drop',
  '文件拖放',
  '默认 读取中 错误 已选择 禁用',
  '拖入 HTML 或 ZIP，也可点击选择文件。这里只读取文件名、大小和类型，不上传或运行内容。',
  (c) => {
    const { html, q, is, listen, say, emit } = c
    html(
      stack(
        '<input type="file" hidden accept=".html,.htm,.zip"><button class="dx-drop" ' +
          disabled(is('禁用')) +
          '>拖入文件或点此选择<br><small>HTML / ZIP</small></button><div class="dx-row"></div>',
      ),
    )
    const b = q('button'),
      f = q('input'),
      r = q('.dx-row')
    let timer
    const reset = () => {
      clearTimeout(timer)
      r.replaceChildren()
      say()
      f.value = ''
      b.disabled = is('禁用')
      b.setAttribute('aria-busy', 'false')
    }
    function load(file) {
      if (!file || is('禁用')) return
      reset()
      if (!/\.(html?|zip)$/i.test(file.name) || !file.size) {
        say('请选择非空 HTML 或 ZIP。', 'error')
        return
      }
      b.disabled = true
      b.setAttribute('aria-busy', 'true')
      say('正在读取文件信息…')
      r.innerHTML = btn('取消')
      r.firstChild.onclick = reset
      timer = c.after(
        () => {
          reset()
          say(file.name + ' · ' + file.size + ' B，未上传。')
          emit('select', file)
          r.innerHTML = btn('移除')
          r.firstChild.onclick = () => {
            reset()
            emit('select', null)
          }
        },
        is('读取中') ? 3000 : 650,
      )
    }
    b.onclick = () => f.click()
    f.onchange = () => load(f.files[0])
    for (const k of ['dragover', 'dragleave', 'drop'])
      listen(b, k, (e) => {
        e.preventDefault()
        b.classList.toggle('over', k === 'dragover')
        if (k === 'drop') load(e.dataTransfer.files[0])
      })
    if (is('错误')) say('文件夹缺少 index.html，请重新选择。', 'error')
    if (is('已选择') || is('读取中')) load(new File(['demo'], 'demo.html'))
  },
)
define(
  'otp',
  '邮箱验证码',
  '默认 错误 过期 重发等待 禁用',
  '粘贴 8 位体验码，试试错误、过期和重发。所有操作均在本地模拟。',
  (c) => {
    const { html, q, all, is, say, after } = c
    html(
      stack(
        field(
          '邮箱验证码',
          'inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="8 位数字"',
        ) +
          '<code></code>' +
          row(primary('验证') + btn('重新获取')),
      ),
    )
    const f = q('input'),
      [ok, again] = all('button')
    let code = '12345678',
      expired = is('过期')
    function draw() {
      q('code').textContent = '体验码 ' + code
      ok.disabled = expired || f.value.length !== 8 || is('禁用')
    }
    function error(text) {
      f.setAttribute('aria-invalid', 'true')
      say(text, 'error')
    }
    f.oninput = () => {
      f.value = f.value.replace(/\D/g, '')
      f.setAttribute('aria-invalid', 'false')
      if (!expired) say()
      draw()
    }
    f.onkeydown = (e) => {
      if (e.key === 'Enter') ok.click()
    }
    ok.onclick = () => {
      if (f.value !== code) error('验证码不正确，请重新输入。')
      else {
        say('模拟验证通过。', 'success')
        ok.disabled = true
        c.emit('verified', true)
      }
    }
    again.onclick = () => {
      code = String(+code + 1)
      expired = false
      f.value = ''
      f.oninput()
      f.focus()
      again.disabled = true
      let n = 5
      const tick = () => {
        again.textContent = n ? n + ' 秒后重发' : '重新获取'
        if (n-- > 0) after(tick, 1000)
        else again.disabled = false
      }
      tick()
    }
    if (is('重发等待')) again.click()
    if (is('错误')) {
      f.value = '00000000'
      error('验证码不正确，请重新输入。')
    }
    if (expired) error('验证码已过期，请重新获取。')
    if (is('禁用')) again.disabled = f.disabled = true
    draw()
  },
)
