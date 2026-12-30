for (const [key, title] of [
  ['tabs', '标签页'],
  ['switch', '分段选择'],
  ['theme-switcher', '主题切换'],
]) {
  define(
    key,
    title,
    '默认 部分禁用 禁用 小号',
    '使用方向键、Home 或 End 切换。Tab 只停在当前选项，切换时保留焦点。',
    (c) => {
      const { html, q, all, emit, is, id } = c,
        theme = key === 'theme-switcher',
        tabs = key === 'tabs'
      const labels = theme
        ? ['浅色', '深色', '系统']
        : (c.opts.items ?? (tabs ? ['概览', '发布', '域名'] : ['卡片', '列表']))
      const mode = theme ? matchMedia('(prefers-color-scheme: dark)') : null
      html(
        stack(
          '<div class="dx-seg ' +
            (tabs ? 'tabs' : '') +
            '" role="' +
            (tabs ? 'tablist' : 'radiogroup') +
            '" aria-label="' +
            title +
            '">' +
            labels
              .map((s, i) =>
                btn(
                  esc(s),
                  'role="' +
                    (tabs ? 'tab' : 'radio') +
                    '" id="' +
                    id +
                    i +
                    '" ' +
                    (tabs ? 'aria-controls="' + id + '" ' : '') +
                    disabled(is('禁用') || (i === 1 && is('部分禁用'))),
                ),
              )
              .join('') +
            '</div><div class="view" id="' +
            id +
            '"></div>',
        ),
      )
      const buttons = all('button'),
        v = q('.view')
      let current = 0
      function set(i) {
        current = i
        buttons.forEach((b, j) => {
          b.setAttribute(tabs ? 'aria-selected' : 'aria-checked', String(i === j))
          b.tabIndex = i === j ? 0 : -1
          if (is('小号')) b.dataset.size = 'small'
        })
        if (theme) {
          v.className = 'view dp-ui dp-panel'
          v.dataset.theme = i === 0 || (i === 2 && !mode.matches) ? 'light' : 'dark'
          v.textContent = '示例面板 · ' + (v.dataset.theme === 'dark' ? '深色' : '浅色')
        } else if (tabs) {
          v.role = 'tabpanel'
          v.tabIndex = 0
          v.setAttribute('aria-labelledby', id + i)
          v.textContent = c.opts.items ? labels[i] : ['日落跑道 · 运行正常', 'v2 · 已上线', address][i]
        } else
          v.innerHTML =
            '<div class="' +
            (i ? 'dx-stack' : 'dx-row') +
            '">' +
            names
              .slice(0, 2)
              .map((t) => '<div class="dp-panel">' + t + '</div>')
              .join('') +
            '</div>'
      }
      buttons.forEach(
        (b, i) =>
          (b.onclick = () => {
            set(i)
            emit('change', labels[i])
          }),
      )
      q('.dx-seg').onkeydown = (e) => {
        const a = buttons.filter((b) => !b.disabled)
        arrowList(e, a, a.indexOf(buttons[current]), (i) => {
          a[i].focus()
          a[i].click()
        })
      }
      if (mode) c.listen(mode, 'change', () => set(current))
      set(0)
    },
  )
}
define(
  'table',
  '数据表格',
  '默认 斑马纹 边框 可选择 长列表 加载中 无数据 请求失败',
  '点击表头排序，勾选行或整页，翻页后保留选中项。请求失败可重试。',
  (c) => {
    const { html, q, click, is, items, emit, say } = c
    const rows = (
      is('长列表') ? Array.from({ length: 60 }, (_, i) => items[i % items.length] + ' ' + (i + 1)) : items
    ).map((s, i) => ({ s, n: (i * 137 + 18) % 423, idx: i }))
    let page = 0,
      asc = false,
      sort = '',
      selected = new Set(is('可选择') ? [0] : [])
    const size = 5
    function show() {
      const visible = rows.slice(page * size, (page + 1) * size)
      html(
        stack(
          `<div class="dx-table"><table class="${is('边框') ? 'border' : is('斑马纹') ? 'stripe' : ''}"><thead><tr><th><input aria-label="选择整页" type="checkbox"></th>${['s', 'n'].map((key, i) => '<th aria-sort="' + (key === sort ? (asc ? 'ascending' : 'descending') : 'none') + '"><button data-sort="' + key + '">' + (i ? '访问量' : '应用') + (sort === key ? (asc ? ' ↑' : ' ↓') : ' ↕') + '</button></th>').join('')}</tr></thead><tbody>${visible.map((r) => '<tr><td><input aria-label="选择 ' + esc(r.s) + '" type="checkbox" ' + (selected.has(r.idx) ? 'checked' : '') + '></td><td>' + esc(r.s) + '</td><td>' + r.n + '</td></tr>').join('')}</tbody></table></div>` +
            row(
              btn('上一页', disabled(!page) + ' data-prev') +
                note(page + 1 + ' / ' + Math.ceil(rows.length / size)) +
                btn('下一页', disabled((page + 1) * size >= rows.length) + ' data-next'),
            ),
        ),
      )
      const master = q('th input')
      function check() {
        const n = visible.filter((r) => selected.has(r.idx)).length
        master.checked = n === visible.length
        master.indeterminate = n > 0 && n < visible.length
        say('已选 ' + selected.size + ' 项')
        emit('selection', [...selected])
      }
      check()
      click('td input', (b, i) => {
        if (b.checked) selected.add(visible[i].idx)
        else selected.delete(visible[i].idx)
        check()
      })
      master.onchange = () => {
        for (const r of visible)
          if (master.checked) selected.add(r.idx)
          else selected.delete(r.idx)
        show()
        q('th input').focus()
      }
      click('[data-sort]', (b) => {
        const k = b.dataset.sort
        asc = sort === k ? !asc : true
        sort = k
        rows.sort((a, b) => (asc ? 1 : -1) * (k === 'n' ? a.n - b.n : a.s.localeCompare(b.s, 'zh')))
        page = 0
        show()
        q('[data-sort="' + k + '"]').focus()
      })
      click('[data-prev]', () => {
        page--
        show()
      })
      click('[data-next]', () => {
        page++
        show()
      })
    }
    if (is('无数据') || !rows.length) html(note('还没有应用。'))
    else if (is('请求失败')) {
      html(stack(status('加载失败。', 'error') + btn('重试')))
      q('button').onclick = show
    } else if (is('加载中')) {
      html('<div class="dp-skeleton" style="height:160px" aria-label="正在读取"></div>')
      c.after(show, 1800)
    } else show()
  },
)
define(
  'calendar',
  '日历',
  '单日 日期范围 快捷日期 受限日期',
  '选择日期或依次点选起止日期。方向键按天或周移动，支持今天和近七天。',
  (c) => {
    const { q, html, is, emit, say, click } = c
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    let month = new Date(today.getFullYear(), today.getMonth(), 1),
      start = null,
      end = null
    const range = is('日期范围') || is('快捷日期')
    const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
    const fmt = (d) => d.toLocaleDateString('zh-CN')
    const valid = (d) => !is('受限日期') || (d >= shift(today, -6) && d <= today)
    function show(focus) {
      const dates = Array.from({ length: 42 }, (_, i) => shift(month, i - ((month.getDay() + 6) % 7)))
      const target = focus || dates.find((d) => +d === +today) || dates.find((d) => d >= month && valid(d))
      html(
        stack(
          row(
            btn(
              '‹',
              'aria-label="上月" data-prev ' + disabled(is('受限日期') && shift(month, -1) < shift(today, -6)),
            ) +
              '<strong>' +
              month.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' }) +
              '</strong>' +
              btn(
                '›',
                'aria-label="下月" data-next ' + disabled(is('受限日期') && month.getMonth() === today.getMonth()),
              ),
          ) +
            '<div class="dx-days">' +
            '一二三四五六日'
              .split('')
              .map((s) => note(s))
              .join('') +
            dates
              .map((d, i) =>
                btn(
                  d.getDate(),
                  'aria-label="' +
                    fmt(d) +
                    '" data-day="' +
                    i +
                    '" tabindex="' +
                    (+d === +target ? '0' : '-1') +
                    '" ' +
                    disabled(!valid(d)) +
                    ' aria-pressed="' +
                    (start && d >= start && d <= (end || start) ? 'true' : 'false') +
                    '" ' +
                    (d.getMonth() !== month.getMonth() ? 'data-muted' : ''),
                ),
              )
              .join('') +
            '</div>' +
            row(btn('今天', 'data-now') + (range ? btn('近七天', 'data-week') : '') + btn('清空', 'data-clear')),
        ),
      )
      function select(d) {
        start = !range || !start || end ? d : start
        end = range && !end && start !== d ? d : null
        if (end && start > end) [start, end] = [end, start]
        say(fmt(start) + (end ? ' – ' + fmt(end) : range ? '　请选择结束日期' : ''))
        emit('change', [start, end])
        show(d)
      }
      click('[data-day]', (_, i) => select(dates[i]))
      q('.dx-days').onkeydown = (e) => {
        const diff = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7 }[e.key]
        if (!diff) return
        e.preventDefault()
        const d = shift(dates[+e.target.dataset.day], diff)
        if (valid(d)) {
          month = new Date(d.getFullYear(), d.getMonth(), 1)
          show(d)
        }
      }
      for (const [key, n] of [
        ['prev', -1],
        ['next', 1],
      ])
        q('[data-' + key + ']').onclick = () => {
          month = new Date(month.getFullYear(), month.getMonth() + n, 1)
          show()
          q('[data-' + key + ']').focus()
        }
      q('[data-clear]').onclick = () => {
        start = end = null
        show()
        say()
        emit('change', [])
      }
      q('[data-now]').onclick = () => {
        month = new Date(today.getFullYear(), today.getMonth(), 1)
        start = end = null
        select(today)
      }
      if (range)
        q('[data-week]').onclick = () => {
          month = new Date(today.getFullYear(), today.getMonth(), 1)
          start = shift(today, -6)
          end = null
          select(today)
        }
      if (focus) q('[tabindex="0"]')?.focus()
    }
    if (is('受限日期')) say('仅可选择最近七天。')
    if (is('快捷日期')) {
      start = shift(today, -6)
      end = today
      say(fmt(start) + ' – ' + fmt(end))
    }
    show()
  },
)
define(
  'filter-params',
  '条件筛选',
  '默认 已筛选 只读 无结果',
  '组合状态与名称过滤条件。点击已选条件删除，或重置全部条件。',
  (c) => {
    c.html(
      stack(
        field('按名称过滤', 'placeholder="输入应用名称"') +
          row(btn('仅看在线', 'aria-pressed="false"') + btn('重置')) +
          '<div class="matches"></div>',
      ),
    )
    const f = c.q('input'),
      [b, r] = c.all('button')
    let online = !c.is('默认')
    if (c.is('无结果')) f.value = 'xyz'
    if (c.is('只读')) f.readOnly = b.disabled = r.disabled = true
    function update() {
      b.ariaPressed = String(online)
      b.textContent = online ? '在线 ×' : '仅看在线'
      const rows = c.items.filter((s, i) => s.includes(f.value) && (!online || i % 2 === 0))
      c.q('.matches').innerHTML =
        rows.map((s) => '<p>' + esc(s) + ' · ' + (c.items.indexOf(s) % 2 ? '离线' : '在线') + '</p>').join('') ||
        note('没有符合条件的应用。')
      c.emit('filter', rows)
    }
    f.oninput = update
    b.onclick = () => {
      online = !online
      update()
    }
    r.onclick = () => {
      f.value = ''
      online = false
      update()
    }
    update()
  },
)
for (const [key, title] of [
  ['gauge', '用量仪表'],
  ['pie-gauge', '扇形仪表'],
  ['progress', '进度条'],
])
  define(
    key,
    title,
    '正常 提醒 超额 完成 不确定 自定义上限',
    '拖动数值观察阈值和文字变化。未知进度不显示虚构百分比。',
    (c) => {
      const { is, html, q, emit } = c
      const max = is('自定义上限') ? 200 : 100,
        value = is('超额') ? 110 : is('完成') ? 100 : is('提醒') ? 85 : 38
      html(
        stack(
          '<div class="meter"></div><label>已用额度<input type="range" min="0" max="' +
            (max + 10) +
            '" value="' +
            value +
            '" ' +
            disabled(is('不确定')) +
            '></label>',
        ),
      )
      const f = q('input')
      const draw = () => {
        const n = +f.value,
          p = Math.round((n * 100) / max),
          unknown = is('不确定')
        const tone = p > 100 ? 'error' : p === 100 ? 'success' : p >= 80 ? 'warning' : 'link'
        const text = unknown ? '正在计算…' : (p > 100 ? '超出额度 · ' : '') + n + ' / ' + max + '　' + p + '%'
        q('.meter').innerHTML =
          `<div role="progressbar" aria-label="已用额度" aria-valuemax="${max}" ${unknown ? '' : 'aria-valuenow="' + Math.min(n, max) + '"'} class="dx-meter ${key} ${unknown ? 'pending' : ''}" style="--v:${Math.min(100, p)}%;--tone:var(--dp-${tone})"></div><div>${text}</div>`
        emit('change', n)
      }
      f.oninput = draw
      draw()
    },
  )
define(
  'chart',
  '访问趋势图',
  '浏览量 访客数 单日 无数据 请求失败',
  '悬停、点击或使用方向键查看每日数值。两个指标独立切换。',
  (c) => {
    const { q, html, click, is, say } = c
    function draw(visits) {
      const data =
        c.opts.values ?? (is('单日') ? [16] : visits ? [5, 9, 13, 8, 22, 18, 21] : [12, 17, 26, 18, 40, 31, 37])
      html(
        stack(
          row(btn('浏览量', 'aria-pressed="' + !visits + '"') + btn('访客数', 'aria-pressed="' + visits + '"')) +
            '<div class="dx-chart">' +
            data
              .map(
                (n, i) =>
                  '<button aria-label="第 ' +
                  (i + 1) +
                  ' 天 ' +
                  Number(n) +
                  '" style="--h:' +
                  Math.max(2, (Number(n) * 90) / Math.max(1, ...data)) +
                  '%"><i></i>' +
                  (i + 1) +
                  '</button>',
              )
              .join('') +
            '</div>',
        ),
      )
      click('.dx-row button', (_, i) => draw(!!i))
      const a = c.all('.dx-chart button')
      a.forEach((b, i) => {
        b.onfocus =
          b.onpointerenter =
          b.onclick =
            () => {
              a.forEach((t) => (t.ariaPressed = String(t === b)))
              say('第 ' + (i + 1) + ' 天 · ' + (visits ? '访客数 ' : '浏览量 ') + data[i])
            }
      })
      q('.dx-chart').onkeydown = (e) => arrowList(e, a, a.indexOf(document.activeElement), (i) => a[i].focus())
      a.at(-1)?.click()
    }
    if (is('无数据')) html(note('暂无访问数据。'))
    else if (is('请求失败')) {
      html(row(status('暂时无法读取统计。', 'error') + btn('重试')))
      q('button').onclick = () => draw(false)
    } else draw(is('访客数'))
  },
)
define('pagination', '分页', '首页 中间页 末页 仅一页', '点击页码或前后翻页。首尾页对应方向禁用。', (c) => {
  const total = c.is('仅一页') ? 1 : 5
  function draw(i) {
    c.html(
      row(
        btn('‹', 'aria-label="上一页" ' + disabled(i === 1)) +
          Array.from({ length: total }, (_, j) => btn(j + 1, i === j + 1 ? 'aria-current="page"' : '')).join('') +
          btn('›', 'aria-label="下一页" ' + disabled(i === total)),
      ),
    )
    c.click('button', (_, j) => {
      draw(j === 0 ? i - 1 : j > total ? i + 1 : j)
      const b = c.all('button')[j]
      ;(b.disabled ? c.q('[aria-current]') : b).focus()
    })
    c.say('第 ' + i + ' 页，共 ' + total + ' 页')
    c.emit('page', i)
  }
  draw(c.is('中间页') ? 3 : c.is('末页') ? total : 1)
})
define(
  'load-more-button',
  '加载更多',
  '默认 加载中 失败 到底了',
  '逐次追加内容，加载时锁定按钮，出错后原地重试。',
  (c) => {
    let n = c.is('到底了') ? c.items.length : 1,
      failed = c.is('失败')
    c.html(stack('<div class="rows"></div>' + btn('加载更多')))
    const b = c.q('button')
    function draw() {
      c.q('.rows').innerHTML = c.items
        .slice(0, n)
        .map((s) => '<p>' + esc(s) + '</p>')
        .join('')
      if (n >= c.items.length) {
        b.disabled = true
        b.textContent = '已经到底了'
      }
    }
    b.onclick = () => {
      spin(b, true)
      c.say()
      c.after(() => {
        spin(b, false)
        if (failed) {
          failed = false
          b.textContent = '重试'
          c.say('加载失败。', 'error')
          return
        }
        n++
        b.textContent = '加载更多'
        draw()
        c.emit('more', n)
      }, 1000)
    }
    draw()
    if (c.is('加载中')) b.click()
  },
)
