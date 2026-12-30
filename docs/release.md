# 构建、验收和发布

## 开发验证

在仓库根目录执行。`npm run check` 只做本地构建、单元测试和浏览器回归。清空继承的生产配置，使用本机 Chrome 和合成测试数据。

| 命令 | 验收 |
| --- | --- |
| `npm run build` | 生成离线 HTML 和 `dist/site/`。可用 `DEPLOYPOP_WEB_OUT` 另选专用空目录 |
| `npm test` | 文件检查、修复、会话、管理接口、手册、隔离检查和服务打包 |
| `npm run test:web` | 先构建。检查手机、桌面、中英文、主题、选择文件、分享、失败与恢复 |
| `npm run build:design && npm run build:prototypes && npm run test:design` | 组件库状态、独立挂载、交互规范、首页和控制台评审稿 |
| `npm run test:agent` | 从 npm 临时安装固定版本 CLI，使用模拟 API 与浏览器流程，检查取消、超时、文件变更和验收失败 |
| `npm run test:edge` | 使用 Caddy、Chrome 和临时证书验证同源路由。可用 `CADDY` 指向本机可执行文件。`DEPLOYPOP_SERVER_SOURCE` 选填，用于额外的 Go 构建演练 |
| `npm run test:live` | 只读访问根域，检查中英文复制内容、手册与本地源码一致。原域名用 `node tests/live-homepage-test.mjs https://hello.apps.deploypop.com` |

## 打包

```sh
npm run build
npm run package -- dist/service
python3 scripts/archive.py dist/website.zip
```

目录和归档分别从源码生成，都要求目标尚不存在。不要将根目录、`dist/` 或整个仓库打包。`scripts/package-service.mjs` 仅复制运行模块、生产静态资源与 `public/deploy.md`，并生成运行时 package 文件。`start.mjs` 从包内读取资源，正式服务需设置 `DEPLOYPOP_WEB_ORIGIN` 和提供隔离检查器。`/deploy` 支持 GET、HEAD，写入返回 405。手册的文件路径不直接公开。

## 官网独立发布

适用范围是官网前端、同域 Node 服务和 `/deploy`。仓库提交不触发发布。管理机需先按 [Server 发布说明](https://github.com/deploypop/server/blob/main/deploy/platform/managed.md#website-only) 安装支持官网单独切换的版本。平台 API、数据库迁移、入口配置和其他角色各自另行审核。旧发布器不支持时停止，不自动转为全平台升级。

```text
website 检出 → website.zip → 只构建官网镜像 → 对比父版本 → 离线签名
                                                          ↓
原版本 ← 失败恢复 ← 双域名验收 ← 只替换官网容器 ← 回环端口预览
```

### 隔离演练

`npm run test:release` 在本地检查客户端的输入和审核约束。可选配套测试需要支持 Ed25519 的 OpenSSL 3 与同一开发者审核过的 server 源码。运行 `DEPLOYPOP_SERVER_SOURCE=/path/to/server npm run test:release`。测试用临时密钥、真实压缩包和回环 Node 服务，模拟 SSH、镜像构建和容器切换。只在该联调测试中需要第二个仓库。

### 管理员操作

以下命令需要明确上线授权。用可信的干净检出运行 `npm ci --ignore-scripts` 和 `npm run check`，确认测试后工作区无变化。核对维护窗口和回退版本。用 Python 3.10+、OpenSSH、Node.js 20+。将 `DEPLOYPOP_OPERATOR_SSH_CONFIG` 指向仓库外本人所有的 0600 绝对路径。别名 `deploypop-release` 应固定管理机、独立身份和已核对的主机公钥。发布程序禁止转发。检查会访问实际入口及邮件传输端。

```sh
npm run release -- check
npm run release -- prepare web-001 "$HOME/review-web-001"
```

每次使用新版本名和不存在的审核目录。保存 `check` 返回的版本名作为回退目标。`prepare` 只上传 `website.zip`。客户端对比新旧清单，校验父版本、构建器、七个角色、迁移记录、官网源码包、首页和手册摘要。在独立审核环境对照可信记录检查 `parent.json`、`candidate.json`、当前配置摘要（包括另行批准的入口变更）、镜像、恢复路径和回执。只对审核过的原始字节签名。签名私钥始终留在离线环境。

```sh
# 在离线审批机的审核目录执行
openssl pkeyutl -sign -rawin -inkey "$OFFLINE_KEY" -in candidate.json -out candidate.sig
```

仅将 64 字节签名传回管理员。以下操作分开执行，先确认预览回执与已签清单摘要一致，再执行实际切换。

```sh
npm run release -- verify web-001 "$HOME/review-web-001/candidate.sig"
npm run release -- deploy web-001
npm run release -- check
```

预览使用临时端口。切换会再次预览，然后替换官网容器，可能短暂断开，用户可能需要重新登录。核对两个域名的证书、首页、手册、匿名访问及平台健康回执。切换后的检查失败时会尝试自动恢复旧官网。超时或断线先查状态，勿重复切换。

- 已成功切换且需要回退时，用 `npm run release -- rollback 上一版本名`，参数替换为之前记录的直接父版本。只能退回同一平台和迁移历史的上版。
- 确认存在未完成的官网切换时，用 `npm run release -- recover`，只恢复已签的原官网。恢复失败时保留现场排查，禁止改签旧包或改用全平台重启。完成后重新运行 `check`。

## 已验证范围

2026 年 12 月 30 日，官网与手册在两个域名上线。原域名复制指令后，使用已有 Skill，经浏览器人工确认发布示例，匿名桌面和手机浏览器通过配速交互检查。根域验证了复制内容、手册和预检。首次账号在另一款客户端完整发布仍需另行验证。仓库迁移本身不触发线上切换。

同日新增官网专用发布流程。签名、预览、切换、失败恢复和回退已做隔离验证。当日未做真实容器切换。

2026 年 12 月 31 日，生产管理机已启用官网独立发布。首次切换修复了打开「我的应用」时短暂出现登录表单的问题。回环预览、两个公网域名的首页、未登录状态和手册均已验证。其他七个角色与迁移历史保持不变。已登录设备的慢网、重开和重试在隔离环境验证。生产回退尚未演练。
