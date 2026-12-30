# DeployPop 公共组件库 v0.3

2026 年 12 月 30 日 · 前端开发基线 · [交互式设计规范](../../dist/DeployPop-Design-System-v0.3.html) · [组件与状态索引](inventory.md) · [桌面](library-1280.jpg) · [手机](library-390.jpg)

按 [Geist Components 目录](https://vercel.com/geist/introduction)逐项检查 76 个入口。保留 Pill 作为独立的可移除标签示例，其参考页归到 Badge。另加文件拖放、邮箱验证码、访问趋势图。手册共 79 项、356 个预设。数量按目录名称和本地可选预设统计，不计鼠标悬停、键盘聚焦和运行时输入组合。

沿用 [v0.2 基线](../spec/README.md)，使用原生 HTML、CSS 和 JavaScript 自行实现。对照范围为组件用途、主要变体和交互。官方 React API、品牌资源、全部属性组合没有移植。下表列出部分差异，全部预设见索引。

## 手册用法

- 按 `/` 搜索中文、英文或组件标识。例如输入「危险」或 `Combobox`，回车打开首项。手机点左上角目录。选择状态会更新当前网址片段，便于复现。例子有 [表格长列表](../../dist/DeployPop-Design-System-v0.3.html#table/4) 和 [危险操作失败](../../dist/DeployPop-Design-System-v0.3.html#destructive-action-modal/4)。
- 切换「状态与变体」，直接操作中间的控件。下方会显示交互状态及元素尺寸。静态标记通过预设比较。重置回到首个预设。用法页可复制接入示例。复制按钮会在用户点击时使用系统剪贴板，权限不足时提供手动选择。
- 右上角切换深浅色。「窄屏」限制示例容器宽度，系统断点、抽屉形态和触摸行为仍由真实视口决定。在小窗口或手机检查这些行为。设计基础和发布确认沿用原手册内容。
- 数据来自本地。不会登录、发邮件、绑定域名、删除应用或发布文件。官方文档链接需要联网，其他演示可离线操作。

| 建议试用 | 观察点 |
| --- | --- |
| [命令面板](../../dist/DeployPop-Design-System-v0.3.html#command-menu) | 按 ⌘ K 或 Ctrl K，在此示例搜索命令。方向键选择，回车确认，Esc 关闭。其他组件页的相同快捷键用于查找组件。参考 [Command Menu](https://vercel.com/geist/command-menu)。 |
| [多选框](../../dist/DeployPop-Design-System-v0.3.html#multi-select) | 按方向键、回车选择多项。空输入时退格移除末项。切换加载或无结果。参考 [Multi Select](https://vercel.com/geist/multi-select)。 |
| [危险操作](../../dist/DeployPop-Design-System-v0.3.html#destructive-action-modal) | 试大小写不同的名称，再填入 sunset-run。模拟请求失败后输入保留，取消后焦点回到触发按钮。参考 [Destructive Action Modal](https://vercel.com/geist/destructive-action-modal)。 |
| [分段选择](../../dist/DeployPop-Design-System-v0.3.html#switch) 与 [开关](../../dist/DeployPop-Design-System-v0.3.html#toggle/4) | 互斥视图和立即生效的设置各自独立。后者支持模拟保存失败后回退。参考 [Switch](https://vercel.com/geist/switch) 与 [Toggle](https://vercel.com/geist/toggle)。 |
| [表格](../../dist/DeployPop-Design-System-v0.3.html#table/4) | 排序后保持行选择，跨页保留已选项。长列表采用分页，未实现 [Table](https://vercel.com/geist/table) 的虚拟滚动。 |
| [文件拖放](../../dist/DeployPop-Design-System-v0.3.html#file-drop)、[验证码](../../dist/DeployPop-Design-System-v0.3.html#otp)、[访问趋势](../../dist/DeployPop-Design-System-v0.3.html#chart) | 试取消读取、过期重发、旧码失效、切换指标及方向键查看每日数据。文件控件只检查名称、扩展名和大小。 |

## 在独立页面使用

只需本目录构建出的 [deploypop-ui.css](deploypop-ui.css) 和 [deploypop-ui.js](deploypop-ui.js)。手册另行打包了本地字体与许可，独立样式包使用宿主字体设置和系统回退。示例在同一个页面可以共存。组件的挂载节点仅用于该组件，挂载会替换节点内的内容。

```html
<link rel="stylesheet" href="deploypop-ui.css">
<section class="dp-ui" data-theme="light">
  <div id="project"></div>
  <div id="save"></div>
</section>
<script src="deploypop-ui.js"></script>
<script>
  let name = '日落跑道'
  const input = DeployPopUI.mount(document.querySelector('#project'), 'input', {
    label: '应用名称',
    value: name,
    onAction(action, value) {
      if (action === 'change') name = value
    }
  })
  const save = DeployPopUI.mount(document.querySelector('#save'), 'button', {
    label: '保存到本页',
    size: 'form',
    async run() {
      if (!name.trim()) throw Error('empty')
      document.title = name.trim()
    }
  })
  // 页面卸载时分别调用 input.destroy() 和 save.destroy()
</script>
```

- `DeployPopUI.catalog` 返回 key、name、states 和 hint。用 `state` 指定预设名称或从 0 开始的序号。更新示例可在同一个节点重新挂载。销毁会清理受控计时器、全局监听、弹窗和媒体。
- 组件选项按用途提供。比如按钮支持 label、size、run 和 compare，输入框支持 label 和 value，选择器可传字符串数组 items。表格的 items 只表示名称，访问量仍为演示值。onAction(action, value) 接收动作与值。不要将字段内容、验证码或文件信息写入日志。
- 库包含演示数据和本地状态逻辑。示例中的校验、加载、确认和成功提示不代表服务端结论。正式接入前需要替换这部分逻辑，接入权限、错误、撤销及真实可访问性检查。文件处理继续用 [官网的文件检查](../../bridge/files.mjs)。地址搜索仅使用本地条目，过滤没有连接 AI 服务。视频由 [capture.mjs](capture.mjs) 从项目自有的 [日落跑道](../../web/sample-run/index.html) 录制，无声。
- 扩展组件时改 [核心](core.js)、[表单](forms.js)、[弹层](overlays.js)、[数据](data.js)、[展示](display.js)、[工具](tools.js) 与 [样式](library.css)。目录来自 [groups.json](groups.json)，官方对照名称来自 [geist.json](geist.json)。构建会检查对照项遗漏和重复分组。请勿手改生成的 HTML、CSS、JS 或索引。

## 构建和验证

在本目录运行。构建使用 Node.js，测试复用 仓库根目录的 playwright-core 与本机 Chrome。只有更新视频素材才需要运行 capture.mjs 和安装 ffmpeg。

```sh
node build.mjs
node audit.mjs
node test.mjs
node standalone.mjs
```

- **已就绪**　单文件手册、两份独立静态资源、对照索引和测试脚本。官网、控制台和 v0.2 交付文件均保留。
- **本地已验证**　audit 在 320、390、860、1280 px 逐个渲染 356 个预设并检查页面和容器横向溢出。test 为每个组件至少验证一条交互或状态切换，另测导航、搜索、主题、设计基础与发布确认入口。standalone 在独立的临时 HTML 中逐个挂载和销毁 79 项，测试两个组件共存，并重复操作两类预览外框各五次。
- **待验证**　没有逐一穷举状态组合。自动检查未覆盖真实剪贴板授权、屏幕阅读器、跨浏览器兼容、真机手势或生产接口。手册为中文，组件名可中英文搜索。未发布到公网。
