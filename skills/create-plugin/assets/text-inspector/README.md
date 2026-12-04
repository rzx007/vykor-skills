# Text Inspector 原生插件样例

用户可以从右侧「新建工具标签」菜单打开「文本格式检查」，也可以从助手调用工具后的历史结果打开同一页面。页面可编辑文本、检查格式、勾选问题并生成修复预览。插件 ID 为 `example.text-inspector`，版本为 `1.2.2`。安装需批准 `desktop:render`、`ui:render` 和 `ui:invoke-own-tools`。工具仅处理传入的文本。

`tools/app-tools.mjs` 集中定义检查和预览的名称、参数及结构化结果类型，后台注册和页面调用共用。页面通过 `createPluginAppClient(app).call(textInspectorTools.check, { text })` 调用，仍使用官方 `callServerTool`；结果校验、草稿及错误处理保留原规则。`ui/app-client.mjs` 和 `.d.mts` 是随包分发的自动生成文件，构建时合入离线 HTML，无需引用仓库路径。

检查规则按需展开；无问题时直接显示无需修复。协作优先使用“引用到聊天”，直接发送收在“更多协作操作”中。编辑后旧问题选择失效；新的工具结果会保留当前编辑，只有明确点击“替换当前文本，查看新结果”才替换草稿。

根清单 `.bobannomi-plugin/plugin.json` 注册 `tools/index.mjs` 中的 Native Tools，提供全局工具名 `TextInspectorCheck` 和 `TextInspectorPreview`。

输入示例：

```json
{ "text": "ok  \n\titem\n" }
```

返回结果的 `content[0].text` 是以下 JSON 字符串：

```json
{
  "findings": [
    { "line": 1, "code": "trailing-whitespace" },
    { "line": 2, "code": "tab-indentation" }
  ],
  "truncated": false
}
```

只接受 `text` 字段，长度上限为 100,000 个 UTF-16 代码单元。按 LF 分行并移除行末单个 CR；同行先报告行首制表符，再报告行尾空白。最多返回 100 条问题，存在更多问题时 `truncated` 为 `true`。无效输入由宿主返回 `tool_input_invalid`。

工具只处理传入文本，无文件读写或额外进程调用，因此声明 `safeToRetry: true`。普通检查文字仍只包含问题行号；短文本另附 UI 数据，预览操作会返回修复后的完整文本。同步检查受输入长度限制；它不承诺在同步循环期间及时收到取消消息。


# 插件应用（MCP Apps）

根清单的 `components.desktop` 指向 `ui/desktop.json`。`tools.panel` 声明右侧工具标签，`html` 指向包内的单文件页面。`mcpApp.tools` 引用已注册的检查和预览工具，`showResult: true` 让两种工具的历史结果都能打开该标签。工具参数校验和权限检查沿用 Native Tool 执行流程。

工具保留普通 content 文字，页面数据写 `metadata.appData: { text, findings, truncated }`；宿主把它转为 MCP `structuredContent`。普通业务工具不生成可信 appId、requestId、版本或执行状态。注册 app-only 可见性不代表获得执行权限。

## 页面入口与结果

```js
import { App, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";
const app = new App({ name: "My App", version: "1.0.0" }, {});
function show(result) {
  if (result.isError) throw new Error("工具失败，请查看回执");
  // 校验 structuredContent 后显示；这里不能再次调用工具或保存。
}
app.ontoolresult = show; // 只消费初始/模型主动推送
app.onhostcontextchanged = context => {
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
};
await app.connect();
// 用户明确点击按钮后：主动返回值不会自动触发 ontoolresult。
const result = await app.callServerTool({ name: "TextInspectorCheck", arguments: { text: "hello " } });
show(result);
```

先登记通知再调用 `connect()`。初次从菜单打开时显示空表单。错误、选区和 48,000 字节的交互边界见 [页面源码](ui/panel.mjs)。宿主主题变化时保留当前输入。

## 可见上下文与普通消息

`app.updateModelContext({ content: [{type:"text",text}], structuredContent: selection })` 把明确选中的内容加入原会话可见条目；不覆盖输入框，也不自动发送。普通发送时仍重新检查来源、授权和版本。用户可移除条目。

`app.sendMessage({ role:"user", content:[{type:"text",text}] })` 经宿主确认后发送普通用户消息，成功保持应用打开。只支持文本角色 user，不发送主输入框已有草稿。先检查 `app.getHostCapabilities()` 的 message/updateModelContext 能力。消息总共最多 4096 个 Unicode 字符；上下文结构化 JSON 最多 32 KiB。只携带必要选区，超限提示用户减少选择，不静默裁剪。

工具参数最多 64 KiB、Native appData 最多 256 KiB、MCP 结果最多 1 MiB、HTML 最多 16 MiB、资源解码总量最多 8 MiB。样例原文 JSON UTF-8 超过 48,000 字节时仍返回文字检查结果，省略交互数据。

## 构建、安装和更新

作者复制完整目录后执行 `npm ci`（首次新建锁文件用 `npm install`）和 `npm run build`。package.json/package-lock.json 锁定官方 `@modelcontextprotocol/ext-apps` 1.1.2，以 esbuild 正常打包模块。依赖准备需要 npm 或本地缓存；安装产物 `ui/panel.html` 是完整离线单文件，安装时不构建，也不下载依赖。不得分发 node_modules、使用 CDN、外部脚本/字体或私有页面 SDK。

修改源码后重建 HTML，增加插件版本，再以同一插件 ID 重新导入。用户在安装时批准本次申请的权限。宿主在每次工具执行时仍检查实际权限、角色和运行环境。

## 常驻页面边界

切换面板或会话仅隐藏同一 iframe，保留输入和光标。隐藏脚本不能发起新工具、消息或上下文请求；已发送工作继续结算。取消、丢响应和 unknown 不自动重放。unknown 持久阻止后续工具和消息，重开不能解除。

官方 1.1.2 的实验能力 schema 会剥离自定义 namespace，当前不装配 widgetState。窗口关闭或重启不保证表单恢复；跨重启业务数据由插件自行使用原 dataDir 保存。页面没有 Node、preload、父 DOM、文件、网络、子 frame、任意 IPC 或剪贴板权限。不要手写通信协议或用 innerHTML 渲染用户数据。
