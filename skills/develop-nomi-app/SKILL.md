---
name: develop-nomi-app
description: 适用于创建独立 Nomi Web 应用，将 Vue、React、无框架或已部署的网页接入桌面宿主，开发联调、构建、校验应用清单并交付安装 ZIP。也适用于应用自己的 Agent 会话、技能包安装和数字员工接入。会话里的工具或侧栏交互优先用 create-plugin。
---

# 开发 Nomi 应用

让开发者用已安装的 Nomi 打开自己的 Web 页面。按任务验证页面接入，或进一步发出一条 Agent 消息并在刷新后读回同一次会话。

## 先判断做成什么

看用户从哪里开始操作、主要工作在哪里完成。用户口头说的「应用」或「小工具」，以及已有网页、远程 URL 和选用的框架，都不足以决定交付形态。

| 用户要做的事 | 推荐交付 |
| --- | --- |
| 打开独立页面完成整套业务，保留自己的页面、菜单、路由和数据。例如在独立窗口管理项目看板 | 用本技能做 Web 应用。需要 Agent 时，由应用发起自己的会话 |
| 给用户正在进行的 Nomi 会话增加一个可调用的能力。例如，让助手查任务并在会话侧栏显示结果、确认修改 | 用 `create-plugin`。工具负责查询或执行，需要用户操作时再加 MCP Apps 页面，也就是会话旁边的交互面板 |
| 给内置工作台增加一个固定位置的页面、按钮或外观选项 | 用 `create-plugin` 声明插件位置。交互页面在离线 HTML 中使用 `@bobannomi/plugin-view`，用内置工作台安装和验收 |
| 给助手一份可复用的提示词或操作步骤 | 做普通 Skill |

用户明确指定交付形态时，按其要求，并指出会影响目标的限制。未指定时，给出与主要任务匹配的推荐和一句理由。比如，已有网页的业务接口可以直接被会话插件复用，用户只想在聊天里查数据时，推荐先做这个查询工具。两个入口确实都需要时，先明确主要入口，再复用已有业务服务。只有入口选择会改变交付且需求无法判断时，才问用户希望在独立页面完成任务，还是留在当前会话完成。

推荐插件时，转入 `create-plugin` 技能的制作流程。如果该技能尚未安装，指出需要载入它，并先列清楚会话入口、工具动作和是否需要交互面板。

迁移早期应用时，移除旧插件界面的历史解析与回执调用。已有会话的消息和工具结果通过 Client 会话对象读取。需要会话内交互页面时，按 `create-plugin` 的 MCP Apps 流程接入宿主。

## 接入项目

先确定用户希望开发的 Web 应用目录。接入已有项目时，用用户指定的应用目录，或在当前工作区定位用户指向的 Web 应用入口。新建项目时，使用用户给出的空目录，或在当前任务工作区选一个未占用的子目录并告诉用户路径。本技能的链接和示例从技能目录读取，清单、应用代码和项目命令都以选定的 Web 应用目录为准。

已有项目自带业务后台时，先确认它将随应用 ZIP 发布、由 Nomi 在用户电脑上启动，还是继续独立部署、由页面访问生产 API。优先用用户要求和现有部署资料判断。如果仍不明确，先问用户这一个问题，再定生产清单和构建产物。 [后台交付方式](references/web-ui.md#确定后台交付方式)

1. **现有项目**先看入口、包管理器、开发命令和构建路径。沿用现有框架、路由、组件和后端，把 Nomi 接入放进浏览器端入口或一个独立调试页。**空项目**以用户指定的框架起步，Vue 或 React 可以用[新建工程命令](references/web-ui.md#新建-vue-或-react-工程)。简单验证可直接复制无框架的[最小项目](assets/starter/README.md)。已有项目和部署站点的接法见[页面接入](references/web-ui.md)。
2. 安装 `@bobannomi/app-host` 调用窗口和本机能力。需要 Agent 会话或安装应用取得的技能包时，从同一个包导入 `connectAgent()` 获取当前后台的连接，再用 `@bobannomi/client` 调用 daemon。已有项目沿用包管理器和锁文件。复制 Starter 后，按版本步骤安装同批 AppHost 和 Client。Client 和 daemon 都需支持协议 1，Nomi 还需支持 `connectAgent()` 和应用模型连接。在项目根填写自己的应用 ID、名称、入口和权限。只验证页面和路由时，权限数组可留空，沿用项目原有依赖。 [版本和安装](assets/starter/README.md#版本) · [Starter 清单](assets/starter/app.manifest.json)
3. 启动开发服务前，按下文先检查这个项目已有的窗口和服务。需要启动时，记录终端实际输出且运行 Nomi 桌面的电脑能访问的 HTTP/HTTPS 地址。已有远程站点可以沿用部署方式。热更新由项目开发服务器提供。

应用需要用户选择本机目录并读取文本时，按[本机目录接入](references/web-ui.md#读用户选中的本机目录)从点击事件调用 `host.workspace.pick()`。

改造已有网页登录时，先确认原来的登录方式和后台交付方式。需要保留浏览器 Cookie 登录时，核对页面和 API 能否继续使用同源 HTTPS。调用托管服务时，页面可显式传入 `Authorization`，浏览器 Cookie 不会随连接带入。 [登录接入建议](references/web-ui.md#cookie-与业务鉴权)

需要应用自己的本机业务进程时，按[托管服务接入和验收](references/web-ui.md#托管本机服务)配置业务接口。用 `host.service` 验证页面连接。要公开 MCP 工具，在 `service.mcpPath` 声明路径，等服务就绪后从普通 MCP 列表验证。

要随应用包提供 Skill 或已经可连接的普通 MCP，按[清单声明和验证流程](references/web-ui.md#随应用提供-skill-和普通-mcp)配置 `agent.skills` 或 `agent.mcp`，安装后批准 `agent`。

用户选中 Nomi 官方发布的技能时，从 Nomi 技能管理的「官方技能市场」安装。用户已有自己的技能文件时，可以把技能目录手动放进个人或项目技能目录。只有需求涉及应用页面发起安装时，才在应用里接入技能包安装。 [选择技能接入方式](references/web-ui.md#选择技能接入方式)

应用页面用 `connectAgent()` 初始化 Client 后，把取得的 ZIP 交给 `client.skills.install()`。应用决定从哪里取得包，以及自己的页面展示哪些条目。当前 daemon 按调用指定的个人或项目范围确定安装目录。 [安装步骤](references/web-ui.md#安装技能包) · [Starter 接入](assets/starter/README.md#添加技能包安装)

## 打开开发窗口

### 启动服务前

1. 先查找当前会话是否提供 Nomi 工作台内置的 `AppDevelopmentStatus`。可用时，传入 Nomi 所在电脑上本项目 `app.manifest.json` 的绝对路径。
2. 返回 `open: true` 时，用终端发 HTTP 请求检查返回的 `url`。能正常访问就直接沿用现有服务和窗口，继续开发。地址无响应时先检查原服务的终端或日志，确认已停止后再重启。
3. 返回 `open: false`、查询失败或工具不可用时，先查本项目已有的终端输出、已知开发地址或部署地址。确认现有服务属于本项目且可访问，就沿用该地址。已有服务正在启动时等它就绪。确认本项目没有仍在运行或启动中的开发服务后再启动。端口有响应但归属不明时，先确认对应项目。

### 服务就绪后

窗口已打开时直接在现有窗口联调，需要时刷新。还需开窗时，调用 `AppDevelopmentOpen` 或使用下面的手动步骤。标题栏、目录选择和存储用 `connectAppHost()` 验收。会话调用用 `connectAgent()` 单独验证。

服务就绪后，以当前会话能否调用 Nomi 工作台内置的 `AppDevelopmentOpen` 选择开窗方式。工具按需显示时，先用当前会话的工具查找功能按名称查找。

用户自己预览现有 Vite 应用时，可使用支持此功能的 Nomi 会话顶栏「启动预览」和「停止预览」。首次确认时核对命令、地址和数据目录。快捷停止会等待页面保存，并停止 Nomi 为这次预览启动的 Web 服务。

**Nomi 内置工具可用，且已确认本机清单路径。** 调用 `AppDevelopmentOpen`，传 `manifestPath`（Nomi 所在电脑上的 `app.manifest.json` 绝对路径）和 `url`（实际开发地址）。需要为开发副本指定后台数据目录时，额外传 `dataRoot`，填写 Nomi 所在电脑上的绝对目录。需要确认时，请用户在当前对话的卡片核对实际数据目录并确认。`opened` 或 `focused` 表示已开窗。收到 `denied` 就结束开窗步骤。收到 `changed` 就先核对当前项目、地址和数据目录，再发起请求。

**外部 Agent、内置工具不可用，或需要用户准备本机清单。** 说明实际原因和 AppHost 验收进度，直接给出以下手动开窗步骤，填入本次的实际项目或清单路径及完整地址。如果项目在远程机器或容器中，把清单文件或内容交给用户保存到 Nomi 所在电脑，并提供该电脑能访问的端口转发或部署地址。

1. 在 Nomi 桌面打开「常规设置 → 开发应用」，开启「应用开发者模式」。
2. 点「选择项目目录」或「选择清单文件」，选择本机的项目目录或 `app.manifest.json`。
3. 在「开发页面地址」填入实际 HTTP/HTTPS 地址，点「打开开发窗口」，按提示确认来源和能力。

Nomi 桌面主进程（Main）给项目单独启动一个开发 daemon，负责管理会话和运行 Agent。Bun、Vite 等 Web 开发服务负责提供页面和热更新。手动开窗或省略 `dataRoot` 时，宿主按实际项目路径在 `~/.bobannomi-dev/` 下选择目录。同一个 `appId` 的不同开发副本各有自己的数据。需要继续使用某份开发数据时，传入它的绝对目录。同一目录同一时间只由一个后台占用，持久会话保存在这个目录内。

开发窗口通过 `connectAgent()` 以普通应用身份连到该项目的开发 daemon。联调结束后，按用户要求处理沿用的窗口和服务。需要收尾时，先关闭开发窗口并确认，等 Nomi 停止开发 daemon 再停本轮启动的 Web 开发服务。托管服务用正式安装的应用验收。用户在 Nomi 的本机目录选择器中确认所选目录。独立工作树、临时侧边聊天、Git 回执和目标窗口用 Nomi 自带的工作台验收。 [工作台能力参考](references/web-ui.md#工作台的会话准备和临时会话)

## 构建与打包

交付可安装包时，先读 [Nomi 应用 ZIP 交付规范](references/build.md)，确定清单、页面入口和随包资源应放在哪里。沿用项目的构建命令，按规范整理产物，分别校验入包目录和最终 ZIP。企业交付再核对清单中的 `sdkVersion` 与构建使用的 SDK。

## 数字员工远程服务

数字员工登录、模型目录、积分和充值包含各自的接口、认证和订单结果查询。模型目录与连接一起通过 `providers` 传给 `BobanNomiClient`。 [数字员工远程 API](references/digital-employee-api.md) · [SDK 接入示例](references/digital-employee-api.md#把远程模型交给-sdk)

## 调用 Agent

应用需要 Agent 时，从实际发送入口用 `session.prompt()` 提交输入，从同一个 Run 读取回复。第三方组件负责界面交互。应用直连模型须有用户明确要求，调用路径以供应商文档为准。

应用自带模型时，先确定连接从哪里来。模型来源待定时，可以先实现业务页面和待配置提示。

- **用户自带供应商**。沿用用户或开发者提供的模型 ID、OpenAI 兼容 `baseUrl` 和模型 `apiKey`。供应商标识由应用管理。 [模型目录和连接](references/test-model.md)
- **数字员工（可选）**。应用按自己的流程登录，用账号访问令牌获取当前账号的模型地址 `apiUrl` 和模型 `apiKey`，再用模型 key 读取模型列表。交给 Client SDK 的是模型地址和模型 key，账号令牌留在应用的登录流程。 [数字员工模型配置](references/digital-employee-api.md#模型目录)

1. 页面从 `@bobannomi/app-host` 导入并调用 `connectAgent()`，返回 `clientOptions` 供 Client 使用。桌面核对当前页面的归属和来源。连接可在开发预览和应用自身的正式发行版中使用。开发窗口连项目的开发 daemon，正式发行版连自己的 daemon。窗口、存储和目录选择使用 `connectAppHost()`。
2. 用 `clientOptions` 和应用的 `providers` 初始化 `BobanNomiClient`。每个供应商提供模型列表和 `connection`。`client.models.list()` 只提供选择模型所需的数据。要使用当前 daemon 已配置的模型时，可以省略 `providers`，直接读该 daemon 的模型目录。开发预览和打包共用一份清单，在清单里声明正式安装时要批准的模型网关 HTTPS 来源。
3. 把选中的供应商 `name` 和模型 `id` 填入 `client.sessions.create()` 的 `configuration.model`，已有会话用 `session.configuration.update()` 保存模型选择。用 AppHost 选择项目时传 `workspaceId`，项目外会话传 `outsideProject: true`。直接连接已有 daemon 时，可传该 daemon 能访问的 `cwd`。
4. 创建会话或保存模型选择时，页面中的 Client SDK 读取选中供应商的 `connection`。配置成异步函数时，也由页面中的 SDK 调用。SDK 用该 Agent 连接把模型地址和 key 提交给当前 daemon。随后调用 `session.prompt()`，由该 daemon 使用会话绑定的连接请求模型网关。 [完整调用时序](references/test-model.md#页面如何把模型连接交给-daemon) · [Starter 开发窗口步骤](assets/starter/README.md#跑起来)

同一页面可共用一个 Agent Client。组件用自己的 `AbortController` 取消请求和订阅。需要停止后台的指定运行时，调用 `session.interrupt({ expectedRunId })`。

页面用同一个 Client 调用当前 daemon 的会话、插件、渠道、MCP 和项目接口。用户选择本机目录时使用 AppHost，返回的目录 ID 用于 AppHost 文件访问。daemon 按已登记项目创建会话时使用该 daemon 的 `projectId`。

桌面用户可以从内置工作台的「应用设置 → 连接」配置飞书。独立应用通过 `client.channels` 管理自己 daemon 的渠道。

### 会话工具、状态和回复

- **声明工具。** 创建会话时在 `configuration.tools.allowed` 填需要的工具名，例如 `WebSearch`、`WebFetch` 或 `AskUser`。`allowed: []` 关闭所有工具，省略 `allowed` 使用后台和角色的默认工具范围。工具调用仍遵循会话配置和用户审批。
- **获取运行状态。** 用 `client.sessions.create()` 返回的会话对象直接调用 `session.prompt({ text })`。重新打开已有会话时用 `client.sessions.byId(sessionId)`。用回执里的 `run.id` 区分本次运行。回执尚无 `run` 或回包丢失时，按原输入 ID 从 `session.getState()` 或后续更新查输入和关联的运行。用 `session.observe({ signal })` 同时读取运行、消息和权限。 [Starter 会话示例](assets/starter/nomi-app.js)
- **展示会话列表中的目标。** 从 `client.sessions.getActivity()` 读取 `goalActivity` 和 `attentionSeq`。目标等待回答时，列表显示后台给出的待处理状态。 [读取活动摘要](references/web-ui.md#会话里的权限后台任务和附件)
- **处理审批和提问。** 会话可以用 `configuration.approvalMode: "ask"` 让需要审批的操作等待用户决定。普通应用用同一个 Client 观察自己获准访问的会话的运行和待处理请求。`Shell`、`Write` 等普通工具审批按用户选择用 `client.permissions.requests.reply()` 提交，`AskUser` 提问用 `requests.answerQuestion()` 提交。两者都使用原请求 ID。应用决定如何把请求交给用户，daemon 核对会话和请求，再决定运行能否继续。 [审批和提问入口](references/web-ui.md#会话里的权限后台任务和附件)

  联调普通应用的工具审批时，使用支持应用回复人工审批的 Nomi 后台。Nomi 1.2.38 可以查到 `Shell` 或 `Write` 的待审请求，提交回复时会返回 `403 resource_unavailable`。

- **把回复交给应用。** `session.waitForRun(run.id)` 返回 `{ run, messages, text }`。先看 `run.status`，再读取助手正文 `text`。需要实时显示时，从 `session.observe()` 按 `message.runId` 取本轮消息，再读取 assistant 消息的文本片段。界面展示、回复保存和后续业务由应用决定。

在 BobanNomi 源码的 `apps/client-docs/examples/node/` 下可参考 `first-run.ts`、`sync-events.ts` 和 `run-with-permissions.ts`。`apps/client-docs/src/content/docs/guides/permissions.mdx` 还演示了 `AskUser` 的单独答复。

需要刷新恢复时，创建前保存会话 ID、创建请求 ID 和原参数，发送前保存输入 ID。刷新后重新握手，核对安装身份和后台数据身份。Starter 用 `client.sessions.getCreationResult()` 查未确认的创建，用 `session.getState()` 按原输入 ID 找 Run ID，再用同一个 `waitForRun()` 读取回复。

应用要调整已有会话的模型或工具时，先用 `session.configuration.get()` 读取有效配置和版本。保存数据范围、会话 ID 和原请求，再调用 `session.configuration.update()` 提交要修改的字段。回包丢失后，在原数据范围用 `session.configuration.getResult()` 查结果。收到版本冲突时重新读取并让用户确认。

后台任务从 `session.jobs` 查询。普通文件用当前 Client 上传到草稿。临时侧聊先打开会话，再用它的 `sessionId` 上传附件。 [会话里的后台任务和附件](references/web-ui.md#会话里的权限后台任务和附件)

## 验收和排查

- 调用失败时记录方法名。`AppHostError` 读 `code` 和 `details.reason`，结果待确认时保留原 `requestId` 查回执。`BobanNomiApiError` 读 `code`、`message` 和可用的 `traceId`。创建会话返回 `result_unknown` 时按原请求查回执，审批返回 `permission_already_resolved` 时读取原决定。Agent 运行失败时记录 Run ID。

- 任务只验收页面展示、路由或热更新时，可以用内置浏览器或普通浏览器走原有 Web 流程。
- 本机目录验收从提供 `workspace-v1` 的应用窗口开始。确认取消选择、列出目录、读取文本，以及刷新后用保存的目录 ID 重新打开。再停止 Agent 后台，检查当前应用仍能列目录和读文本。
- 托管服务验收从已安装的应用启动，观察 `host.service` 的就绪状态并提交一笔业务。页面刷新后用原请求 ID 查结果，完全退出 Nomi 桌面后确认进程已停止。
- 交付可安装 ZIP 时，用实际生成的包在 Nomi 安装并验收本次功能。 [安装包验收](references/build.md#安装验收)
- 加载失败先检查服务地址和页面来源。握手失败先确认打开的是开发窗口，再核对 Nomi、SDK 版本和本次使用的宿主功能。模型列表为空时，先确认目录来自应用传入的 `providers`，还是当前 daemon。模型不可运行时，核对开发窗口连到的 daemon、所选模型以及该会话绑定的网关地址和模型 key 来源。 [模型目录和连接](references/test-model.md)
- 实际验收记录加载地址、Nomi 和 SDK 版本。手动开窗以用户反馈或实际的宿主连接结果为准。Agent 验收从应用实际发送入口追到 `session.prompt()`，确认同一次 Nomi 运行返回回复，并在刷新后核对原会话、运行和回复。切换项目时 Nomi 会先保存旧页面并停止原开发后台。
- 应用接入审批或提问时，从自己的会话触发对应请求，核对原请求 ID、用户决定和同一次运行的后续状态。

交付项目改动、可运行命令和实际验证结果。交付应用包时附上 ZIP 路径、校验结果和实际安装验收情况。
