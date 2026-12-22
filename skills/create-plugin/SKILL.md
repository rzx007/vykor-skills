---
name: create-plugin
description: 适用于为 BobanNomi 制作可安装插件，包括会话工具、MCP、技能、自动触发、工具结果页，以及工作台固定位置的页面、按钮或外观。
---

# 开发 BobanNomi 插件

把用户需要的能力做成可单独安装的 Native Plugin。交付真实文件、验证结果和使用方法，不只是目录示意。此 Skill 独立分发，不要求用户拥有 BobanNomi 源码。

## 先决定交付什么

- 用户主要在 Nomi 会话里让助手执行操作，或在会话侧栏查看与确认结果，推荐插件。例如，在聊天中查任务、选中一条并让助手更新它。插件可以调用已有业务 API，工具也可以独立提供。
- 用户明确要放在工作台浮窗里使用的小游戏、计数器或小工具，选普通 `shell.floating` 槽位。先做一个能握手、写入和重读状态的[最小浮窗](references/desktop-slots.md#可存档的全局浮窗)，跑通后再加业务。没有调用工具的需求时，只声明 `desktop:render`。
- 用户要在一个独立界面里完成主要工作，例如打开自己的 Vue 看板并在页面里管理任务，推荐 `develop-nomi-app`。如果该技能已安装，转入它的应用接入流程。两种入口都需要时，先确认主要入口，再复用同一个业务服务。
- 只有可复用的提示词或操作说明：一个普通 Skill 就够了；用户明确要求插件包时，再加 Native manifest。
- 需要让助手或页面调用后台能力：添加 Native Tool 或接入真实 MCP 服务。
- 要添加工作台页面、按钮、浮窗或外观预设，按[工作台插件槽位](references/desktop-slots.md)声明 `components.desktop`。需要接收工具结果或调用工具时，在会话或右侧标签的页面条目内声明 `mcpApp`。 [接入 MCP Apps](references/plugin-apps.md)
- 普通插件页面用 `html` 指定包内文件，或用 `url` 指定 HTTPS 站点或本机开发服务。跨站接口按页声明 `network.allowedOrigins`，显示公网外链图片单独申请 [`network.externalImages`](references/desktop-slots.md#外链图片)。按[远程页面与接口](references/desktop-slots.md#远程页面与接口)核对来源和授权。每个页面启动时用本 Skill 随附的 Plugin View SDK 调用一次 `connectDesktopHost()`。需要存档时用 `view.state.read()` 和 `view.state.write()`。分别核对页面显示、握手和保存回执。
- 需要自动监听事件：按用户要求添加 Hook，不把普通交互做成自动执行。

用户没指定形态时，先说明推荐的入口和理由。可以用现有网页做业务界面，也可以用同一业务服务做会话工具。只声明用得上的组件。目的地已经明确时直接创建，否则在当前工作目录下选一个新目录。入口、ID、外部服务、数据写入或权限存在关键歧义时才询问。不要覆盖已有目录，也不要修改已经安装的快照。

## 先找对源码位置

- 修改官方插件：先从 [官方市场清单](https://github.com/BbNomi/nomi-plugins/blob/main/marketplace.json) 找到对应 `localPath`，在市场仓库维护代码、测试、版本及许可证，并向市场仓库提交 PR。
- 新建第三方插件：在作者自己的仓库中生成独立工程，放在真实子目录（如 `plugins/my-plugin`）。市场收录或升级通过 PR 固定外部仓库、40 位提交及实际 `source.path`，路径须在仓库根目录下。源码继续独立维护。
- 修改协议、SDK、本 Skill、天气模板或宿主示例：改 BobanNomi 宿主仓库。会话轨迹源码也由宿主仓库维护，位于 `plugins/session-trajectory/`，市场包使用这里构建的离线页面。 [验证与交付](references/verification.md#发布到插件市场)

创建工程不包含提交、推送或市场发布；用户要求贡献或发布时读取[验证与交付](references/verification.md#发布到插件市场)。官方包来源必须是市场 CI 实际 checkout 的提交；含未提交改动的本地构建只能作预览，不能发布。

## 按需读取

所有相对路径都以本 Skill 目录为基准，不是以用户的工作目录为基准。

| 当前任务 | 需要读取的文件 |
| --- | --- |
| manifest、Skill、Agent、Hook、MCP、Node 工具 | [Native Plugin 接口](references/native-plugin.md) |
| 市场图标、介绍、使用示例与发布 | 上一份接口的“市场图标与使用示例”和 [验证与交付](references/verification.md) |
| 工具结果页、会话具名入口、确认按钮、自动保存 | 上一份接口说明和 [MCP Apps](references/plugin-apps.md) |
| 工作台固定页面、按钮、浮窗、存档、设置或外观 | [工作台插件槽位](references/desktop-slots.md)和[槽位验收](references/verification.md#工作台槽位验收) |
| 校验、调试、安装说明、打包交付 | [验证与交付](references/verification.md) |

## 默认工具＋页面工程

需要完整可运行的工程时，用本 Skill 的初始化脚本生成天气与出行助手；不要手工复制整个仓库。先进入作者自己的插件仓库根目录，把下面的 `<skill-dir>` 换成当前 Skill 的绝对路径；工程生成到 `plugins/my-weather`，申请市场收录时使用同一 `source.path`：

```sh
node <skill-dir>/scripts/create-plugin.mjs --dir ./plugins/my-weather --id example.my-weather --name my-weather --backend native --display-name "我的天气助手" --version 1.0.0
cd plugins/my-weather
npm ci
npm run build
npm test
npm run validate
npm run pack
```

需要 Node.js 24，后台使用其内置 SQLite。`--backend native|mcp` 选择一种，省略时默认 native；两者使用同一业务代码与页面。Native 不启动额外 MCP 进程；MCP 通过 stdio 启动独立服务。生成器拒绝已有输出目录，并同步 `plugin.config.json`、根清单、工具前缀、页面 URI、包名和版本。插件内 Skill 的本名保持 `weather`，宿主入口为 `<name>:weather`。`--display-name` 和 `--version` 可省略，版本默认 `1.0.0`。详细能力与数据范围见 [模板说明](templates/weather-travel/README.md)。

这个起点包含真实城市搜索、当前与七日天气、逐小时数据、最多三个城市比较、收藏、会话出行备忘、有限自动保存、选区引用与 Markdown/JSON 导出。Open-Meteo 免费端点用于非商业评估；页面和文字保留来源、更新时间、时区及过期状态，不把测试响应当实时天气。其他产品可沿此工程替换业务，删去不用的组件与权限。

只做工作台页面、入口或外观时，从[最小侧栏页面](references/desktop-slots.md#最小侧栏页面)或[最小浮窗](references/desktop-slots.md#可存档的全局浮窗)开始。天气脚手架包含槽位清单、离线页面和后台。新增 HTML 资源时，将文件纳入实际打包路径。

`assets/text-inspector/` 保留为只处理传入文本、无数据写入的进阶参考。仅在需要研究最小 Native Tools＋页面接线时读取，不能作为默认完整工程。它没有自动注册的 Skill 或 Agent。

## 实现流程

1. 写 `.bobannomi-plugin/plugin.json`，声明实际存在的组件及实际需要的权限。所有组件路径留在插件目录内。准备市场分发时，在根清单补齐作者图标、用途、详细介绍和可操作的使用示例；这些展示字段不授予权限，格式见 Native Plugin 接口。
2. 实现组件。Node 工具导出 `registerTools`，返回 `content` 内容块。明确参数、结果和错误的大小上限。普通页面按交付方式选择单文件 HTML 或页面 URL。MCP Apps 仍使用原有页面资源。普通浮窗的小型状态走宿主 `view.state`。有后台时，网络、插件数据与工作区导出分别声明，后台业务数据用宿主提供的 `plugin.dataDir`，不写安装快照。
3. 选定[工作台插件槽位](references/desktop-slots.md)后，在页面条目内声明所需交互。MCP Apps 页面在连接前注册结果和 `hostContext` 监听。页面连接与会话接单分别检查，先用已有结果或已授权的只读资源渲染，再调用需要会话执行的工具。初始化读取遇到会话忙碌时，按 [MCP Apps 接入与验收](references/plugin-apps.md) 处理。用 `updateModelContext` 加入可见条目，用 `sendMessage` 经用户确认后交给助手。
4. 运行与组件对应的检查。生成工程的 `npm run validate` 在仓库外也能检查文件、清单和页面声明；有 `nomi` 时另做真实宿主校验。明确说明真实激活和桌面交互是否验证，不把构建成功当完整验收。按项目约定由用户查看样式，不主动搭建预览或截图。
5. 交付前检查最终包每页的 `url` 和 `network.allowedOrigins`。本机调试可以继续，正式交付发现本机地址时，说明它会访问安装者自己的电脑，确认生产地址或保留本机服务的用途。不要猜测域名或代替作者确认。详见[本机地址检查](references/verification.md#本机地址检查)。
6. 给出输出目录、功能、请求的权限、实际跑过的检查和安装后的入口。安装、link、替换、发布都不是“创建插件”的默认动作。

## 工具＋应用构建

默认工程锁定官方 `@modelcontextprotocol/ext-apps` 1.1.2、esbuild 0.25.12、JSZip 3.10.1；MCP 后台另用官方 `@modelcontextprotocol/sdk` 1.29.0。jsdom 26.1.0 仅用于测试。作者运行 `npm ci` 和构建；最终用户安装已构建的 ZIP，不运行 npm，也不需要本仓库。不要交付 node_modules 或手改生成的 HTML。

`@bobannomi/plugins/sdk` 是 Native Tool 的开发期类型入口。天气模板使用官方 `@modelcontextprotocol/ext-apps`。普通工作台槽位页面使用随 Skill 分发、从 `@bobannomi/plugin-view` 生成的浏览器模块。
