function confirmation(c, root, done) {
  const f = root.querySelector('input'),
    b = root.querySelector('[data-go]'),
    hint = root.querySelector('small')
  const target = c.opts.value ?? 'sunset-run'
  f.oninput = () => {
    const ok = f.value === target
    b.disabled = !ok
    f.setAttribute('aria-invalid', String(!ok && !!f.value))
    hint.textContent = ok
      ? '名称已匹配。'
      : f.value
        ? '名称不一致，请检查大小写。'
        : '请输入 ' + target + ' 继续。'
  }
  if (c.is('错误')) f.value = 'sunset'
  f.oninput()
  b.onclick = () => {
    if (f.value !== target) return
    spin(b, true)
    f.disabled = true
    hint.textContent = '正在处理…'
    c.after(
      () => {
        spin(b, false)
        f.disabled = false
        if (c.is('请求失败')) {
          hint.textContent = '操作失败，应用仍在线。请重试。'
          f.focus()
        } else done()
      },
      c.is('加载中') ? 3500 : 850,
    )
  }
  f.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) b.click()
  }
}
function gate(c) {
  return stack(
    field('输入应用名称确认操作', 'autocomplete="off"') +
      '<small role="status"></small>' +
      btn(c.is('可恢复') ? '模拟下线' : '模拟删除', 'data-go disabled', 'danger'),
  )
}
define(
  'destructive-confirmation-input',
  '危险操作确认框',
  '默认 错误 请求失败',
  '输入 sunset-run 才能继续。大小写、空格都必须匹配，不会删除真实数据。',
  (c) => {
    c.html(gate(c))
    confirmation(c, c.el, () => {
      c.say('模拟完成，没有删除任何数据。', 'success')
      c.q('input').value = ''
      c.q('input').oninput()
      c.emit('confirm', true)
    })
  },
)
for (const [key, title, states] of [
  ['modal', '对话框', '默认 长内容 初始焦点 禁用确认 单按钮'],
  ['sheet', '侧边面板', '右侧 左侧 长内容'],
  ['drawer', '底部抽屉', '默认 高抽屉'],
  ['destructive-action-modal', '危险操作弹窗', '不可恢复 可恢复 错误 加载中 请求失败'],
  ['command-menu', '命令面板', '默认 无结果 分组'],
])
  define(
    key,
    title,
    states,
    key === 'command-menu'
      ? '按 ⌘ K 或 Ctrl K 打开。输入过滤，方向键选择，回车执行，Esc 返回。'
      : key.startsWith('destructive')
        ? '打开后输入 sunset-run 验证目标。查看错误或等待状态，按 Esc 取消。'
        : key === 'drawer'
          ? '窄屏从底部弹出，可向下滑动把手关闭。桌面居中展示。'
          : '打开后用 Tab 切换焦点，按 Esc 或点击遮罩关闭并返回触发按钮。',
    (c) => {
      const { q, html, is, listen, emit, say, opts } = c
      const danger = key.startsWith('destructive'),
        command = key === 'command-menu'
      const titleText =
        opts.title ??
        (command
          ? '查找命令'
          : danger
            ? is('可恢复')
              ? '暂时下线应用'
              : '删除应用'
            : key === 'modal'
              ? '编辑应用'
              : '筛选发布记录')
      const trigger = btn(command ? '搜索命令　⌘ K' : '打开' + title, 'data-open', danger ? 'danger' : 'primary')
      html(
        trigger +
          '<dialog class="dx-dialog ' +
          key +
          (is('左侧') ? ' left' : '') +
          '" aria-label="' +
          esc(titleText) +
          '"></dialog>',
      )
      const opener = q('[data-open]'),
        d = q('dialog')
      let ret,
        attempt = 0
      const close = () => {
        if (d.open) d.close()
        attempt++
        if (ret?.isConnected) ret.focus()
      }
      listen(d, 'cancel', (e) => {
        e.preventDefault()
        close()
      })
      listen(d, 'click', (e) => {
        const r = d.getBoundingClientRect()
        if (
          e.target === d &&
          (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        )
          close()
      })
      function open() {
        if (d.open) return
        const turn = ++attempt
        ret = document.activeElement
        const long = is('长内容') || is('高抽屉')
        const content = command
          ? input('placeholder="搜索应用或命令" aria-label="查找命令"') + '<div class="results"></div>'
          : danger
            ? '<p>' +
              esc(opts.value ?? 'sunset-run') +
              ' 将停止访问。' +
              (is('可恢复') ? '后续可以恢复。' : '此操作不可恢复。') +
              '</p>' +
              gate(c)
            : key === 'modal'
              ? field('应用名称', 'value="' + esc(opts.value ?? '日落跑道') + '"')
              : ['已上线', '检查中', '失败']
                  .map(
                    (s, i) =>
                      '<label class="dx-option"><input type="checkbox" ' +
                      (i ? '' : 'checked') +
                      '>' +
                      s +
                      '</label>',
                  )
                  .join('')
        d.innerHTML =
          (key === 'drawer' ? '<div class="handle"></div>' : '') +
          '<header><strong>' +
          esc(titleText) +
          '</strong>' +
          btn('×', 'aria-label="关闭" data-close', 'quiet') +
          '</header><section>' +
          content +
          (long
            ? Array.from({ length: 18 }, (_, i) => '<p>v' + (20 - i) + '　更新预览文件和样式</p>').join('')
            : '') +
          '</section>' +
          (command
            ? ''
            : '<footer>' +
              (is('单按钮') ? '' : btn('取消', 'data-close')) +
              (danger ? '' : primary(is('单按钮') ? '知道了' : '确认', disabled(is('禁用确认')) + ' data-ok')) +
              '</footer>')
        d.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close))
        const f = q('dialog input')
        if (command) {
          const results = q('.results')
          const draw = () => {
            const matched = (opts.items ?? ['打开应用概览', '查看发布记录', '上传网页', '打开应用设置']).filter(
              (t) => t.includes(f.value),
            )
            results.innerHTML = (is('分组') ? note('工作区') : '') + config(matched)
            if (!matched.length) results.innerHTML = note('没有匹配的命令。请换一个关键词。')
            const nodes = [...results.querySelectorAll('button')]
            let index = 0
            const move = (i) => {
              index = i
              nodes.forEach((b, j) => b.classList.toggle('current', i === j))
              nodes[i]?.scrollIntoView({ block: 'nearest' })
            }
            nodes.forEach((b, i) => {
              b.onmouseenter = () => move(i)
              b.onclick = () => {
                close()
                say('已选择「' + matched[i] + '」')
                emit('command', matched[i])
              }
            })
            f.onkeydown = (e) => {
              if (e.isComposing) return
              arrowList(e, nodes, index, move)
              if (e.key === 'Enter') nodes[index]?.click()
            }
            move(0)
          }
          if (is('无结果')) f.value = '不存在'
          f.oninput = draw
          draw()
        } else if (danger) {
          confirmation(c, d, () => {
            if (turn === attempt && d.open) {
              close()
              say('操作已模拟，没有更改真实应用。', 'success')
              emit('confirm', true)
            }
          })
          if (is('加载中')) {
            f.value = opts.value ?? 'sunset-run'
            f.oninput()
            q('[data-go]').click()
          }
        } else {
          q('[data-ok]').onclick = () => {
            const v =
              key === 'modal' ? f.value : c.all('dialog input:checked').map((i) => i.parentNode.textContent)
            close()
            say('已确认 ' + (v.toString() || '全部'))
            emit('confirm', v)
          }
        }
        d.showModal()
        if (command || danger || is('初始焦点')) f.focus()
        const handle = q('.handle')
        if (handle) {
          let start
          handle.onpointerdown = (e) => {
            start = e.clientY
            handle.setPointerCapture(e.pointerId)
          }
          handle.onpointerup = (e) => {
            if (e.clientY - start > 48) close()
          }
        }
      }
      opener.onclick = open
      if (command)
        listen(document, 'keydown', (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault()
            if (d.open) close()
            else open()
          }
        })
    },
  )
for (const [key, title] of [
  ['menu', '操作菜单'],
  ['context-menu', '右键菜单'],
  ['dots-menu', '更多菜单'],
  ['split-button', '分裂按钮'],
]) {
  define(
    key,
    title,
    '默认 部分禁用 锁定 禁用 右对齐',
    key === 'context-menu'
      ? '右击、点击或按 Shift + F10 打开。方向键跳过禁用项，Esc 返回。'
      : '展开后试试方向键、Home、End、Esc 和点击外部。禁用项不执行。',
    (c) => {
      const { html, q, all, listen, is, emit, say } = c
      const split = key === 'split-button',
        labels =
          c.opts.items ?? (split ? ['发布新版', '保存草稿', '仅预览'] : ['打开预览', '复制设置', '查看记录'])
      const off = disabled(is('禁用'))
      html(
        '<div class="dx-menu ' +
          (is('右对齐') ? 'right' : '') +
          '">' +
          (split ? primary(esc(labels[0]), off) : '') +
          btn(
            split ? '⌄' : key === 'dots-menu' ? '•••' : key === 'context-menu' ? '右击「日落跑道」' : '操作　⌄',
            off + ' aria-label="' + title + '" aria-haspopup="menu" aria-expanded="false"',
          ) +
          '<div role="menu" class="dx-list" hidden>' +
          labels
            .map((s, i) =>
              btn(
                esc(s) + (i === 1 && is('锁定') ? ' · 需权限' : ''),
                'role="menuitem" tabindex="-1" ' + disabled(i === 1 && (is('部分禁用') || is('锁定'))),
              ),
            )
            .join('') +
          '</div></div>',
      )
      const b = q('[aria-haspopup]'),
        box = q('[role=menu]'),
        a = all('[role=menuitem]:enabled')
      const hide = (focus = false) => {
        box.hidden = true
        box.style.left = ''
        box.style.top = ''
        b.ariaExpanded = 'false'
        if (focus) b.focus()
      }
      const show = (end = false) => {
        if (b.disabled) return
        box.hidden = false
        b.ariaExpanded = 'true'
        a.at(end ? -1 : 0)?.focus()
      }
      const select = (t) => {
        hide(true)
        if (split) q('button').textContent = t
        say('已选择「' + t + '」')
        emit('select', t)
      }
      b.onclick = () => (box.hidden ? show() : hide())
      if (split) q('button').onclick = (e) => select(e.currentTarget.textContent)
      if (key === 'context-menu')
        b.oncontextmenu = (e) => {
          e.preventDefault()
          show()
          if (e.clientX || e.clientY) {
            const rect = box.parentNode.getBoundingClientRect()
            box.style.left = Math.max(8, Math.min(e.clientX, innerWidth - box.offsetWidth - 8)) - rect.left + 'px'
            box.style.top = Math.max(8, Math.min(e.clientY, innerHeight - box.offsetHeight - 8)) - rect.top + 'px'
          }
        }
      b.onkeydown = (e) => {
        if (['ArrowDown', 'ArrowUp'].includes(e.key) || (e.key === 'F10' && e.shiftKey)) {
          e.preventDefault()
          show(e.key === 'ArrowUp')
        }
      }
      box.onkeydown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          hide(true)
        } else arrowList(e, a, a.indexOf(document.activeElement), (i) => a[i].focus())
      }
      a.forEach((item) => (item.onclick = () => select(item.textContent)))
      for (const event of ['pointerdown', 'focusin'])
        listen(document, event, (e) => {
          if (!c.el.contains(e.target)) hide()
        })
    },
  )
}
for (const [key, name] of [
  ['tooltip', '工具提示'],
  ['context-card', '悬浮信息卡'],
  ['relative-time-card', '相对时间卡'],
]) {
  define(
    key,
    name,
    '默认 立即显示 下方 长内容',
    '悬停或用 Tab 聚焦，移入卡片保持打开。按 Esc、点击外部或移出关闭。',
    (c) => {
      const { html, q, is, after, listen } = c
      const title = key === 'tooltip' ? '访问检查' : key === 'context-card' ? '日落跑道' : '3 分钟前'
      const time = new Date(Date.now() - 180000)
      const content =
        key === 'tooltip'
          ? '使用访客身份确认网页可以打开。'
          : key === 'context-card'
            ? '日落跑道 · v2 仍在线。'
            : time.toLocaleString('zh-CN') + ' · ' + Intl.DateTimeFormat().resolvedOptions().timeZone
      html(
        '<div class="dx-pop ' +
          (is('下方') ? 'below' : '') +
          '">' +
          btn(esc(c.opts.label ?? title), 'aria-describedby="' + c.id + '"') +
          '<div class="dx-bubble" role="tooltip" id="' +
          c.id +
          '" hidden>' +
          esc(c.opts.text ?? content) +
          (is('长内容') ? ' 本次更新尚未通过检查，当前版本不受影响。' : '') +
          '</div></div>',
      )
      const b = q('button'),
        card = q('.dx-bubble'),
        host = q('.dx-pop')
      let t
      const toggle = (on, delay = 0) => {
        clearTimeout(t)
        if (delay) t = after(() => (card.hidden = !on), delay)
        else card.hidden = !on
      }
      host.onmouseenter = () => toggle(true, is('立即显示') ? 0 : 320)
      host.onmouseleave = () => toggle(false, 160)
      b.onfocus = b.onclick = () => toggle(true)
      b.onblur = () => toggle(false)
      listen(document, 'keydown', (e) => {
        if (e.key === 'Escape') toggle(false)
      })
      listen(document, 'pointerdown', (e) => {
        if (!host.contains(e.target)) toggle(false)
      })
    },
  )
}
define(
  'toast',
  '轻提示',
  '成功 撤销 警告 错误 长消息 常驻',
  '点击触发通知。悬停或键盘聚焦暂停计时，移开后继续。撤销会恢复示例。',
  (c) => {
    const { is, html, q, after, say } = c
    html(btn(is('撤销') ? '归档示例' : '显示通知') + '<div class="dx-toast" role="status" hidden></div>')
    const bar = q('.dx-toast')
    let timer
    const hide = () => {
      clearTimeout(timer)
      bar.hidden = true
    }
    const resume = () => {
      clearTimeout(timer)
      if (!is('常驻') && !is('撤销') && !bar.matches(':hover,:focus-within')) timer = after(hide, 3200)
    }
    q('button').onclick = () => {
      bar.hidden = false
      const msg =
        c.opts.text ??
        (is('错误')
          ? '保存失败，请稍后再试。'
          : is('警告')
            ? '本月用量已达到 80%。'
            : is('长消息')
              ? '检查失败，线上仍为 v2。打开发布记录查看缺失文件。'
              : is('撤销')
                ? '示例已归档。'
                : '设置已保存。')
      bar.innerHTML =
        status(esc(msg), is('错误') ? 'error' : is('警告') ? 'warning' : 'success') +
        (is('撤销') ? btn('撤销', 'data-undo') : '') +
        btn('×', 'aria-label="关闭" data-x', 'quiet')
      q('[data-x]').onclick = hide
      if (is('撤销'))
        q('[data-undo]').onclick = () => {
          hide()
          say('已撤销归档。')
          c.emit('undo', true)
        }
      bar.onfocusin = bar.onmouseenter = () => clearTimeout(timer)
      bar.onmouseleave = bar.onfocusout = () => after(resume, 10)
      resume()
    }
  },
)
