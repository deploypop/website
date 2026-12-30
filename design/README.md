# DeployPop 设计系统

当前开发使用 [v0.3 公共库](library/README.md) 和 [v0.2 语义变量与交互基线](spec/README.md)。组件索引含 [79 项、356 个预设](library/inventory.md)。在仓库根目录运行 `npm run build:design`，打开 `dist/DeployPop-Design-System-v0.3.html`，可搜索组件、切换预设、操作表单并查看深浅主题。

| 目录 | 维护范围 |
| --- | --- |
| [spec](spec/) | 语义变量、基础控件、排版与通用行为 |
| [library](library/) | 交互手册、组件源码、生成的独立样式与脚本、状态索引 |
| [homepage](homepage/) | 首页交互评审稿 |
| [journey](journey/) | 注册、上传、管理与设置的离线演练 |
| [console](console/) | 早期控制台与复用的图表、排版辅助代码 |
| [fixtures](fixtures/) | 隔离示例 |

评审稿和演练数据只供本地测试。实际用户界面在 [web](../web/) 中。`npm run build:prototypes` 生成评审稿，`npm run test:design` 同时检查组件交互、独立挂载和原型回归。需要重新录制示例时才使用 `design/library/capture.mjs` 与 ffmpeg。

库源文件变更后运行构建并提交同步更新的 `deploypop-ui.css`、`deploypop-ui.js` 和 `inventory.md`。仓库内的预览图是设计基线，自动测试的截图另存于 `dist/`。
