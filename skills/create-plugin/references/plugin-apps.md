# 插件应用（MCP Apps）

MCP Apps 是页面与宿主之间的标准交互协议。页面用官方 App SDK 请求工具、接收结果和引用选区，宿主负责展示和授权。选择 `conversation.view` 会话标签或 `tools.panel` 右侧标签，再在那一条[槽位声明](desktop-slots.md#选择槽位和能力)内填写 `mcpApp`。

根清单通过 `components.desktop: "./ui/desktop.json"` 指定槽位文件，并声明 `permissions.desktop: ["render"]`。两份清单的 `schemaVersion` 都是 1。新工程使用页内声明，已有 `components.apps` 插件继续从默认右侧位置打开。使用 `scripts/create-plugin.mjs --backend native|mcp` 生成天气工程时，选择其中一种后台即可。

## 两种后台的制作与运行流程

| 项目 | Native Tool＋MCP Apps | MCP 服务＋MCP Apps |
| --- | --- | --- |
| 后台接口 | BobanNomi 的 registerTools / invoke | 标准 MCP 的工具和资源接口 |
| 根清单组件 | `components.tools` 和 `components.desktop` | `components.mcpServers` 和 `components.desktop` |
| 页面来源 | 槽位的 `html` 指向包内 HTML | `mcpApp.resourceUri` 指向 `resources/read` 提供的 HTML |
| 工具关联 | 槽位里的 `mcpApp.tools`，其中 `showResult` 关联工具结果 | 工具元数据 `_meta.ui.resourceUri` 与槽位的资源地址一致 |
| 页面数据 | metadata.appData，由宿主转换 | MCP 结果 structuredContent |
| 执行进程 | 原 Tool Host 子进程 | MCP 服务进程；模板通过 stdio 启动 |

### Native Tool＋MCP Apps

1. 实现 `registerTools`，返回真实工具名、inputSchema 和 invoke；根清单声明工具入口。
2. 在槽位条目内写 `html` 和 `mcpApp.tools`。填写实际注册的工具名和 `visibility`。需要把 Agent 的工具结果送到这个页面时，为该工具加 `showResult: true`，并将该工具只声明在接收结果的这一页。宿主从插件 ID 和槽位 ID 生成页面资源地址。
3. 构建离线页面和 Native 工具，安装时批准页面及实际工具所需权限。
4. 宿主在声明的槽位显示已隔离的 HTML。页面使用官方 App SDK。
5. 页面调用路径为页面 → 宿主校验 → Native 适配 → Tool Host／Guard → invoke → 业务代码。
6. 文字放 `content`，页面数据放 `metadata.appData`；宿主转为 `structuredContent` 后返回。

Native 的适配只发生在宿主内部，页面协议仍是标准 MCP Apps，无需额外 MCP 服务。Native Tool 指工具接口，不指操作系统原生界面。

```json
{
  "schemaVersion": 1,
  "slots": {
    "conversation.view": [
      {
        "id": "inspection",
        "title": "巡检报告",
        "html": "./dist/ui/inspection.html",
        "mcpApp": {
          "tools": [
            { "tool": "InspectProject", "visibility": ["model", "app"], "showResult": true },
            { "tool": "SaveInspectionDraft", "visibility": ["app"], "authorization": "plugin-data-write" }
          ]
        }
      }
    ]
  }
}
```

### MCP 服务＋MCP Apps

1. 实现标准 MCP 工具、资源列表与读取接口；根清单指向 MCP 服务配置。
2. 工具通过 `_meta.ui.resourceUri` 关联页面，并声明 `visibility`。页面资源类型为 `text/html;profile=mcp-app`。
3. 在槽位条目内写 `mcpApp: { "server": "project-inspector", "resourceUri": "ui://project-inspector/report" }`。服务名来自同插件的 MCP 配置。页面 HTML 由服务读取。
4. 构建服务入口和离线页面，安装批准后由宿主启动服务。天气模板使用 stdio，即进程标准输入输出。
5. 宿主用 `resources/read` 取得 HTML，在宿主沙箱运行；HTML 不在服务进程内运行。
6. 页面调用路径为页面 → 宿主校验 → MCP Client → `tools/call` → 服务业务代码，结果直接带 `structuredContent`。

页面与宿主通过 postMessage 上的 JSON-RPC 通信；宿主与 MCP 服务通过另一段 MCP 连接通信。页面不直接连 stdio，也不直接请求天气网站。MCP 后台接口可由其他兼容客户端使用；展示页面还需要目标宿主支持 MCP Apps，安装与授权仍按目标宿主规则。

两版天气工程都从 `plugin.config.json` 生成工具名。Native 用宿主 context 取得数据目录、会话和工作区，MCP 用宿主注入的环境变量取得这些值。MCP 服务发布的资源地址为 `ui://<name>/panel`。两版模板和随 Skill 分发的文本检查示例都将页面和 `mcpApp` 一起声明在 `tools.panel`。 [文本检查示例](../assets/text-inspector/README.md)

Native 工具保留普通 `content` 文字，页面数据写入 `metadata.appData`，宿主将它转成 MCP `structuredContent`。普通业务工具不生成可信 appId、requestId、控制版本或宿主执行状态。业务文档 revision 与 operationId 可以由业务维护，不能冒充宿主回执。app-only 可见性只限制调用入口，不能单独授予执行权限。

## 页面入口与结果

工具声明页面关联后，宿主才知道应把结果送到哪里。单纯返回 JSON、HTML 或文字，不等于注册了页面。

| 谁发起 | 页面要写的逻辑 | 宿主怎样反馈 |
| --- | --- | --- |
| Agent 调用工具 | connect 前注册 app.ontoolresult，校验并渲染数据 | 原结果返回 Agent；可信成功结果按原会话、插件、后台关联推给页面 |
| 用户点击按钮 | 绑定事件，await app.callServerTool，处理返回值和错误 | 结算原 Promise；不重复触发 ontoolresult |
| 用户直接打开页面 | 先显示页面，按可用的结果或已授权的只读资源加载数据 | 需要调用工具的读取还要经过当前会话的接单检查 |

实时结果可以准备或更新常驻页面，工作摘要优先提示新事项。点击具名入口会定位到已声明的槽位。历史消息渲染时保留入口，用户主动打开时才定位页面。查看已打开应用的旧结果会保留页面当前正文。

Agent 使用原会话工具调用链，不先向页面发请求。页面操作则由宿主创建工具 Run（一次执行记录）；两条路径复用实际工具，继续接受各自的权限与来源检查。

### Agent 运行时打开页面

`app.connect()` 完成页面和宿主的连接，`canInvokeTools` 说明工具权限和可用性。用户从工具结果打开页面时，Agent 可能仍在输出。同一会话的 Agent 执行与应用工具调用按顺序处理，业务上只读的 `callServerTool` 也要经过接单检查。

- 先渲染 `ontoolresult` 已收到的数据。有已授权的只读资源时走 `resources/read`，例如天气模板的 MCP 后台。需要调用 Native 读取工具时，显示加载状态。
- 遇到忙碌时，用 `error.data.code === "plugin_app_busy"` 和 `error.data.notAccepted === true` 确认这次读取未接单，再在页面可见期间短暂重试。页面隐藏或关闭时停止发送。重试用完后保留「读取新版」入口。天气模板的 [Native 读取示例](../templates/weather-travel/ui/view.mjs) 在忙碌回包后等 500 毫秒，最多重试 10 次。
- 这里的自动重试只用于读取页面数据。写入或导出的结果未知时，保留用户输入并查询原操作回执。错误文本和 MCP 错误编号仅供显示与诊断。

下面是按钮接线示意，省略渲染和错误界面；`names` 使用生成工程的真实工具名，不能硬编码另一插件的工具名称。

```js
import { App, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";
import { names } from "../src/identity.mjs";
const app = new App({ name: "My Weather", version: "1.0.0" }, { availableDisplayModes: ["fullscreen"] });
function show(result) {
  if (result.isError) throw new Error("工具失败，请查看回执");
  // 校验 structuredContent 后显示；这里不能再次调用工具或保存。
}
app.ontoolresult = show; // Agent 结果；必须在 connect 前注册。
app.onhostcontextchanged = context => {
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
};
await app.connect();
document.querySelector("#read-plan").addEventListener("click", async () => {
  try {
    const result = await app.callServerTool({ name: names.ReadPlan, arguments: {} });
    show(result); // 主动返回值不会自动触发 ontoolresult。
  } catch (error) {
    // 显示失败或待核实状态，保留输入；不直接重放写入。
  }
});
```

必须先登记通知再 connect。直接打开页面时主动读取真实文档与收藏，未取到天气前显示搜索入口，不伪造天气结果。天气模板的页面源码在 `templates/weather-travel/ui/`。主题通过官方 hostContext 更新，不清空输入；沿用宿主颜色与字体，以黑白灰、清晰日期与带单位的数值组织信息，支持键盘及减少动态效果。遵循所在项目的样式查看约定，不因接入页面自动搭建预览或截图。

天气 MCP 服务还可订阅备忘与收藏资源。资源变更通知只说明数据已变化，页面仍要读取最新资源、检查版本并保留本地草稿。MCP Apps 不会自动实现保存、冲突合并或表单持久化，这些由插件业务负责。

## 插件数据的有限自动保存

根清单声明 `permissions.pluginData: ["write"]`，安装时批准 `pluginData:write`。在 Native 页面的 `mcpApp.tools` 中，为明确的 app-only 保存工具加 `authorization: "plugin-data-write"`，需要调整参数大小时设置 `maxArgumentsBytes`。使用 MCP 服务时，在同一个页面的 `mcpApp.toolPolicies` 中填写这些策略。同一服务的所有页面共用工具策略，清单须给出一致的策略。工具名使用实际注册名。

```json
{
  "toolPolicies": [
    { "tool": "MyWeatherSavePlanDraft", "authorization": "plugin-data-write", "maxArgumentsBytes": 65536 },
    { "tool": "MyWeatherSetFavorite", "authorization": "plugin-data-write", "maxArgumentsBytes": 65536 }
  ]
}
```

这只允许页面把已编辑的备忘、收藏保存到当前插件数据目录。保存工具不接收 URL、后台地址、数据目录、会话或文件路径，不读取网络，不导出工作区文件。模型工具 `ApplyPlanOperations` 和导出工具 `ExportPlan` 不加这项策略，继续使用普通确认。不能给模型可见工具或任意网络/文件操作套上自动保存权限。

页面同一时刻只发送一次保存，收到 `saved: true` 且 operationId、文档和 revision 匹配的业务回执后才标成已保存。在途请求之后的新输入继续留在本地，不能被旧结果覆盖。后台将新版本和操作回执原子写入 SQLite：同 operationId 同参数返回原结果，异参数拒绝。

冲突时显示最新文档并保留收到的草稿；迟到回复不降低已知版本，读到相同版本不取消自动保存。用户明确采用新版时，通过同一有限保存工具确认清除后台冲突草稿，收到回执后再显示成功。错误或 unknown 时保留当前输入，不自动重试写入。恢复时只查询原 operationId 的 `GetOperation`，不能换 ID 重放；没有回执也不能推断失败。导出文件已发布但后续回执提交失败时，`operation_outcome_unknown` 同样进入待核实状态。如果宿主仍阻止调用，就显示待确认状态并继续保留草稿。收藏持久化并按插件共享，天气缓存只保留在后台实例内存；出行文档、回执和冲突草稿按会话隔离。只有后台收到并保存的数据可承诺恢复，尚未送达后台的最后输入不能保证跨关闭或重启恢复。

## 可见上下文与普通消息

`app.updateModelContext({ content: [{type:"text",text}], structuredContent: selection })` 把明确选中的内容加入原会话可见条目；不覆盖输入框，也不自动发送。普通发送时仍重新检查来源、授权和版本。用户可移除条目。

天气模板的出行选区包含 documentId、revision 和条目 ID；文档版本变化后旧选区不能直接作为写入依据，模型先读取最新文档。天气选区保留地点、日期、来源和时区，不能把引用操作当成修改或导出授权。

`app.sendMessage({ role:"user", content:[{type:"text",text}] })` 经宿主确认后发送普通用户消息，成功保持应用打开。只支持文本角色 user，不发送主输入框已有草稿。先检查 `app.getHostCapabilities()` 的 message/updateModelContext 能力。消息总共最多 4096 个 Unicode 字符；上下文结构化 JSON 最多 32 KiB。只携带必要选区，超限提示用户减少选择，不静默裁剪。

工具参数默认最多 64 KiB；精确工具的 `toolPolicies.maxArgumentsBytes` 可以声明符合宿主硬上限的有限值，仍应按实际业务设限。Native appData 最多 256 KiB、MCP 结果最多 1 MiB、HTML 最多 16 MiB、资源解码总量最多 8 MiB。Text Inspector 进阶参考在原文 JSON UTF-8 超过 48,000 字节时仍返回文字检查结果并省略交互数据；这个阈值不是所有插件的通用要求。

## 构建、安装和更新

作者生成独立工程后使用 Node.js 24 执行 `npm ci` 和 `npm run build`。package.json/package-lock.json 锁定官方 `@modelcontextprotocol/ext-apps` 1.1.2，以 esbuild 打包页面；MCP 另将官方 SDK 1.29.0 打包进服务入口。依赖准备需要 npm 或本地缓存，默认工程最终安装的 `dist/ui/panel.html` 是单文件，后台入口也已构建，安装时不构建、不下载依赖。不得分发 node_modules、使用 CDN、外部脚本/字体或私有页面 SDK。完整检查和打包见 [验证与交付](verification.md)。

修改源码后重建 HTML，增加插件版本，按原 install-local/重新导入流程升级。安装时会检查 `desktop:render`、`ui:render`、`ui:invoke-own-tools` 以及工具实际所需权限。调用时仍检查角色和环境约束。

## 常驻页面边界

切换面板或会话仅隐藏同一 iframe，保留输入和光标。隐藏脚本不能发起新工具、消息或上下文请求；已发送工作继续结算。取消、丢响应和 unknown 不自动重放。unknown 持久阻止后续工具和消息，重开不能解除。

官方 1.1.2 的实验能力 schema 会剥离自定义 namespace，当前不装配 widgetState。窗口关闭或重启不保证表单恢复；跨重启业务数据由插件自行使用原 dataDir 保存。页面没有 Node、preload、父 DOM、文件、网络、子 frame、任意 IPC 或剪贴板权限。不要手写通信协议或用 innerHTML 渲染用户数据。

页面通过官方 `App` 构造函数的 `availableDisplayModes` 声明显示模式。未声明时宿主按 inline 处理。`tools.panel` 和 `conversation.view` 决定页面出现的位置，iframe 和草稿由同一份页面实例持有。切回聊天或收起右侧面板时会隐藏页面。
