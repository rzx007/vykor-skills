# 工作台插件槽位

使用 `components.desktop` 在 Nomi 工作台放置页面、入口按钮、浮窗或外观预设。需要接收工具结果、调用工具或引用选区时，在 `conversation.view` 或 `tools.panel` 的页面条目中填写 `mcpApp`。 [接入 MCP Apps](plugin-apps.md)

## 最小侧栏页面

在作者的插件工程里保存 `.bobannomi-plugin/plugin.json`。

```json
{
  "schemaVersion": 1,
  "id": "example.my-workbench",
  "name": "my-workbench",
  "version": "1.0.0",
  "license": "MIT",
  "description": "从工作台侧栏打开一个独立页面。",
  "components": { "desktop": "./ui/desktop.json" },
  "permissions": { "desktop": ["render"] }
}
```

保存 `ui/desktop.json`。其中的 HTML 路径相对于插件根目录，因此这里使用 `./ui/workbench.html`。

```json
{
  "schemaVersion": 1,
  "slots": {
    "main.page": [
      {
        "id": "workbench",
        "title": "我的工作台",
        "html": "./ui/workbench.html",
        "navigation": { "position": "sidebar", "icon": "M3 3H10V12H3Z M14 3H21V9H14Z M3 16H10V21H3Z M14 17L17 20L22 14" }
      }
    ]
  }
}
```

这个例子只需要批准 `desktop:render`。发行自己的插件时，将 `license` 和根目录的 `LICENSE` 对齐。安装启用后，点击工作台左侧栏的「我的工作台」。

### 侧栏单色图标

在 `desktop.json` 的 `navigation.icon` 中填写内置名称（`layout-dashboard`、`panels-top-left`、`book-open`）或直接填 SVG 路径。独立页和带侧栏入口的会话应用用同一种写法。

- 值为 24×24 画布上的 SVG 路径数据，最长 2048 个字符。从 `M` 开始，每段显式写出绝对指令 `M L H V Q C Z` 之一，坐标用 0 到 24 的十进制数，空格或逗号分隔。
- 工作台统一绘制无填充、圆角的单色线条，颜色随主题和导航状态变化。不要传完整 SVG、文件路径或网络地址。
- 直接填写的路径优先于旧包的 `metadata.sidebarIcons`。以 `M` 开头的路径无效时显示 `layout-dashboard`。市场卡片的彩色 `icon` 独立设置。

**兼容旧客户端**　旧版只接受内置名称，直接打包上面的路径会导致入口校验失败。若要共用一个 ZIP，在打包时将路径复制到包内 `.bobannomi-plugin/plugin.json` 的 `metadata.sidebarIcons.workbench`（键为入口 ID），再将包内 `navigation.icon` 写成 `layout-dashboard`。源码只维护原来的路径。旧客户端使用内置图标，支持单色图标的客户端读取路径。

## 远程页面与接口

侧栏主页 `main.page`、会话页 `conversation.view`、工具面板 `tools.panel`、浮窗 `shell.floating`、设置页 `settings.extension` 和起始页造型 `start.visual` 使用相同的页面声明。桌面工作台统一用 WebView 加载。每个普通页面在 `html` 和 `url` 里选一个。按钮、主题、品牌、纯图片及 MCP Apps 不接受这些联网字段。

```json
{
  "schemaVersion": 1,
  "slots": {
    "tools.panel": [{
      "id": "board",
      "title": "任务看板",
      "url": "http://localhost:5173/board",
      "network": { "allowedOrigins": ["https://api.example.com"] }
    }]
  }
}
```

1. 沿用上面的插件根清单，保留 `desktop:render`。启动本机前端，填入桌面所在电脑可达的页面地址。HTTP 仅用于 localhost、127.0.0.1、[::1]，其他主机用 HTTPS。部署前确认正式地址，不能将开发者的 localhost 当成用户能访问的站点。
2. 把 [Plugin View SDK](../assets/plugin-view/index.mjs) 加进前端工程，每个文档只调用一次 `connectDesktopHost()`。同源脚本、样式、图片、API 和同主机端口的 WebSocket 可用。使用 Vite 时保持热更新连接同源。整页刷新后重新连接。
3. 两种入口需要额外接口时，在该条目声明 `network.allowedOrigins`，最多 16 个来源。每项只含协议、主机与可选端口。用 `fetch` 调用。远程页面保留跨域检查，请让 API 允许页面来源或使用同源代理。不要从 API 域加载脚本，不依赖跨站跳转或弹窗。
4. 明确告知用户远程页面可独立更新，首次打开和来源变化需要确认。不要在 URL 中写令牌。读取会话内容和账号需要额外授权。远程页面只打包清单和其他本地资源，确认实际部署可访问。普通浏览器只支持离线页面。

打包前按[本机地址检查](verification.md#本机地址检查)核对 `url` 和 `network.allowedOrigins`。例如页面已经换成线上 HTTPS 站点，但 API 仍指向 `http://127.0.0.1:3000`，安装者就需要在自己的电脑上启动 3000 端口的服务。

### 外链图片

需要显示来自不同站点的图片时，在对应的 `html` 或 `url` 页面条目中单独申请，保留其他页面的原权限。

```json
{
  "network": { "externalImages": true }
}
```

- 用户授权后用 `<img src="https://images.example.com/a.png" alt="示例">`。跨站 API 另在同一对象声明 `allowedOrigins`。不要为每个图片站点申请接口权限，也不要用 `fetch` 下载。此字段不用于 MCP Apps。
- 仅支持公网 HTTPS 的 PNG、JPEG、GIF 和 WebP，每张最多 8 MiB，下载限时 15 秒，最多跳转 5 次。每次跳转都要满足公网 HTTPS 要求，图片内容类型需与文件头一致。页面或沙箱自行设置了内容安全策略时，`img-src` 需放行目标 HTTPS 图片来源及 `bobannomi-plugin-view:` 中转协议。保留原有脚本、接口限制和失败占位。
- 宿主不转发 Cookie、Authorization 或 Referer。图片提供方仍能通过 IP 和唯一 URL 判断内容是否被打开。不要在地址中附加令牌、账号或正文。对邮件等第三方 HTML，先清理内容，用户选择「显示外部图片」后再设置外链 `src`、`srcset` 和背景图。页面授权不能代替单条内容的显示选择。

## 获取 SDK 并构建离线页面

把本 Skill 的 [`assets/plugin-view/index.mjs`](../assets/plugin-view/index.mjs) 复制到插件工程的 `vendor/plugin-view.mjs`。它由同一版本宿主的 `@bobannomi/plugin-view` 源码生成，可以在独立工程构建。若目标桌面版本需要不同的 SDK，从维护者获取匹配的 TGZ，或在该版本源码根目录运行 `pnpm -C packages/plugin-view pack`。构建前固定所用文件，安装包只交付构建后的 HTML 等声明资源。

```sh
npm init -y
npm install --save-dev --save-exact esbuild@0.25.12
```

保存 `page.mjs`。每个隔离页面只连接一次宿主。

```js
import { connectDesktopHost } from "./vendor/plugin-view.mjs";

const status = document.querySelector("#status");
try {
  const view = await connectDesktopHost();
  const { placement } = await view.host.describe();
  status.textContent = `已连接到工作台 (${placement})`;
} catch (error) {
  status.textContent = `连接失败。${error.message}`;
}
```

保存 `build-page.mjs`，将构建好的脚本内联到声明中的 HTML。

```js
import { writeFile } from "node:fs/promises";
import { build } from "esbuild";

const { outputFiles: [bundle] } = await build({
  entryPoints: ["page.mjs"],
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  charset: "utf8",
  write: false,
});
const script = bundle.text.replace(/<\/script/gi, "<\\/script");
await writeFile("ui/workbench.html", `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<title>我的工作台</title>
<p id="status" role="status">正在连接工作台…</p>
<script type="module">${script}</script>
</html>`);
```

运行 `node build-page.mjs` 后，按[验证与交付](verification.md#工作台槽位验收)检查清单、产物和安装。桌面工作台用隔离的 `<webview>` 加载离线 HTML，普通浏览器里的工作台使用沙箱 iframe。使用 React 时也把 React 和 React DOM 一起打进 HTML。将 CSS、依赖和页面图片内联。槽位中另行声明的预览图和品牌图按清单路径随包交付。

## 在系统浏览器打开链接

在侧栏页面的 `main.page` 条目中声明目标来源和桌面操作。

```json
{
  "network": { "allowedOrigins": ["https://records.example.com"] },
  "desktopActions": ["links.openExternal"]
}
```

用户批准后，从按钮的点击回调调用 `await view.links.openExternal({ url: "https://records.example.com/record/42" })`。链接须使用 HTTPS，来源包含端口并与批准记录一致，且不能带用户名或密码。可以保留查询参数和 URL 片段。用 `view.host.describe()` 的 `methods` 检查宿主是否提供 `links.openExternal`，并在调用失败时向用户展示错误。

## 可存档的全局浮窗

沿用上面的根清单、SDK 和构建脚本。把 `ui/desktop.json` 换成以下内容，从插件详情的「显示位置 → 全局浮窗」打开。省略 `followSession`，同一浮窗跨会话使用。连接和小型状态读写只需批准 `desktop:render`。

```json
{
  "schemaVersion": 1,
  "slots": {
    "shell.floating": [{ "id": "counter", "title": "存档计数器", "html": "./ui/workbench.html" }]
  }
}
```

在构建脚本的 HTML 中保留 `#status`，在 `<script>` 前加 `<button id="increment" disabled>计数加一并保存</button>`。将 `page.mjs` 改为以下代码。只有宿主明确返回 `null` 时才初始化新进度。

```js
import { connectDesktopHost } from "./vendor/plugin-view.mjs";

const status = document.querySelector("#status");
const increment = document.querySelector("#increment");

async function start() {
  const view = await connectDesktopHost();
  const { methods } = await view.host.describe();
  if (!methods?.includes("state.read") || !methods?.includes("state.write")) {
    throw new Error("目标工作台未开放页面存档");
  }
  const saved = await view.state.read();
  if (saved !== null && (!Number.isSafeInteger(saved?.count) || saved.count < 0)) {
    throw new Error("无法读取已有计数，保留原存档");
  }

  let count = saved === null ? 0 : saved.count;
  status.textContent = `已连接。计数 ${count}`;
  increment.disabled = false;
  increment.onclick = async () => {
    increment.disabled = true;
    status.textContent = "正在保存…";
    const next = count + 1;
    try {
      await view.state.write({ count: next });
      count = next;
      status.textContent = `已保存。计数 ${count}`;
      increment.disabled = false;
    } catch (error) {
      status.textContent = `保存未确认。请重新打开查看存档。${error.message}`;
    }
  };
}

start().catch(error => { status.textContent = `浮窗初始化失败。${error.message}`; });
```

工作台以沙箱加载页面。使用宿主状态保存小型进度，页面里的 `localStorage` 和 IndexedDB 只能用于普通浏览器预览。每份 JSON 序列化后最多 32,768 个 UTF-16 代码单元。在可见页面的操作完成时保存，等待宿主回执后再显示成功。保存失败或读回失败时保留已有存档和未保存进度，先核对读回结果再重试。关闭时才写入，可能遇到页面已经失效。

在同一安装包、批准权限和工作台数据目录中验证关闭、重开和重启恢复。包内容、贡献 `id`、`stateVersion`、会话绑定或权限变化都可能切换存档空间。跨版本迁移或大量业务数据应单独设计。 [槽位验收](verification.md#工作台槽位验收)

## 选择槽位和能力

| 槽位 | 工作台入口或行为 |
| --- | --- |
| `main.page` | 侧栏独立页面。`navigation.position` 为 `sidebar`，`navigation.icon` 支持[内置名称与单色路径](#侧栏单色图标)。 |
| `conversation.view` | 会话内标签页。 |
| `tools.panel` | 右侧工具标签，可单独关闭。同会话内切换工具保留页面状态。 |
| `conversation.header.actions` | 会话头部的入口按钮。 |
| `composer.above`、`composer.toolbar.left`、`composer.toolbar.right` | 输入框外上方、输入框工具栏左侧和右侧的入口按钮。 |
| `settings.extension` | 已安装插件详情中的设置页面。 |
| `shell.floating` | 已安装插件详情中的工作台浮窗。需要随会话切换时声明 `followSession: true`。 |
| `appearance.theme`、`start.visual`、`shell.brand` | 「设置 → 外观」里的主题、起始页造型和应用内品牌。 |

会话应用可在 `conversation.view` 的 MCP Apps 条目声明
`"navigation": { "position": "sidebar", "icon": "panels-top-left" }`。
工作台将入口放在左侧应用导航，点击后打开该应用的专用会话。普通会话
不显示该应用的标签。需要会话顶部入口时省略 `navigation`。

每个贡献的 `id` 在同一插件内唯一。头部和输入框按钮用 `icon`、`title` 和 `targetId`，由工作台绘制。`targetId` 指向同一插件的 `conversation.view` 或 `tools.panel`。

根清单的 `permissions.desktop` 声明显式的 `render` 和所需动作。会话视图、工具标签及 `followSession: true` 的浮窗在各自的 `capabilities` 中声明要用的动作。安装时用户逐项批准。页面用 `view.host.describe()` 返回的 `methods` 和 `capabilities` 决定哪些功能可用，并处理请求途中权限失效。`session.readSummary` 读取摘要，`session.readContent` 读取可见消息和工具记录，`navigation.revealMessage` 还需要读取内容权限。切换会话或收到需重载的会话更新时，重新读取并弃用原分页游标。

在用户操作时调用 `view.composer.insert({ text })`。工作台显示实际文本请用户确认，确认后追加到原会话草稿，用户仍需自行发送。取消或请求失败时保留插件中的输入，由用户决定是否重试。工具标签隐藏时，暂停要求页面可见的操作。切换会话时，绑定原会话的页面及其未完成请求会失效。关闭页面、停用、卸载或升级撤权时也要处理未完成请求失效。

## 外观预设

主题可以用 `colors.light` 和 `colors.dark` 各自设置 `background`、`foreground`，也可以声明受支持的 `uiFont`、`codeFont`。品牌使用 `name` 或 `image`，作用于工作台界面。起始页造型用 `image`、`html` 或 `url`，可加静态 `cover` 用于预览。品牌图片和预览封面用单帧 PNG 或 WebP。

隔离页面用 `view.context.subscribe(listener)` 获取主题和 `reducedMotion` 的初始值及后续变化。含动效的起始页 HTML 如果声明 `supportsReducedMotion: true`，就要按 `reducedMotion` 停止连续动效，保留可见静态画面。页面给输入和按钮设置清晰的标签，支持键盘操作和可见焦点。


## 联网主页与提醒

仅侧栏主页 `main.page` 可以声明 `account.current` 和 `desktopActions`。包内 HTML 获准联网后，目标服务可以省略 CORS 响应头。远程页面的接口规则见[远程页面与接口](#远程页面与接口)。页面用 `view.account.current()` 读取有效令牌，发送到已核对的账号服务。

如需在系统浏览器打开链接，在 `desktopActions` 声明 `links.openExternal`，并在 `network.allowedOrigins` 列出允许打开的 HTTPS 来源。用户在当前可见的插件页面操作时，调用 `view.links.openExternal({ url })`。宿主核对当前页面、用户操作和已批准来源，再用系统浏览器打开完整链接。

页面自己判断什么时候提示，并调用 `view.notifications.show({ id, title, body, data })`。Nomi 收录到工作台铃铛，按设置显示系统提醒。用户从任一入口点击时，`view.notifications.onClick(callback)` 只收到一次 `{ id, data }`，插件在回调里处理页面导航。关闭页面或撤销授权时，Nomi 清除这批通知。

配套宿主源码中的 `examples/plugins/workbench-slots/` 是纸鹤任务助手示例，可用 `--reduced` 生成减少申请权限的升级包。`plugins/session-trajectory/` 展示会话消息分页、工具记录和定位原消息。完整契约和 SDK 源码分别位于 `packages/plugin-contracts/src/manifest/desktop.ts` 与 `packages/plugin-view/`。
