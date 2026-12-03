# 把 Web 页面接入 Nomi

Nomi 开发窗口加载 Web 地址。应用原有的路由、组件、样式和后台由应用维护。在浏览器代码中用 `connectAgent()` 连接项目的 daemon，用 `connectAppHost()` 接入窗口、存储和本机操作。下面的按钮适合放在调试页，也可以接入现有业务组件。

需要在工作台增加侧栏页面、会话按钮或外观时，按 `create-plugin` 的流程用插件清单的 `components.desktop` 指向位置清单。工作台按清单加载离线页面，页面通过 `@bobannomi/plugin-view` 请求获准的动作。

| 项目场景 | 开发时怎么打开 | Nomi 接入放在哪里 |
| --- | --- | --- |
| Vue | 运行项目已有的开发命令，填实际输出的 URL | Vue 组件里的事件回调。已有 Vue 2 项目可以沿用 `methods` |
| React | 运行项目已有的开发命令，填实际输出的 URL | React 客户端组件里的事件回调。使用服务端渲染时，把连接放进可在浏览器交互的组件 |
| 无框架 | 使用项目已有 Web 服务，或运行本技能的 [Vite 最小示例](../assets/starter/README.md) | 浏览器模块的事件回调。若使用 npm SDK，由项目构建器解析模块并打进网页资源 |
| 已部署的远程站点 | 在 Nomi 开发设置选本机清单，再填 Nomi 所在机器能访问的 HTTP 或 HTTPS 页面 URL | 通过站点自己的发布流程上线浏览器接入代码。Vue、React 或无框架页面都可以部署到远程 |

只验证页面和路由时，在 Nomi 开发窗口选择应用清单、填写页面地址即可。需要 AppHost 时，按[版本选择和安装命令](../assets/starter/README.md#版本)添加 `@bobannomi/app-host`，从用户操作发起连接，在 Nomi 开发窗口验收握手和授权。现有普通浏览器流程照常使用。需要 Agent 时，再添加 `@bobannomi/client`，并参考[会话示例](../assets/starter/nomi-app.js)接入。

准备安装包时，按 [Nomi 应用 ZIP 交付规范](./build.md)核对实际入包内容。

自定义标题栏继续用 `host.window`。支持本机窗口通道的 Nomi 桌面可在 Agent 断线时处理最小化、最大化与关闭。开发窗口关闭时仍会询问用户，页面可用时先等待保存。

## 读用户选中的本机目录

点击「选择目录」时用下列流程。用户在 Nomi 的本机选择器确认目录后，把文件列表和文本结果显示在页面中。

```js
const directory = await host.workspace.pick()
if (directory) {
  const page = await directory.listFiles()
  const file = page.entries.find(entry => entry.kind === 'file' && entry.name === 'README.md')
  if (file) preview.textContent = (await directory.readText(file.path)).text
}
```

取消返回 `null`。需要记住目录时保存 `directory.id`，下次调用 `host.workspace.open(id)`。`host.workspace.list()` 列出已获准的目录。需要核对一次选择的结果时，先保存 `requestId`，交给 `host.workspace.pick({ requestId })`，再用 `host.workspace.getSelection({ requestId })` 查询。文件路径相对于用户所选目录，文件访问由 Electron 主进程处理。页面可以用 `host.hasFeature('workspace-v1')` 检查窗口是否已接通此功能。按会话读取 Agent 实际运行目录时，用 `client.sessions.byId(sessionId).files.readText(path)`，路径相对于 daemon 的会话执行目录。

本机目录 ID 对应本应用获准读取的目录。后台管理程序可以用自己的 daemon 管理连接调用 `client.projects.list()`。选定 `projectId` 后，用 `client.sessions.getConfigurationOptions({ projectId })` 读取 `optionsRevision`，并在创建会话时一并提交。登记目录已换绑时，先重新查询选项。远程 daemon 的项目路径属于远程执行环境。

重新关联项目目录时，用 `client.projects.rebind(project.id, path, { expectedPath: project.path })`，其中 `project.path` 是操作前读到的路径。即使路径没变，重新关联也会核对目录是否被替换。成功后从 `client.projects.listDirectories()` 读取 `dataScopeId`，并用同一份结果中项目的实际路径、`workspaceId` 和 `rootIdentity` 打开 Git 视图。

获准使用 `trusted-desktop-v1` 的页面可以通过 `host.desktop` 查询已绑定目录的文件和 Git 状态。使用 `host.desktop.terminals` 时，未绑定会话的本机目标由 Main 启动终端，绑定会话的目标使用 daemon 中该会话的执行环境。创建或重启的结果未知时，保留原请求并用 `host.desktop.terminals.getRequest` 核对。仅查看已有会话终端时，用 `client.sessions.byId(sessionId).terminals`。

## 工作台的会话准备和临时会话

`connectAppHost()` 提供窗口、存储和桌面工具，可用 `host.hasFeature()` 检查窗口提供的功能。开发预览和正式发行版的页面从 `@bobannomi/app-host` 导入 `connectAgent()`，把 `clientOptions` 交给 Client 直连当前 daemon。页面退出或被替换时由桌面释放连接。组件卸载时，用自己的 `AbortSignal` 取消请求或订阅。Starter 的项目选择和项目外会话在开发窗口验证。独立工作树、临时侧边聊天、Git 回执和目标窗口在 Nomi 自带的工作台验证。

AppHost 返回 `details.reason: "host_port_closed"` 或 `"host_invalid_response"` 时，在 Nomi 重新加载页面恢复宿主操作。Agent 连接失效后重新调用 `connectAgent()`，核对数据范围再读取原会话。现有 Agent 连接仍有效时，用 `session.interrupt({ expectedRunId })` 停止指定的 Run。回包不明时用 `session.getState()` 查该 Run。

- **选择项目或项目外会话**。Starter 在开发窗口用 `host.workspace.list()` 列出应用已授权的目录，用 `host.workspace.pick()` 添加本机项目。用 `client.sessions.create()` 创建会话，选项目时传 `workspaceId`，选项目外时传 `outsideProject: true`。直接用返回的会话对象发送输入。
- **独立工作树会话**。在 `session-controls-v1` 可用且已授予 `workspace.execute` 时，保存已登记的 `workspaceId`、`dataScopeId`、`sessionId`、`requestId` 和配置，再用 `host.sessions.preparation.create(original)` 提交，`original.taskLocation` 填 `"worktree"`。项目外的会话只支持 `outsideProject: true` 与 `taskLocation: "current"`。daemon 准备目录并保存会话绑定。收到 `retry: "query"` 和原 `requestId` 时，用 `host.sessions.preparation.getResult(original)` 查原回执。工作台可在测试 Git 项目中新建会话，选择「任务工作位置 → 独立工作目录」后发送消息，核对执行目录并清理测试会话。
- **临时侧边聊天**。在 `auxiliary-sessions-v1` 可用时，以当前页面的原会话 `connection` 和 `sessionId` 调 `host.sessions.auxiliary.getOptions`。提交 `open(original)` 前，把选项 ID、`optionsRevision`、原会话连接、会话 ID、`requestId` 与 `id` 留在页面内。`open` 返回临时会话连接，`get(original)` 查询原回执。结束时用 `close(original)` 关闭临时会话，Main 收到关闭回执后释放它的页面连接。保留原会话连接，供回包不明时查询 `closed` 回执。在工作台的「侧边聊天」发送测试消息，关标签时确认「关闭并销毁」。
- **Git 回执和窗口**。对已绑定目标发起 `switchBranch` 或 `createBranch` 前保存分支名、预期 HEAD 和 `requestId`。用 `host.desktop.git.getOperation({ targetId, requestId, original })` 查原回执，`original` 形如 `{ kind: "git.switchBranch", body: { branch, expectedHead } }`。重开页面时先核对数据范围与原目录身份，再绑定该目录取新的目标 ID。用完释放目标。当前宿主窗口走 `host.window`。其他已打开的目标窗口走 `host.desktop.windows`，由宿主校验它们与页面和目标的归属。

## 配置已创建的会话

已取得会话 ID 时，用 `client.sessions.byId(sessionId)` 读 `session.getControls()`、会话配置和目标。配置更新先保存完整请求和读到的版本，再调用 `session.configuration.update(original)`。刷新后重新连接，确认应用安装和 `dataScopeId` 一致，再用 `session.configuration.getResult({ requestId, original })` 查询原配置写入。会话改名等管理操作用 `session.management`，用 `getMutation(requestId)` 查询回执。页面可执行的操作由宿主和 daemon 按当前连接检查。

## 会话里的权限、后台任务和附件

- 用 `client.permissions.requests.list({ sessionId, status: "pending" })` 或从 `session.observe({ signal })` 的 `permissions` 读取当前会话的待处理请求。在等待运行时把请求交给用户。`Shell`、`Write` 等普通工具审批用原请求 ID 调用 `requests.reply()`，单次批准传 `{ status: "approved", decision: "once" }`，拒绝传 `{ status: "denied" }`。支持 `features.questions >= 1` 的后台可用 `requests.answerQuestion(request.id, { answer })` 回复 `AskUser`。答案用 `JSON.stringify({ selected, custom })` 编码，两个对象都以从 0 开始的题号为键。`selected` 的值是从 0 开始的选项下标数组，`custom` 的值是用户填写的文字。
- daemon 核对原请求、会话授权及当前待处理状态。后台要求由原宿主连接回复时，通过这条获准的宿主连接处理。查询或撤销已保存的批准需要有管理该授权权限的后台连接。
- 后台任务用 `session.jobs.list()` 查询，后续读取或等待传返回的 `job.target`，其中子 Agent 目标还带 `runId`。持续展示会话时用 `session.observe({ signal })`，断流后 SDK 会用最新会话快照恢复。
- 使用 Client `0.8` 和支持目标活动的 daemon 时，从 `client.sessions.getActivity()` 读取待关注游标 `attentionSeq`、目标状态 `goalActivity`，以及当前待处理的工具审批和提问 ID。目标事件的 `payload.goalActivity` 用于观察目标自身的变化。刷新后先读取会话当前状态，再接续事件。
- 普通草稿附件用现有 Client 的 `client.attachments.upload()`。保存原 `requestId`、`draftId`、SHA-256、字节数、文件名、媒体类型和后台数据身份，回包丢失时用 `client.attachments.getUpload(original)` 查询。宿主捕获的截图等本机资源可通过 `host.attachments.getConnection({ targetId })` 绑定到相应的草稿。
- 临时侧聊第一次添加文件时，先打开临时会话，再用 `open` 返回的连接和 `sessionId` 上传文件。发送时沿用同一个草稿 ID，查回执、读取和删除也传入该临时会话的 `sessionId`。关闭侧聊后，daemon 释放该会话的临时附件占用。
- 释放草稿附件时调用 `client.attachments.delete(assetId, { draftId })`，使用原上传的草稿 ID。原上传传了 `sessionId` 时，释放占用时一并传入。

## 确定后台交付方式

先确认生产环境里的后台由谁启动、部署在哪里。开发时同一个仓库启动前后端，或者通过 Vite 代理访问 `/api`，只说明当前怎么联调。

- **随应用发布**。在清单声明 `service` 和 `app.service`，把运行所需的入口、脚本或二进制及依赖纳入 ZIP。页面用 `host.service` 访问。在目标设备安装 ZIP，验证 Nomi 能启动服务、健康检查通过，页面能发出真实业务请求。 [托管本机服务](#托管本机服务) · [ZIP 内容](./build.md#可选的服务和-agent-资源)
- **独立部署**。后台沿用自己的构建和上线流程，页面使用生产 API 地址。ZIP 按清单收集要随包发布的 UI 和其他资源。用安装后的页面验证 API 可达、登录和业务请求。已有 Cookie 登录时优先核对页面和 API 能否沿用同源 HTTPS 部署。 [登录接入建议](#cookie-与业务鉴权)

页面类型单独确定。包内页面和远程页面都可以使用 Nomi 托管服务。

## 托管本机服务

1. 在生产清单声明 `app.service` 和 `service`，填写协议和业务 API 版本、运行要求、启动命令与健康检查。清单校验会拒绝 `service.activation`。可以直接从[完整示例](https://github.com/rzx007/boban-nomi/tree/main/examples/applications/agent-service-demo)查看清单和服务启动代码。
2. 打包 ZIP，在 Nomi 安装并批准 `app.service`。打开应用页面后，桌面主进程启动服务。服务通过本机 HTTP 提供业务接口和可选的 MCP 接口。页面通过 `host.service` 调用本机业务。
3. 等待 `host.service.getStatus()` 返回 `ready`，再用 `getConnection()` 发一笔真实业务并记录请求 ID。刷新页面后用原 ID 查询结果。完全退出 Nomi 桌面会停止服务，单独重启 Agent 后台不会启动应用服务。
4. 要发布托管服务的 MCP 工具，在 `service.mcpPath` 填服务内的绝对路径，例如 `"/mcp"`，并提供标准 Streamable HTTP。批准 `app.service` 后，Main 在服务通过健康检查时登记。临时失败由 Main 自动补发。
5. 核对停止服务后当前 daemon 的 MCP 条目仍可见，再打开应用确认同名条目可调用。单独重启 daemon 后，检查仍就绪的服务会重新登记。

### Cookie 与业务鉴权

页面通过 `host.service.getConnection()` 拿到的 `connection.fetch` 由桌面主进程转发给该连接绑定的已安装服务。页面显式传入的 `Authorization` 会转发。主进程会过滤请求中的 `Cookie` 和 `Cookie2`，以及响应中的 `Set-Cookie` 和 `Set-Cookie2`。连接不使用浏览器的 Cookie 状态，设置 `credentials: "include"` 也不会带入浏览器 Cookie。登录接口成功后，业务请求仍返回 `401` 时，检查页面是否随请求传了业务令牌，以及服务是否接受该令牌。

- **沿用网页登录**。把页面和业务 API 部署到同一个 HTTPS 来源，在清单用 `ui.type: "remote"` 加载页面。页面用普通 `fetch` 请求同源 `/api`，继续使用站点自己的登录会话和跨站请求防护。生产环境要有实际的 `/api` 路由，Vite 开发代理只在开发服务器中生效。 [远程页面接入](#无框架和远程页面)
- **让 Nomi 启动本机后台**。在清单的 `service` 声明启动方式，页面用 `connection.fetch` 调用。服务先校验主进程注入的连接凭据。业务需要登录时，由应用另外建立用户会话。

托管服务可以在登录成功后用 JSON 返回一个短期有效的 `sessionToken`。页面从响应取出令牌，在后续请求中用 `Authorization: Bearer` 传给服务。下面的 `/api/me` 是应用定义的路由。

```js
const response = await connection.fetch(`${connection.baseUrl}/api/me`, {
  headers: { Authorization: `Bearer ${sessionToken}` },
});
```

服务从会话确定当前用户，并检查该用户对本次操作的权限。过期会话应被拒绝，退出时应在服务端撤销会话。安装 ZIP 后，验证登录后可以调用受保护的接口，退出后旧令牌会被拒绝。

若本机服务需要调用依赖 Cookie 的上游 API，由服务按用户保管上游 Cookie，并在向上游发请求时携带。业务要求页面继续使用 `HttpOnly` Cookie 时，按上面的同源 HTTPS 方式接入。

## 选择技能接入方式

| 场景 | 从哪里操作 |
| --- | --- |
| 用户从 Nomi 官方目录选技能 | 打开 Nomi 技能管理的「官方技能市场」，选择条目和个人或项目范围后安装。内置工作台和管理连接通过 SDK 使用同一市场 |
| 用户手头已有自己的技能文件 | 如果拿到的是 ZIP，先解包。保留引用文件的原有相对路径。个人技能入口放在 `<dataRoot>/skills/<技能名>/SKILL.md`，项目技能入口放在 `<项目目录>/.bobannomi/skills/<技能名>/SKILL.md`。`dataRoot` 是当前 Nomi 后台的数据目录，桌面默认使用 `~/.bobannomi` |
| App 页面提供 ZIP 安装 | App 取得 ZIP 后调用 [`client.skills.install()`](#安装技能包)。来源可以是 App 自己的技能市场、文件选择器或已有资源。App 自己决定页面展示哪些条目，以及用户能选择哪些条目 |
| 开发者要随 App 提供固定技能 | 用 [`agent.skills`](#随应用提供-skill-和普通-mcp) 声明 App 安装包内的技能目录。启用 App 并批准 `agent` 后，Nomi 加载这些预置技能 |

插件、技能、MCP、供应商和渠道都通过 Client 调用当前 daemon。管理脚本使用目标 daemon 接受的连接。AppHost 处理目录选择、剪贴板等当前窗口的操作。

启用、停用和卸载插件成功后会返回 `message`。状态已保存但运行时刷新失败时，返回的 `warning` 说明如何刷新，`message` 也包含该提示。界面可用 `client.plugins.list({ cwd })` 核对最新列表。读取列表失败时，保留原操作的成功反馈，并让用户稍后刷新列表。

官方市场安装、手动添加和 `client.skills.install()` 写入的技能，最终按 Nomi 的个人或项目范围使用。刷新 Nomi 技能管理的「已安装」可核对这些技能，项目技能在项目登记后显示。`client.skills.list()` 查询的是 Nomi 的已安装技能目录。App 自己的市场列表由 App 页面或业务后台提供。

## 安装技能包

1. 使用支持 `connectAgent()` 的 AppHost，以及支持安装技能包的 Client、Nomi 桌面和 daemon。验证源码时，用同一提交构建桌面、daemon 和 SDK。
2. 用 `connectAgent()` 取得 `clientOptions` 并创建 `BobanNomiClient`。把一个技能打成 ZIP，根目录的入口文件写成 `SKILL.md`，附带文件一起打包。交给 `client.skills.install({ archive, scope: "personal" })`。需要安装到项目时，用 `host.workspace.pick()` 选目录并在该项目创建会话。沿用同一个页面连接调用 `install({ archive, scope: "project", projectId })`。`projectId` 取自创建会话的返回值。
3. 从返回的 `SkillInfo` 取得技能 ID，用 `client.skills.list()` 核对该技能已出现。同名且内容不同会返回冲突，保留已有文件。开发窗口的个人安装写入该项目自己的 daemon 数据目录。

## 随应用提供 Skill 和普通 MCP

在 `agent.skills` 中填技能 ID 和包内相对目录，例如 `"agent": { "skills": [{ "id": "summarize-notes", "path": "agent/skills/summarize-notes" }] }`。每个目录包含 `SKILL.md`。安装并启用应用、获准 `agent` 后，Nomi 的普通技能加载器读取包内文件。验收时在 Nomi 会话中调用该技能，核对它读取的正文和引用文件。预置技能随应用的启用和授权状态生效。

用 `"agent": { "mcp": "mcp.json" }` 声明包内普通 MCP 配置，文件形如 `{ "servers": { "search": { "type": "http", "url": "https://mcp.example.com/mcp" } } }`。服务器需要显式填写 `http`、`sse` 或 `stdio`。安装启用并批准 `agent` 后，Main 将这些 MCP 配置登记到普通 MCP 列表，Agent 按同样的流程发现和调用手动添加与应用登记的工具。停用应用或撤回 `agent` 后，清单声明的普通 MCP 条目会被移除。

HTTP MCP 需要 OAuth 时，在该条配置写入 `"oauth": {}`，需要指定权限时填写 `oauth.scopes`。安装后从现有 MCP 列表完成浏览器授权，再用 `client.sessions.byId(sessionId).mcp.list()` 核对应用当前可访问会话中的连接状态和工具数量。重新授权和退出登录使用同一个列表入口，应用包配置保持只读。

每个应用的 MCP 配置需要装入一条 1 MiB 的登记请求。安装校验会指出超限配置。

如果旧版桌面已经安装托管服务应用，先在旧版卸载这些应用并保留业务数据，再退出旧版并升级。删掉应用清单中显式声明的 `service.activation`。如果旧包在 `agent.mcp` 中用 `app-service` 声明了自己的服务端点，把端点改填到 `service.mcpPath`。修改清单后提高应用版本，再打包并重新安装。

## 新建 Vue 或 React 工程

从零新建时可以用 Vite 官方脚手架。在选定的父目录执行其中一条，把示例目录名替换成你给应用选的名字。需要 TypeScript 时，把模板参数改成 `vue-ts` 或 `react-ts`。[Vite 创建项目](https://vite.dev/guide/#scaffolding-your-first-vite-project)

```sh
npm create vite@latest my-vue-app -- --template vue --no-interactive
npm create vite@latest my-react-app -- --template react --no-interactive
```

进入生成的项目目录，按上面的说明添加用得上的 SDK，接入下文对应的组件，按 [Starter 清单](../assets/starter/app.manifest.json)在项目根填写应用信息和实际需要的权限。安装项目依赖后运行 `npm run dev`，在 Nomi 里选这个项目目录并填写开发服务实际输出的地址。

## Vue 示例

在现有 Vue 3 页面增加一个调试组件，下一段从浏览器点击发起握手。[Vue 事件处理](https://vuejs.org/guide/essentials/event-handling.html)

```vue
<script setup>
import { ref } from 'vue'
import { connectAppHost } from '@bobannomi/app-host'

const status = ref('等待连接')
const busy = ref(false)

async function connect() {
  busy.value = true
  try {
    const host = await connectAppHost({ hostApi: '^0.1.3' })
    const context = await host.getContext()
    status.value = `已连接 Nomi ${context.hostVersion}`
  } catch (error) {
    status.value = `连接失败 ${error.message}`
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button type="button" :disabled="busy" @click="connect">连接 Nomi</button>
  <p role="status">{{ status }}</p>
</template>
```

## React 示例

把组件放到现有 React 页面。使用 React Server Components 时，将此组件标记为客户端组件。[React 事件处理](https://react.dev/learn/responding-to-events)

```jsx
import { useState } from 'react'
import { connectAppHost } from '@bobannomi/app-host'

export default function NomiConnection() {
  const [status, setStatus] = useState('等待连接')
  const [busy, setBusy] = useState(false)

  async function connect() {
    setBusy(true)
    try {
      const host = await connectAppHost({ hostApi: '^0.1.3' })
      const context = await host.getContext()
      setStatus(`已连接 Nomi ${context.hostVersion}`)
    } catch (error) {
      setStatus(`连接失败 ${error.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={connect}>连接 Nomi</button>
      <p role="status">{status}</p>
    </>
  )
}
```

## 无框架和远程页面

无框架项目可以在 `type="module"` 的网页入口里给按钮绑定 `click`，同样调用 `connectAppHost()` 和 `getContext()`。完整示例包含会话、回复和刷新后的恢复。[无框架示例](../assets/starter/README.md)

远程联调时，部署包含接入代码的网页，在桌面开发设置选本机 `app.manifest.json` 并填写实际页面地址，含子路径时填完整路径。开发窗口加载的是所填地址，跨来源的顶层跳转可能被拦下。页面登录需要跳往其他域名时，先确认正常登录回到应用页面的接法，再检查握手。正式安装清单中的 `ui.type: "remote"` 和 HTTPS `ui.url` 属于应用交付配置。

验收时记录实际加载的页面地址和框架。涉及 AppHost 的联调按[打开开发窗口](../SKILL.md#打开开发窗口)检查握手和功能。仅预览页面和路由时，可以用普通浏览器。热更新使用项目已有能力，已部署的页面通过刷新检查更新。需要验证 Agent 时，用测试模型发一条消息并在刷新后读回原会话。
