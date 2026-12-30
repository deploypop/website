define(
  'button',
  '按钮',
  '默认 次要 轻量 危险 警告 图标 圆形 前后缀 加载中 禁用 失败',
  '点击按钮模拟提交。按 Tab 查看焦点，按住空格或鼠标查看按下效果。',
  (c) => {
    const { html, is, opts, click, after, say, emit } = c
    const label = esc(opts.label ?? (is('危险') ? '删除草稿' : is('警告') ? '继续替换' : '保存更改'))
    const kind = is('危险')
      ? 'danger'
      : is('警告')
        ? 'warning'
        : is('轻量')
          ? 'quiet'
          : is('次要')
            ? ''
            : 'primary'
    const sizes = opts.compare
      ? ['', 'form', 'hero']
      : [['small', 'form', 'hero'].includes(opts.size) ? opts.size : '']
    const labels = ['控制台', '表单', '官网']
    html(
      row(
        sizes
          .map(
            (size, i) =>
              (opts.compare ? '<div class="size-sample">' : '') +
              btn(
                is('图标') ? '+' : is('前后缀') ? '↑　' + label + '　→' : label,
                `data-size="${size}" ${is('图标') ? 'aria-label="添加"' : ''} ${is('加载中') ? 'aria-busy="true" disabled' : disabled(is('禁用'))} ${is('圆形') ? 'style="border-radius:40px"' : ''}`,
                kind,
              ) +
              (opts.compare ? note(labels[i] + ' · <span></span>') + '</div>' : ''),
          )
          .join(''),
      ),
    )
    const measure = () =>
      c
        .all('.size-sample')
        .forEach((s) => (s.querySelector('span').textContent = s.querySelector('button').offsetHeight + ' px'))
    if (opts.compare) {
      const ro = new ResizeObserver(measure)
      c.all('button').forEach((b) => ro.observe(b))
      c.signal.addEventListener('abort', () => ro.disconnect())
      measure()
    }
    if (is('禁用')) say('请先完成必填字段。')
    click('button', async (b) => {
      const old = b.textContent
      b.style.width = b.offsetWidth + 'px'
      spin(b, true)
      b.textContent = ''
      b.setAttribute('aria-label', '正在处理')
      say('正在处理…')
      const finish = (ok) => {
        spin(b, false)
        b.style.width = ''
        b.textContent = old
        if (is('图标')) b.setAttribute('aria-label', '添加')
        else b.removeAttribute('aria-label')
        say(ok ? '操作已完成。' : '操作失败，内容仍在，可以重试。', ok ? 'success' : 'error')
      }
      if (opts.run) {
        try {
          await opts.run()
          finish(true)
        } catch {
          finish(false)
        }
      } else {
        emit('activate', old)
        after(() => finish(!is('失败')))
      }
    })
  },
)
for (const [key, name, states, tip] of [
  ['input', '输入框', '默认 前后缀 搜索 密码 错误 只读 禁用', '输入内容并清空，查看就地校验。密码可切换可见性。'],
  ['clearable-input', '可清除输入框', '已填写 空白 禁用', '点击清除或按 Esc，焦点留在输入框。'],
  [
    'search-input',
    '搜索框',
    '默认 已填写 无结果 加载中 禁用',
    '输入关键词过滤列表。连续输入会取消前一次等待，按 Esc 清空。',
  ],
  ['textarea', '多行文本', '默认 已填写 错误 多行 只读 禁用', '输入发布说明，观察字数计数与错误恢复。'],
  ['label', '字段标签', '默认 必填 可选 禁用', '点击标签将焦点移到对应字段。'],
  ['error', '字段错误', '错误 自定义提示 无标题 已修正', '输入名称修正错误。移除内容后重新显示字段提示。'],
]) {
  define(key, name, states, tip, (c) => {
    const { html, is, q, items, after, emit, id, opts } = c
    const area = key === 'textarea',
      search = key === 'search-input' || is('搜索'),
      clear = search || key === 'clearable-input'
    const value =
      opts.value ??
      (is('空白') || is('错误') || (key === 'error' && !is('已修正'))
        ? ''
        : is('无结果')
          ? 'xyz'
          : is('密码')
            ? 'example-only'
            : is('已填写') && search
              ? '日'
              : is('已填写') || is('只读') || is('已修正') || is('多行')
                ? '日落跑道'
                : '')
    const attr = `id="${id}" aria-describedby="${id}msg" aria-label="${esc(opts.label || '名称')}" ${disabled(is('禁用'))} ${is('只读') ? 'readonly' : ''} ${is('必填') ? 'required' : ''}`
    const label = opts.label ?? (search ? '搜索应用' : area ? '发布说明' : is('密码') ? '访问密码' : '应用名称')
    html(
      stack(
        (is('无标题')
          ? ''
          : `<label for="${id}">${esc(label)}${is('必填') ? ' *' : is('可选') ? '（可选）' : ''}</label>`) +
          '<div class="dx-field">' +
          (is('前后缀') ? note('https://') : search ? '⌕' : '') +
          (area
            ? `<textarea class="dp-input" maxlength="80" rows="${is('多行') ? 6 : 3}" ${attr}></textarea>`
            : input(
                attr +
                  ' type="' +
                  (is('密码') ? 'password' : 'text') +
                  '" placeholder="' +
                  (search ? '按名称查找' : '请输入内容') +
                  '"',
              )) +
          (clear
            ? btn('×', 'aria-label="清除" ' + disabled(is('禁用')))
            : is('密码')
              ? btn('显示')
              : is('前后缀')
                ? note('.example')
                : '') +
          '</div>' +
          `<div id="${id}msg" role="status"></div><div class="hits"></div>`,
      ),
    )
    const f = q('input,textarea'),
      b = q('button'),
      msg = q('[role=status]'),
      list = q('.hits')
    if (!is('无标题')) f.removeAttribute('aria-label')
    f.value = value
    let t
    function draw(initial = false) {
      const v = f.value.trim(),
        bad = !v && !clear && (!initial || key === 'error' || is('错误')) && !is('可选') && !is('禁用')
      f.setAttribute('aria-invalid', String(bad))
      msg.innerHTML =
        (bad
          ? status(is('自定义提示') ? '请使用一个能识别此应用的名称。' : '请填写' + esc(label) + '。', 'error')
          : '') + (area ? note('　' + f.value.length + ' / 80') : '')
      if (clear) b.hidden = !f.value
      if (!search) return
      clearTimeout(t)
      const found = items.filter((t) => t.toLowerCase().includes(v.toLowerCase()))
      const show = () => {
        list.innerHTML =
          found.map((k) => '<div>' + esc(k) + '</div>').join('') || note('没有匹配「' + esc(v) + '」的应用')
      }
      if (initial && !is('加载中')) show()
      else {
        list.textContent = '正在查找…'
        t = after(show, initial ? 1700 : 240)
      }
    }
    f.oninput = () => {
      draw()
      emit('change', f.value)
    }
    if (clear) {
      b.onclick = () => {
        f.value = ''
        f.oninput()
        f.focus()
      }
      f.onkeydown = (e) => {
        if (e.key === 'Escape' && !e.isComposing) b.click()
      }
    } else if (b)
      b.onclick = () => {
        const show = f.type === 'password'
        f.type = show ? 'text' : 'password'
        b.textContent = show ? '隐藏' : '显示'
      }
    draw(true)
  })
}
define(
  'address-input',
  '地址输入',
  '搜索 手动填写 查询不可用 校验错误',
  '输入「九龙」选择本地地址，也可以直接编辑。示例不发出地址查询。',
  (c) => {
    const { html, is, q, say, emit } = c
    html(
      stack(
        (is('搜索')
          ? field('搜索示例地址', 'placeholder="输入九龙或湾仔"') + '<div class="suggest"></div>'
          : is('查询不可用')
            ? status('查询暂不可用，请手动填写。', 'warning')
            : '') +
          field('街道', 'name="street"') +
          field('地区', 'name="city"') +
          primary('确认地址'),
      ),
    )
    const street = q('[name=street]'),
      city = q('[name=city]')
    if (is('搜索'))
      matchList(
        c,
        q('input'),
        q('.suggest'),
        c.opts.items || ['九龙 · 星光道 8 号', '湾仔 · 海湾街 6 号'],
        (t) => {
          q('input').value = t
          const parts = t.split(' · ')
          street.value = parts.at(-1)
          city.value = parts[0]
        },
      )
    const verify = () => {
      const bad = [street, city].find((f) => !f.value.trim())
      for (const f of [street, city]) f.setAttribute('aria-invalid', String(!f.value.trim()))
      if (bad) {
        say('请补全街道和地区。', 'error')
        bad.focus()
      } else {
        say('地址已确认', 'success')
        emit('confirm', [street.value, city.value])
      }
    }
    q('[data-variant=primary]').onclick = verify
    if (is('校验错误')) verify()
  },
)
for (const [key, title, states] of [
  ['checkbox', '复选框', '未选 全选 部分选中 禁用'],
  ['choicebox', '选择卡', '单选 多选 禁用'],
  ['radio', '单选组', '默认 必选 部分禁用 禁用'],
])
  define(key, title, states, '点击整行文字或用空格选择。单选支持方向键，复选组会同步全选状态。', (c) => {
    const { html, q, all, id, is, emit, say } = c
    const check = key === 'checkbox',
      multi = check || is('多选'),
      labels = c.opts.items || ['首页文件', '样式表', '图片资源']
    const line = (text, attr) =>
      `<label class="dx-option ${key === 'choicebox' ? 'dx-box' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" ${attr} ${disabled(is('禁用'))}><span>${esc(text)}</span></label>`
    html(
      stack(
        (check ? line('全部文件', 'class="master"') : '') +
          labels
            .map((s, i) =>
              line(
                s,
                `name="${id}" ${disabled(is('部分禁用') && i === 1)} ${is('全选') || (((!check && !is('必选')) || is('部分选中')) && i === 0) ? 'checked' : ''}`,
              ),
            )
            .join('') +
          (is('必选') ? btn('确认') : ''),
      ),
    )
    const fields = all('[name]'),
      master = q('.master')
    function sync() {
      const selected = fields.flatMap((e, i) => (e.checked ? [labels[i]] : []))
      if (master) {
        master.indeterminate = selected.length > 0 && selected.length < fields.length
        master.checked = selected.length === fields.length
      }
      return selected
    }
    sync()
    if (master) master.onchange = () => fields.forEach((e) => (e.checked = master.checked))
    c.el.onchange = () => {
      const v = sync()
      say(v.length ? '已选 ' + v.join('、') : '尚未选择')
      emit('change', v)
    }
    if (q('button'))
      q('button').onclick = () =>
        say(sync().length ? '选择已确认' : '请先选择一项', sync().length ? 'success' : 'error')
  })
define('select', '下拉选择', '默认 必填 错误 禁用 紧凑', '展开原生选项，切换后立即校验。禁用项不可选择。', (c) => {
  c.html(
    stack(
      '<label for="' +
        c.id +
        '">目标应用</label><select id="' +
        c.id +
        '" class="dp-input" ' +
        disabled(c.is('禁用')) +
        ' ' +
        (c.is('必填') ? 'required' : '') +
        '><option value="">请选择应用</option>' +
        c.items.map((s, i) => '<option ' + disabled(i === 2) + '>' + esc(s) + '</option>').join('') +
        '</select>',
    ),
  )
  const f = c.q('select')
  if (c.is('紧凑')) f.style.minHeight = 'var(--dp-control)'
  f.onchange = () => {
    f.setAttribute('aria-invalid', String(!f.value))
    c.say(f.value || '请选择目标应用', f.value ? '' : 'error')
    c.emit('change', f.value)
  }
  if (c.is('错误')) f.onchange()
})
for (const key of ['combobox', 'multi-select'])
  define(
    key,
    key === 'combobox' ? '可搜索选择' : '多选框',
    '默认 已选择 无结果 错误 加载中 禁用',
    '输入名称过滤，方向键定位，回车选择，Esc 收起。多选可用退格删除最后一项。',
    (c) => {
      const { q, html, is, items, emit, say } = c
      const multi = key === 'multi-select',
        selected = new Set(is('已选择') ? items.slice(0, 2) : [])
      html(
        stack(
          '<div class="dx-row picks"></div>' +
            field(multi ? '选择多个应用' : '选择一个应用', 'placeholder="输入关键词" ' + disabled(is('禁用'))) +
            '<div class="options"></div>' +
            row((multi ? btn('全选', disabled(is('禁用'))) : '') + btn('清空', disabled(is('禁用')))),
        ),
      )
      const f = q('input')
      function sync() {
        q('.picks').innerHTML = multi
          ? [...selected].map((v, i) => btn(esc(v) + ' ×', 'data-drop="' + i + '"')).join('')
          : ''
        c.click('[data-drop]', (_, i) => {
          selected.delete([...selected][i])
          sync()
          f.focus()
        })
        f.setAttribute('aria-invalid', 'false')
        say()
        emit('change', [...selected])
      }
      const list = matchList(
        c,
        f,
        q('.options'),
        items,
        (t) => {
          if (!multi) {
            f.value = t
            selected.clear()
          }
          if (selected.has(t)) selected.delete(t)
          else selected.add(t)
          sync()
        },
        multi ? selected : false,
      )
      c.listen(f, 'keydown', (e) => {
        if (e.key === 'Backspace' && !f.value && !e.isComposing) {
          selected.delete([...selected].at(-1))
          sync()
          list.draw()
        }
      })
      c.listen(f, 'input', () => {
        if (!multi) selected.clear()
        sync()
      })
      c.click('.dx-stack>.dx-row:last-child button', (b) => {
        selected.clear()
        if (b.textContent === '全选') items.forEach((t) => selected.add(t))
        f.value = ''
        sync()
        f.focus()
      })
      if (is('无结果')) {
        f.value = 'xyz'
        list.draw()
      }
      if (is('已选择')) {
        if (!multi) f.value = items[0]
        sync()
      }
      if (is('错误')) {
        f.setAttribute('aria-invalid', 'true')
        say('请从结果中选择应用。', 'error')
      }
      if (is('加载中')) {
        list.draw()
        q('.options').textContent = '正在加载应用…'
        const pending = c.after(() => {
          if (!q('.options').hidden) list.draw()
        }, 1400)
        c.listen(f, 'input', () => clearTimeout(pending))
      }
    },
  )
define(
  'slider',
  '滑块',
  '默认 选择范围 松开提交 禁用',
  '拖动滑块或使用方向键。数值框与滑块同步，区间下限不能高于上限。',
  (c) => {
    const range = c.is('选择范围')
    c.html(
      stack(
        (range ? ['下限', '上限'] : ['流量提醒阈值'])
          .map(
            (s, i) =>
              `<label>${s}（%）</label><div class="dx-field"><input type="range" aria-label="${s}" min="0" max="100" value="${i ? 80 : 30}"><input class="dp-input" aria-label="${s}数值" type="number" min="0" max="100" value="${i ? 80 : 30}"></div>`,
          )
          .join(''),
      ),
    )
    const sliders = c.all('[type=range]')
    const submit = () => {
      const values = sliders.map((x) => Number(x.value))
      c.say('已提交 ' + values.join(' – ') + '%')
      c.emit('change', values)
    }
    c.all('input').forEach((f, i) => {
      f.disabled = c.is('禁用')
      const idx = Math.floor(i / 2)
      f.oninput = () => {
        if (!f.value) return
        const lo = idx ? +sliders[0].value : 0,
          hi = range && !idx ? +sliders[1].value : 100
        const v = Math.max(lo, Math.min(hi, Math.round(+f.value)))
        c.all('.dx-field')
          [idx].querySelectorAll('input')
          .forEach((n) => (n.value = v))
        if (!c.is('松开提交')) submit()
      }
      f.onchange = () => {
        if (!f.value) f.value = sliders[idx].value
        if (c.is('松开提交')) submit()
      }
    })
  },
)
define(
  'toggle',
  '开关',
  '关闭 开启 禁用 小号 保存失败',
  '点击或按空格立即生效。模拟保存失败时回到操作前的状态。',
  (c) => {
    const { html, is, q, say } = c
    html(
      '<button type="button" role="switch" class="dx-toggle" aria-checked="' +
        is('开启') +
        '" ' +
        disabled(is('禁用')) +
        '><i></i>' +
        esc(c.opts.label || '发布结果通知') +
        '</button>',
    )
    const b = q('button')
    if (is('小号')) b.style.fontSize = '12px'
    if (is('禁用')) say('由工作区管理员管理。')
    b.onclick = () => {
      const prev = b.ariaChecked
      b.ariaChecked = String(prev !== 'true')
      if (is('保存失败')) {
        b.disabled = true
        say('正在保存…')
        c.after(() => {
          b.disabled = false
          b.ariaChecked = prev
          say('未能保存，已恢复原设置。', 'error')
        })
      } else {
        say(b.ariaChecked === 'true' ? '通知已开启' : '通知已关闭', 'success')
        c.emit('change', b.ariaChecked === 'true')
      }
    }
  },
)
define(
  'fieldset',
  '表单分组',
  '默认 禁用 警告 错误 无页脚 多组',
  '修改字段后保存。分组可以整体禁用，错误保留原输入。',
  (c) => {
    c.html(
      stack(
        ['应用名称', '版本说明']
          .slice(0, c.is('多组') ? 2 : 1)
          .map(
            (s, i) =>
              `<fieldset ${disabled(c.is('禁用'))}><legend>${s}</legend>${input('aria-label="' + s + '" value="' + (c.is('错误') ? '' : i ? '更新样式' : '日落跑道') + '"')}${c.is('警告') ? status('此名称会显示在控制台。', 'warning') : ''}${c.is('无页脚') ? '' : primary('保存')}</fieldset>`,
          )
          .join(''),
      ),
    )
    c.on('input', 'input', (f) => {
      f.setAttribute('aria-invalid', String(!f.value.trim()))
      c.say()
    })
    c.click('button', (b) => {
      const f = b.closest('fieldset').querySelector('input')
      const ok = f.value.trim()
      f.setAttribute('aria-invalid', String(!ok))
      c.say(ok ? '已保存' : '此项不能为空', ok ? 'success' : 'error')
      if (ok) c.emit('save', ok)
    })
    if (c.is('错误')) {
      c.q('input').setAttribute('aria-invalid', 'true')
      c.say('请输入应用名称', 'error')
    }
  },
)
