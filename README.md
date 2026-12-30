# DeployPop Website

[官网](https://deploypop.com/) · [线上 Agent 手册](https://deploypop.com/deploy) · [组件与状态索引](design/library/inventory.md) · [维护约定](AGENTS.md)

这里维护中英文官网、用户控制台、同域 Node.js 服务和设计系统。网页作者可以拖放文件，或复制一句话交给自己的 Agent。用户在浏览器确认后才上传，验收通过后获得分享链接。

## 从干净检出启动

使用 Node.js 20 以上、npm 和 Info-ZIP 的 `zip`。以下命令在 macOS 或 Linux 仓库根目录运行。浏览器测试还需要本机 Chrome。

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

打开终端输出的本机地址。这个预览只提供首页和 `/deploy`。也可以直接打开 `dist/DeployPop-Website.html`。复制真实发布指令交给 Agent 仍可触发正式流程，演示时选择“只检查文件”。

联调时先在 [server](https://github.com/deploypop/server) 启动 `make dev`，再在本仓库运行 `npm run dev`。本地服务默认监听 `127.0.0.1:4176`，只访问回环 API。开发邮箱由临时环境提供。不要使用生产凭据。

## 按任务找源码

| 任务 | 入口 |
| --- | --- |
| 首页、拖放、分享和我的应用 | [web](web/) · [控制台逻辑](web/manage.js) |
| 浏览器会话、文件检查、管理接口、首页验收 | [bridge](bridge/) · [前后端边界](docs/architecture.md) |
| 修改发布指令、升级工具版本 | [手册源文件](bridge/deploy.md) · [流程和验证](docs/agent.md) |
| 修改设计规范或组件 | [设计系统](design/README.md) · [组件库](design/library/README.md) |
| 浏览器、服务与打包测试 | [tests](tests/) · [验证与发布](docs/release.md) |
| 域名与入口 | [边缘配置示例](edge/) · [签名约束](https://github.com/deploypop/server/blob/main/deploy/platform/managed.md#ingress-change) |

`npm run check` 构建官网和交互手册并运行本地回归。`npm run build:design` 单独生成 `dist/DeployPop-Design-System-v0.3.html`。生成的 HTML 与测试截图保存在 `dist/`，不提交。

[官网独立发布](docs/release.md#官网独立发布)使用 Python 3.10+ 和平台签名发布器。只需检出本仓库。提交不会自动上线。现有安装需先升级管理端。`npm run check` 也需要 Python 3.10+。

## 许可

自有代码使用 [MIT](LICENSE)。字体、二维码库、品牌和示例图片的适用范围见[素材与第三方声明](NOTICE.md)。`package.json` 中的 `private` 用于阻止误发 npm 包。
