# 验证与交付

## 分开说明验证到哪一步

1. 独立构建：在生成工程目录使用 Node.js 24 执行 `npm ci`、`npm run build`。入口、页面和依赖必须在本仓库之外也能构建，不能通过工作区依赖或仓库私有 import 才运行。
2. 文件与清单：运行生成工程的 `npm run validate`，检查实际文件、身份、根清单和页面声明；它不依赖 `nomi`。有可用 CLI 时再运行 `nomi plugin validate <目录>`，记录真实宿主校验结果。两者均不等于执行工具或前端。
3. 业务逻辑：运行 `npm test`，用固定的天气响应检查来源、过期状态、城市和日期边界，用临时数据目录检查保存、重复操作、冲突、会话隔离与导出路径。MCP 还要实际启动 stdio 服务并发现/调用工具；import 成功不代替业务验证。
4. 分发产物：运行 `npm run pack`，检查生成的 ZIP 只包含一个根清单、构建入口与 HTML，名称与版本对应，没有 node_modules、仓库依赖、凭据或用户数据。
5. 宿主激活与交互：仅在用户要求安装或 link 后检查 Tool Host、MCP 连接、组件诊断、真实确认/取消、保存回执和会话切换。代码检查、jsdom 测试、构建成功均不能称为浏览器或桌面验证。按本项目约定由用户查看样式，不主动搭建预览或截图。

只安装 Desktop 的用户不一定有 `nomi`。先检测命令是否存在，不要求为了通过一句检查而安装不明 CLI。没有 CLI 时仍完成工程自带校验，并报告未完成静态宿主校验；用户可在插件页导入并查看详情。没有模型或可运行客户端时，不声称完成对应验收。

纯逻辑工具可用 Node 的 `node:assert/strict` 直接测试 `registerTools()` 返回的 invoke；有外部访问和副作用的工具用隔离输入，不在测试里连接生产服务。真实 Tool Host 的权限、超时与取消仍需宿主验证。

默认天气工程的离线测试不会证明 Open-Meteo 当时可访问。真实联网检查与固定响应测试分开报告，并核对实际来源、抓取时间、时区与 stale 状态；无法联网时显示错误或过期缓存，不能用样例数据冒充实时预报。初始化分发测试应覆盖两个新名称和两种后台，确认全局工具名、页面 URI、Skill 声明与宿主命令前缀、清单和包版本一致。还要覆盖 Skill 位于任意父目录（如 dist）时的生成，以及每种生成工程自己的 npm test，不能用源模板同时带着两种适配器的测试代替独立工程测试。

## 安装仅在用户要求时执行

```sh
nomi plugin validate ./my-plugin
nomi plugin link ./my-plugin --approve desktop:render --approve ui:render --approve ui:invoke-own-tools
nomi plugin list --verbose
nomi plugin details example.my-plugin
```

上述批准项用于声明 MCP Apps 槽位的插件。普通工作台侧栏页面使用 `--approve desktop:render`。天气工程还申请插件数据、固定域名网络和工作区导出权限，按实际安装预览批准。

link 用于开发，源目录改动后在没有运行任务的会话使用 `/reload-plugins`。它关闭当前 cwd 的旧 Runtime，后续使用重新加载，不是热更新；ID、版本或权限变化要重新 link 并确认。

正式安装用 `nomi plugin install-local <目录>`。Desktop 也支持导入本地 `.zip`、`.tar`、`.tar.gz`、`.tgz` 或 Git URL/ref。安装后的内容是快照，改源目录不会改变已安装版本。重新导入同一 ID 可更新或修复。含可选工作台权限时，重新确认本次实际批准的选项。新增的必需权限也要确认，插件变更通常从下一次对话生效。

## 工作台槽位验收

1. 包内页面构建离线 HTML，远程页面核对实际部署地址。将插件许可证放到工程根目录的 `LICENSE`，与根清单中填写的 `license` 保持一致。[最小侧栏页面](desktop-slots.md#最小侧栏页面)可在工程根目录运行 `tar -czf ../my-workbench.tgz .bobannomi-plugin ui LICENSE`。检查包内有唯一根清单、槽位清单和声明的离线资源。解包后对插件目录运行 `nomi plugin validate <目录>`，随后在工作台核对诊断和实际入口。
2. 用户要求安装验收时，用支持槽位的 BobanNomi 工作台从「插件 → 添加扩展 → 导入插件包」导入已构建的归档。使用源码联调环境时，先在宿主仓库运行 `pnpm dev:apps`。若用 CLI 操作同一实例，在 `plugin` 前传 `--data-root <启动时显示的绝对路径>`。批准桌面渲染，逐一打开已声明的入口并确认隔离页面能连接。
3. 只批准渲染时，页面仍能打开，依赖未批准权限的操作应不可用。重新导入归档，逐项批准测试所需的权限。请求追加草稿时，先取消并核对草稿，再确认并核对原草稿只追加一次、消息尚未发送。等待确认时切换会话，检查之后的确认结果无法修改原会话或新会话的草稿。
4. 视声明的槽位验证生命周期。切换右侧工具标签应保留同会话页面状态。停用、卸载或导入减少权限的新版本时，原页面和未完成请求应失效。有外观预设时，应用后重启确认选择恢复，含动效时再测试减少动态效果。纸鹤任务助手自带减少权限的升级包构建选项。
5. 验收依赖会话工具读取初始数据的 MCP Apps 页面时，让 Agent 继续运行，再从该会话打开页面。确认页面先显示已有结果或等待状态，收到 `plugin_app_busy` 且 `notAccepted: true` 的请求尚未执行工具。会话在等待时间内空闲后，原页面应完成读取。再测试关闭页面、页面保持隐藏、只有错误文本和接单结果未知的情况，确认这些情况下停止自动重试。

验收远程页面或联网时，先拒绝授权，确认没有加载远程文档。再授权并检查页面握手、同源资源、获准 API 和未声明地址的拦截。改页面来源后重新确认。在插件详情撤权并确认原页面断开。使用开发服务器时再验证热更新、整页刷新和服务停止后重试。MCP Apps 仍按独立资源流程验收。

验收可存档的浮窗时，先打开实际安装的入口，确认 `connectDesktopHost()` 和第一次 `state.read()` 都已返回，页面在约 16 秒的宿主握手等待期之后仍可操作。写入一个可辨认的测试进度，等到保存回执，再重新加载、关闭重开和重启桌面，逐次核对读回同一进度。用同一私有测试数据目录和同一份安装包，保留插件 ID、页面 ID 与权限。报告时写明完成了哪些桌面步骤，以及普通浏览器、模拟存储和打包分别验证了什么。 [最小浮窗](desktop-slots.md#可存档的全局浮窗)

验收[外链图片](desktop-slots.md#外链图片)时，先只声明 `network.externalImages: true`，不加 API 域名。核对首次授权和旧版本新增权限时的隐私提示。用受控的公网 HTTPS 图片检查显示效果，并验证同址跨站 `fetch` 仍失败。确认本机地址、跳转到内网、SVG、类型伪造和超过 8 MiB 的图片都显示占位。撤销授权应关闭页面并中断下载。第三方正文另查用户选择显示前没有向图片站发请求。记录哪些检查用了模拟响应。

## 本机地址检查

1. 按最终插件根清单的 `components.desktop` 读取页面声明，逐页检查 `url` 和 `network.allowedOrigins`。特别留意 `localhost`、`127.0.0.1`、`[::1]`，HTTPS 同样要查。只报告协议、主机和端口，避免泄露路径或查询参数里的私密信息。
2. 本地开发可以保留这些地址。`nomi plugin validate <目录>` 的 `desktop_local_service` 是提醒，模板的校验和打包也会提醒，仍可生成 ZIP。桌面安装和更新时会标注依赖本机服务。通用压缩工具不检查配置，交付前请解包再校验。
3. 正式交付时，向作者指出这些地址访问的是安装者自己的电脑。开发地址应换成已确认的生产 HTTPS 地址，或把页面打进插件并移除不用的本机 API。缺少生产地址先向作者确认，不要擅自替换。重新构建后复查实际 ZIP。
4. 作者明确需要本机服务时，说明启动步骤和依赖端口。提交插件市场前，在市场根 `marketplace.json` 对应条目记录作者确认的插件版本和全部本机来源。仅在作者确认后填写，不能用安装授权代替发布确认。

```json
{
  "confirmLocalServices": {
    "version": "1.0.0",
    "origins": ["http://localhost:8083", "http://127.0.0.1:3000"]
  }
}
```

示例为市场条目的一部分。不要把 `confirmLocalServices` 写到插件清单。版本或来源变化后重新确认。按目标市场的实际发布检查执行，旧版市场脚本没有这项检查时也要先核对地址。

## 打包

打包实际插件目录，不要把整个 create-plugin Skill 分发目录当作 Native Plugin。默认工程使用：

```sh
npm run build
npm run validate
npm run pack
```

包里必须只有一个 `.bobannomi-plugin/plugin.json`，位于根目录或唯一一层包装目录。把清单引用的构建产物一同打包。默认天气工程包含已生成的 `dist/ui/panel.html`、所选后台入口和插件内 Skill。它的 Native 入口构建在 `dist/native/`，MCP 入口为 `dist/server.mjs`，两者只打包所选的一种。默认脚本输出 `dist/<name>-<version>.zip` 与相邻的 `.sha256`。

非默认工程需要手工压缩时，以插件目录名 `my-plugin` 为例，在其父目录执行：

```sh
tar -czf my-plugin.tgz my-plugin
```

使用 ZIP 时确认压缩工具保留 `.bobannomi-plugin/`；一些工具会跳过隐藏文件。排除 node_modules、凭据、日志、SQLite 数据库、缓存、回执、临时测试数据和符号链接；依赖应在作者侧构建到运行文件里。源工程可以保留 package.json 和锁文件用于作者复现，安装包运行不依赖它们。

## 发布到插件市场

仅在用户要求发布时执行。把作者展示信息写入实际插件根清单，先按 Native manifest 校验，再检查 ZIP 中的图标、介绍和使用示例与清单一致。图标使用内嵌图片数据或 HTTPS，不能用相对路径让市场可展示、安装却失败。

先按源码归属选择贡献方式：

- 官方插件：按 [官方市场清单](https://github.com/BbNomi/nomi-plugins/blob/main/marketplace.json) 中的 `localPath`（如 `plugins/excalidraw`、`plugins/github`）修改代码、测试、包版本、锁文件和许可证，向市场仓库提交 PR。正式产物的来源提交取市场 CI 实际检出的完整 SHA。会话轨迹的源码位于 BobanNomi 宿主仓库。发布时从宿主仓库根目录运行 `node plugins/session-trajectory/build.mjs`，将离线 HTML、槽位声明、根清单及许可证同步到市场仓库的 `plugins/session-trajectory/`。
- 第三方插件：源码继续放在独立仓库，可安装工程必须位于仓库内真实子目录，例如 `plugins/my-plugin`。先在自己的仓库提交推送，通过市场 PR 录入 `source.repository`、完整 40 位 `source.commit` 与实际子目录 `source.path`；升级也通过 PR 更新固定提交。构建必须干净检出并核对这个提交，不能用 branch、tag 或 `main` 代替。

`source.path` 必须指向固定提交内的真实子目录，使用正斜杠。路径排除仓库根 `.`、空路径或空段、`.`/`..` 段、冒号、反斜杠及逃出仓库的路径。宿主先校验整份索引的路径，再检查最低版本要求。槽位是否可用，通过在目标桌面安装并打开入口来验收。

提交 PR 前，在市场仓库运行 `npm test`、`npm run build` 和 `npm run verify`，核对生成的索引和权限。含未提交改动的本地构建只用于预览。合并后从市场 CI 实际检出的提交生成离线包，发布版本后部署索引。发布检查、上传和部署流程见[市场贡献说明](https://github.com/BbNomi/nomi-plugins/blob/main/CONTRIBUTING.md)。

已发布版本的包内容不可覆盖；即使只改图标、简介、示例或许可证，也递增稳定版本，并同步 manifest、package.json 和锁文件中的包版本。保持已有 ID、name 和实际权限声明。

发布前检查实际 ZIP 的唯一清单、入口、许可证、SHA-256 和大小。索引里的版本、来源提交和下载地址必须对应已上传的包。发布后重新读取公开索引，核对图标和示例，再下载包核对摘要与清单；流水线成功不单独作为内容已上线的证据。更新对话应用时保留原安装确认、操作回执和草稿机制，不修改用户快照或数据目录。

## 出问题时

| 表现 | 检查 |
| --- | --- |
| 导入失败 | 包内唯一 manifest、路径、大小、快照诊断 |
| 等待生效 | 新建对话；或在无任务时重新加载插件 |
| 缺少权限 | 重新导入并确认新增权限，不修改批准记录 |
| 工具不可用 | entry 路径、Node 版本、运行期 import、local 环境、Tool Host 或 MCP 连接详情 |
| MCP 启动失败 | 已构建的 dist/server.mjs、宿主绑定的 dataDir/session/workspace 完整值、stderr 诊断 |
| 有文字没有 UI | Native `metadata.appData` 和 `mcpApp.tools[].showResult`，或 MCP `structuredContent` 和 `_meta.ui.resourceUri`，以及 UI 授权、客户端和数据大小 |
| 工作台槽位没有出现 | 目标客户端支持、`desktop:render`、对应位置、清单路径、离线资源和插件诊断 |
| 浮窗短暂出现后提示无法连接 | 核对安装包里的 HTML 是否内联并实际执行 SDK，启动时是否调用一次 `connectDesktopHost()`，以及最早的脚本或宿主错误 |
| 浮窗能打开但存档失败 | 在原安装和数据目录中核对 `host.describe()` 的状态读写方法、实际回包、JSON 大小和读回结果，保留已有进度 |
| UI 操作失败 | 实际注册工具名、真实 inputSchema、当前 availability/controlRevision、会话忙状态 |
| 保存冲突或结果未知 | 保留本地草稿，读取最新 revision 或原 operationId 的回执，不重放写入 |

交付时写明目录、组件、权限、调用入口、已执行的检查和未验证项。发布到哪里、使用哪种许可证、由谁安装由用户决定；不要把未发布 SDK、未完成 GUI 验收或安装成功包装成完整运行验证。
