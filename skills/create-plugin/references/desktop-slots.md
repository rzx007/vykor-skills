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
        "navigation": { "position": "sidebar", "icon": "layout-dashboard" }
      }
    ]
  }
}
```

这个例子只需要批准 `desktop:render`。发行自己的插件时，将 `license` 和根目录的 `LICENSE` 对齐。安装启用后，点击工作台左侧栏的「我的工作台」。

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

运行 `node build-page.mjs` 后，按[验证与交付](verification.md#工作台槽位验收)检查清单、产物和安装。工作台用沙箱 iframe 加载 HTML。使用 React 时也把 React 和 React DOM 一起打进 HTML。将 CSS、依赖和页面图片内联。槽位中另行声明的预览图和品牌图按清单路径随包交付。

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
| `main.page` | 侧栏独立页面。`navigation.position` 为 `sidebar`，图标可用 `layout-dashboard`、`panels-top-left`、`book-open`。 |
| `conversation.view` | 会话内标签页。 |
| `tools.panel` | 右侧工具标签，可单独关闭。同会话内切换工具保留页面状态。 |
| `conversation.header.actions` | 会话头部的入口按钮。 |
| `composer.above`、`composer.toolbar.left`、`composer.toolbar.right` | 输入框外上方、输入框工具栏左侧和右侧的入口按钮。 |
| `settings.extension` | 已安装插件详情中的设置页面。 |
| `shell.floating` | 已安装插件详情中的工作台浮窗。需要随会话切换时声明 `followSession: true`。 |
| `appearance.theme`、`start.visual`、`shell.brand` | 「设置 → 外观」里的主题、起始页造型和应用内品牌。 |

每个贡献的 `id` 在同一插件内唯一。头部和输入框按钮用 `icon`、`title` 和 `targetId`，由工作台绘制。`targetId` 指向同一插件的 `conversation.view` 或 `tools.panel`。

根清单的 `permissions.desktop` 声明显式的 `render` 和所需动作。会话视图、工具标签及 `followSession: true` 的浮窗在各自的 `capabilities` 中声明要用的动作。安装时用户逐项批准。页面用 `view.host.describe()` 返回的 `methods` 和 `capabilities` 决定哪些功能可用，并处理请求途中权限失效。`session.readSummary` 读取摘要，`session.readContent` 读取可见消息和工具记录，`navigation.revealMessage` 还需要读取内容权限。切换会话或收到需重载的会话更新时，重新读取并弃用原分页游标。

在用户操作时调用 `view.composer.insert({ text })`。工作台显示实际文本请用户确认，确认后追加到原会话草稿，用户仍需自行发送。取消或请求失败时保留插件中的输入，由用户决定是否重试。工具标签隐藏时，暂停要求页面可见的操作。切换会话时，绑定原会话的页面及其未完成请求会失效。关闭页面、停用、卸载或升级撤权时也要处理未完成请求失效。

## 外观预设

主题可以用 `colors.light` 和 `colors.dark` 各自设置 `background`、`foreground`，也可以声明受支持的 `uiFont`、`codeFont`。品牌使用 `name` 或 `image`，作用于工作台界面。起始页造型用 `image` 或离线 `html`，可加静态 `cover` 用于预览。品牌图片和预览封面用单帧 PNG 或 WebP。

隔离页面用 `view.context.subscribe(listener)` 获取主题和 `reducedMotion` 的初始值及后续变化。含动效的起始页 HTML 如果声明 `supportsReducedMotion: true`，就要按 `reducedMotion` 停止连续动效，保留可见静态画面。页面给输入和按钮设置清晰的标签，支持键盘操作和可见焦点。

配套宿主源码中的 `examples/plugins/workbench-slots/` 是纸鹤任务助手示例，可用 `--reduced` 生成减少申请权限的升级包。`plugins/session-trajectory/` 展示会话消息分页、工具记录和定位原消息。完整契约和 SDK 源码分别位于 `packages/plugin-contracts/src/manifest/desktop.ts` 与 `packages/plugin-view/`。
