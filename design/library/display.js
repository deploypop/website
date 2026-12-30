for (const [key, title, states] of [
  ['avatar', '头像', '单人 组合 重叠 大号 占位'],
  ['badge', '徽标', '默认 成功 警告 错误 图标 大号'],
  ['pill', '圆角标签', '默认 可移除 已选择 禁用'],
  ['status-dot', '状态点', '在线 检查中 失败 离线'],
  ['note', '内联提示', '默认 成功 警告 错误 含操作 禁用'],
  ['banner', '通栏公告', '默认 长文案 带操作'],
  ['project-banner', '应用公告', '默认 成功 警告 错误'],
  ['error-card', '错误卡片', '默认 详情 重试失败'],
  ['empty-state', '空状态', '首次使用 筛选为空 只读'],
]) {
  define(
    key,
    title,
    states,
    key === 'avatar'
      ? '切换数量与尺寸，聚焦或悬停头像查看全名。'
      : key === 'error-card'
        ? '展开详情，再尝试重新检查。失败时继续保留错误上下文。'
        : '切换预设比较图形、文字和操作。没有交互的标记始终保留文字说明。',
    (c) => {
      const { html, is, q, click, say, emit, opts } = c
      const tone =
        is('失败') || is('错误')
          ? 'error'
          : is('警告') || is('检查中')
            ? 'warning'
            : is('在线') || is('成功')
              ? 'success'
              : ''
      const word = esc(
        opts.text ??
          (tone === 'success'
            ? '已上线'
            : tone === 'error'
              ? '检查失败'
              : tone === 'warning'
                ? '需留意'
                : '预览版'),
      )
      if (key === 'avatar') {
        const group = is('组合') || is('重叠')
        const people = opts.items ?? ['林一', '周苗', '陈安', '李晓']
        html(
          '<div class="dx-row ' +
            (is('重叠') ? 'overlap' : '') +
            '">' +
            people
              .slice(0, group ? 4 : 1)
              .map((t, i) =>
                btn(
                  is('占位') ? '?' : esc([...t][0]),
                  'style="--i:' +
                    i +
                    ';--w:' +
                    (is('大号') ? 64 : 40) +
                    'px" title="' +
                    esc(t) +
                    '" aria-label="' +
                    esc(t) +
                    '"',
                ),
              )
              .join('') +
            '</div>',
        )
        c.all('button').forEach((b) => (b.onclick = b.onfocus = b.onmouseenter = () => say(b.title)))
      } else if (key === 'badge' || key === 'status-dot') {
        const dot = key === 'status-dot'
        html(
          '<span class="dx-badge ' +
            (dot ? 'dot' : '') +
            '" style="--tone:var(--dp-' +
            (tone || (dot && is('离线') ? 'muted' : 'link')) +
            ');font-size:' +
            (is('大号') ? 16 : 13) +
            'px">' +
            (dot
              ? '● ' + esc(opts.text ?? ['在线', '检查中', '失败', '离线'][c.index])
              : (is('图标') ? '✓ ' : '') + word) +
            '</span>',
        )
      } else if (key === 'pill') {
        html(
          row(
            c.items
              .slice(0, 3)
              .map((s, i) =>
                btn(
                  esc(s) + (is('可移除') ? ' ×' : ''),
                  'aria-pressed="' + (is('已选择') && i === 0) + '" ' + disabled(is('禁用')),
                ),
              )
              .join(''),
          ),
        )
        click('button', (b) => {
          if (is('可移除')) {
            b.remove()
            say('已移除标签。')
          } else {
            b.ariaPressed = String(b.ariaPressed !== 'true')
            say(b.ariaPressed === 'true' ? '已选择' : '已取消')
          }
          emit('change', b.textContent)
        })
      } else if (key === 'empty-state') {
        html(
          '<div class="dp-panel dx-stack"><strong>' +
            (is('筛选为空') ? '没有匹配结果' : '还没有应用') +
            '</strong>' +
            note(
              is('只读')
                ? '联系管理员申请发布权限。'
                : is('筛选为空')
                  ? '换个关键词，或清空条件。'
                  : '从一份网页文件开始。',
            ) +
            (is('只读') ? '' : primary(is('筛选为空') ? '清空条件' : '体验新建')) +
            '</div>',
        )
        if (q('button'))
          click('button', () => {
            html(stack('<b>日落跑道</b>' + note('示例应用')))
            emit('create', true)
          })
      } else if (key === 'error-card') {
        html(
          '<div class="dp-panel dx-stack">' +
            status('没有找到网页首页', 'error') +
            '<details ' +
            (is('详情') ? 'open' : '') +
            '><summary>查看详情</summary>请在 ZIP 根目录放入 index.html。</details>' +
            btn('重新检查') +
            '</div>',
        )
        click('button', (b) => {
          spin(b, true)
          c.after(() => {
            spin(b, false)
            if (is('重试失败')) say('仍然缺少首页，请检查文件。', 'error')
            else html(status('模拟检查已通过。', 'success'))
            emit('retry', true)
          })
        })
      } else {
        const text =
          opts.text ??
          (is('长文案')
            ? '网页已经可以使用。需要更新图片、字体或样式时，选择包含所有资源的文件夹重新发布。'
            : tone === 'success'
              ? '新版已上线。'
              : tone === 'error'
                ? '新版失败，上一版仍在线。'
                : tone === 'warning'
                  ? '本月额度即将用完。'
                  : '现在可以在发布前检查移动端布局。')
        const dismiss = key !== 'note',
          action = is('含操作') || is('带操作') || is('禁用')
        html(
          '<div class="dx-notice">' +
            status(esc(text), tone) +
            (action ? btn('查看说明', 'data-more ' + disabled(is('禁用'))) : '') +
            (dismiss ? btn('×', 'aria-label="关闭" data-x', 'quiet') : '') +
            '</div>',
        )
        click('[data-x]', () => {
          html(btn('恢复公告'))
          say()
          q('button').onclick = () => registry.get(key).render(c)
          emit('dismiss', true)
        })
        click('[data-more]', () => say('打开作者预览，然后在顶栏切换手机宽度。'))
      }
    },
  )
}
for (const [key, title] of [
  ['spinner', '旋转指示器'],
  ['loading-dots', '加载点'],
  ['skeleton', '骨架屏'],
]) {
  define(
    key,
    title,
    key === 'skeleton' ? '列表 方形 圆形 按钮 静止 完成' : '默认 小号 大号 带文字 完成',
    '点击切换加载与完成。减少动态效果时保留可读文字，骨架占用与最终内容相同的空间。',
    (c) => {
      const { html, q, is } = c
      let pending = !is('完成')
      html(stack('<div class="dx-load" role="status"></div>' + btn('切换状态')))
      function draw() {
        const box = q('.dx-load')
        box.setAttribute('aria-busy', String(pending))
        if (key === 'skeleton') {
          box.innerHTML =
            '<div class="dx-placeholder ' +
            (is('方形') ? 'square' : is('圆形') ? 'circle' : is('按钮') ? 'button' : '') +
            '" aria-label="' +
            (pending ? '加载中' : '加载完成') +
            '">' +
            (is('方形') || is('圆形')
              ? '<span>日</span>'
              : is('按钮')
                ? '<span>保存</span>'
                : '<span>日落跑道</span><span>上次发布于三分钟前</span>') +
            '</div>'
          c.all('.dx-placeholder span').forEach((s) => {
            if (pending) {
              s.className = 'dp-skeleton'
              s.setAttribute('aria-hidden', 'true')
              if (is('静止')) s.style.animation = 'none'
            }
          })
        } else
          box.innerHTML = pending
            ? row(
                '<i class="' +
                  key +
                  '" style="font-size:' +
                  (is('大号') ? 32 : is('小号') ? 13 : 19) +
                  'px"></i>' +
                  note(is('带文字') ? '正在检查网页访问情况…' : '加载中'),
              )
            : status('加载完成', 'success')
        q('button').textContent = pending ? '完成加载' : '重新加载'
      }
      q('button').onclick = () => {
        pending = !pending
        draw()
      }
      draw()
    },
  )
}
define('entity', '应用条目', '单项 列表 可选择 填充 骨架', '打开条目查看版本，或勾选多个应用。', (c) => {
  c.html(
    stack(
      c.items
        .slice(0, c.is('列表') || c.is('可选择') ? 4 : 1)
        .map(
          (s, i) =>
            '<div class="dx-field ' +
            (c.is('填充') ? 'dp-panel' : '') +
            '">' +
            (c.is('可选择') ? input('type="checkbox" aria-label="选择 ' + esc(s) + '"') : '') +
            btn(esc(s) + '　→', '', 'quiet') +
            status(i % 2 ? '离线' : '在线', i % 2 ? '' : 'success') +
            '</div>',
        )
        .join(''),
    ),
  )
  if (c.is('骨架')) {
    c.el.classList.add('dp-skeleton')
    c.el.inert = true
    c.after(() => {
      c.el.inert = false
      c.el.classList.remove('dp-skeleton')
    }, 1800)
  }
  c.click('button', (b, i) => {
    c.say(c.items[i] + ' · v' + (i + 1))
    c.emit('select', i)
  })
  c.on('input', 'change', () => c.say('已选 ' + c.all(':checked').length + ' 项'))
})
for (const [key, title] of [
  ['collapse', '折叠面板'],
  ['show-more', '展开更多'],
]) {
  define(key, title, '默认 展开 多项 无边框', '点击标题或按回车、空格展开和收起。多项允许同时查看。', (c) => {
    c.html(
      stack(
        (c.opts.items ?? ['发布说明', '访问范围', '版本记录'])
          .slice(0, c.is('多项') ? 3 : 1)
          .map(
            (t, i) =>
              '<details ' +
              (c.is('展开') ? 'open ' : '') +
              (c.is('无边框') ? '' : 'class="dp-panel"') +
              '><summary>' +
              esc(t) +
              '</summary><p>' +
              esc(
                c.opts.text ??
                  [
                    '已修复图片的大小写路径，重新检查首页后再分享。',
                    '拿到公开链接的人都能访问。',
                    'v2 已上线，v1 可在记录中查看。',
                  ][i] ??
                  '',
              ) +
              '</p></details>',
          )
          .join(''),
      ),
    )
    c.on('details', 'toggle', (d, i) => {
      if (key === 'show-more') d.querySelector('summary').textContent = d.open ? '收起' : '展开更多'
      c.emit('expand', d.open)
    })
    if (key === 'show-more')
      c.all('summary').forEach((s, i) => (s.textContent = c.is('展开') ? '收起' : '展开更多 ' + (i + 1)))
  })
}
define(
  'breadcrumbs',
  '面包屑',
  '默认 禁用上级 多层',
  '点上级返回，当前位置不可点击。选择后可重新进入示例。',
  (c) => {
    const path =
      c.opts.items ??
      (c.is('多层') ? ['工作区', '我的应用', '日落跑道', '发布', 'v3'] : ['我的应用', '日落跑道', '概览'])
    function draw(n) {
      c.html(
        row(
          path
            .slice(0, n)
            .map((s, i) =>
              i === n - 1
                ? '<strong aria-current="page">' + esc(s) + '</strong>'
                : btn(esc(s), disabled(c.is('禁用上级')), 'quiet'),
            )
            .join(' / '),
        ) + (n < path.length ? btn('回到最后一级', 'data-last') : ''),
      )
      c.click('button', (b, i) => {
        draw(b.hasAttribute('data-last') ? path.length : i + 1)
        c.emit('navigate', i)
      })
    }
    draw(path.length)
  },
)
for (const [key, title] of [
  ['description', '描述列表'],
  ['middle-truncate', '中间省略'],
]) {
  define(
    key,
    title,
    '默认 右对齐 长文本 窄容器',
    '调节可用宽度，查看长地址的头尾。焦点进入或点击可展开全文。',
    (c) => {
      const v = String(
        c.opts.value ??
          (c.is('长文本')
            ? 'sunset-run-2026-production-website-very-long-version.apps.deploypop.example'
            : address),
      )
      c.html(
        stack(
          (key === 'description' ? note('分享网址') : '') +
            btn('', 'aria-expanded="false" title="' + esc(v) + '"') +
            '<input type="range" aria-label="容器宽度" min="120" max="400" value="' +
            (c.is('窄容器') ? 140 : 280) +
            '">',
        ),
      )
      const b = c.q('button'),
        f = c.q('input')
      const draw = () => {
        const count = Math.max(8, Math.floor((f.value - 26) / 8))
        b.style.width = f.value + 'px'
        b.style.justifyContent = c.is('右对齐') ? 'end' : 'start'
        b.textContent =
          b.ariaExpanded === 'true' || b.matches(':focus-visible') || v.length <= count
            ? v
            : v.slice(0, Math.floor(count / 2)) + '…' + v.slice(-Math.floor(count / 2))
      }
      b.onclick = () => {
        b.ariaExpanded = String(b.ariaExpanded !== 'true')
        draw()
      }
      b.onfocus = b.onblur = f.oninput = draw
      draw()
    },
  )
}
define('separator', '分隔线', '水平 垂直 内嵌', '切换方向并检查分组边界。分隔线不占用键盘焦点。', (c) => {
  const v = c.is('垂直')
  c.html(
    (v ? row : stack)(
      note('发布信息') +
        '<div role="separator" aria-orientation="' +
        (v ? 'vertical' : 'horizontal') +
        '" style="background:var(--dp-stroke);' +
        (v ? 'height:32px;width:1px' : 'height:1px;' + (c.is('内嵌') ? 'margin:0 20px' : '')) +
        '"></div>' +
        note('版本历史'),
    ),
  )
})
define('grid', '网格', '基础 虚线 十字 合并单元', '调节列数，检查线条与跨列排列。', (c) => {
  c.html(
    stack(
      '<div class="dx-grid ' +
        (c.is('虚线') ? 'dash' : c.is('十字') ? 'cross' : '') +
        '">' +
        Array.from({ length: 8 }, (_, i) => '<span>0' + (i + 1) + '</span>').join('') +
        '</div><label>列数<input type="range" min="2" max="6" value="3"></label>',
    ),
  )
  if (c.is('合并单元')) c.q('span').style.gridColumn = 'span 2'
  const f = c.q('input')
  f.oninput = () => {
    c.q('.dx-grid').style.gridTemplateColumns = 'repeat(' + f.value + ',1fr)'
    c.say(f.value + ' 列')
  }
  f.oninput()
})
define('scroller', '滚动区域', '水平 垂直 双向', '直接滚动或点击两端按钮。到达边缘后对应按钮禁用。', (c) => {
  const v = c.is('垂直')
  c.html(
    stack(
      '<div class="dx-scroll" tabindex="0" role="region" aria-label="发布记录"><div style="' +
        (v ? '' : c.is('双向') ? 'width:720px' : 'display:flex;width:max-content') +
        '">' +
        Array.from({ length: 12 }, (_, i) => '<div class="dp-panel">版本 ' + (i + 1) + '　日落跑道</div>').join(
          '',
        ) +
        '</div></div>' +
        row(btn('向前') + btn('向后')),
    ),
  )
  const s = c.q('.dx-scroll'),
    [a, b] = c.all('button')
  const sync = () => {
    a.disabled = (v ? s.scrollTop : s.scrollLeft) < 1
    b.disabled = v
      ? s.scrollHeight - s.clientHeight - s.scrollTop < 2
      : s.scrollWidth - s.clientWidth - s.scrollLeft < 2
  }
  c.click('button', (_, i) => s.scrollBy({ [v ? 'top' : 'left']: i ? 140 : -140 }))
  s.onscroll = sync
  sync()
  const observer = new ResizeObserver(sync)
  observer.observe(s)
  c.signal.addEventListener('abort', () => observer.disconnect())
})
define(
  'feedback',
  '反馈',
  '弹出 内联 提交失败',
  '选择评价并填写意见。提交只展示本地反馈，不会发给任何人。',
  (c) => {
    c.html(
      (c.is('内联') ? '' : btn('反馈', 'aria-expanded="false"')) +
        '<div class="dx-stack" ' +
        (c.is('内联') ? '' : 'hidden') +
        '>' +
        row(config(['满意', '一般', '不满意'])) +
        '<textarea aria-label="反馈内容" class="dp-input" placeholder="哪里还需要改进？"></textarea>' +
        primary('模拟提交', 'disabled') +
        '</div>',
    )
    const panel = c.q('.dx-stack'),
      b = c.q('[data-variant=primary]')
    if (c.q('[aria-expanded]'))
      c.q('button').onclick = (e) => {
        panel.hidden = !panel.hidden
        e.target.ariaExpanded = String(!panel.hidden)
      }
    c.click('[data-i]', (n) => {
      c.all('[data-i]').forEach((a) => (a.ariaPressed = String(a === n)))
      b.disabled = false
    })
    b.onclick = () => {
      spin(b, true)
      c.after(() => {
        spin(b, false)
        if (c.is('提交失败')) c.say('提交失败，内容已保留。', 'error')
        else {
          c.emit('submit', c.q('textarea').value)
          c.html(status('已记录本次演示反馈。', 'success'))
        }
      })
    }
  },
)
