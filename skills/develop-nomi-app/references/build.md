# Nomi 应用 ZIP 交付规范

Nomi 安装的是 ZIP 中的清单和运行资源。已有项目可沿用自己的框架、包管理器和构建命令，把实际产物整理成下面的包结构。

## ZIP 根目录

打开 ZIP 后应直接看到唯一的 `app.manifest.json`，以及清单引用的包内资源。归档时选中入包目录中的内容，保留每个文件相对于 ZIP 根目录的位置。

包内页面的典型布局如下。

```text
com.example.nomi-app-0.1.0.zip
  app.manifest.json
  ui/
    index.html
    assets/
      app.js
      app.css
```

包内路径统一用 `/`，以 ZIP 根目录为起点。使用未加密的 ZIP，压缩方式用 STORE 或 DEFLATE。绝对路径、`..`、软链接、重复路径以及仅大小写或 Unicode 写法不同的同名路径会被拒绝。安装器限制 ZIP 和单个文件各为 100 MiB，解包总量为 250 MiB，文件和目录合计最多 5000 项。只收集运行需要的页面、服务和资源，把 `.env.local`、密钥和业务数据留在部署环境。

## 应用清单

下面是一个最小的包内页面清单。实际交付时填写应用自己的 ID、名称、版本和权限。

```json
{
  "schemaVersion": 1,
  "id": "com.example.nomi-app",
  "name": "示例应用",
  "version": "0.1.0",
  "hostApi": "^0.1.3",
  "ui": { "type": "bundled", "entry": "ui/index.html" },
  "capabilities": { "required": [], "optional": [] }
}
```

`id` 使用 `com.example.nomi-app` 这样的反向域名式标识。`version` 是应用的发行版本。`hostApi` 是应用要求的宿主接口版本范围，应和页面握手时的要求一致。把应用确实需要的权限写进 `required` 或 `optional`，同一权限只出现一次。

| 页面类型 | `ui` 的写法 | ZIP 要包含什么 |
| --- | --- | --- |
| 包内页面 | `{ "type": "bundled", "entry": "ui/index.html" }` | `ui/` 目录、实际的 HTML 入口，以及页面加载的脚本、样式和图片等生产资源 |
| 远程页面 | `{ "type": "remote", "url": "https://app.example.com/oa/" }` | 清单和声明的随包资源。页面部署在清单填写的正式 HTTPS 地址 |

包内页面要从安装后的入口解析资源地址。比如入口在 `ui/index.html`，`./assets/app.js` 指向 `ui/assets/app.js`，`/assets/app.js` 指向包根的 `assets/app.js`。Vite 常用 `base: "./"` 生成相对引用。

### 可选的服务和 Agent 资源

两种页面都可以随包提供托管服务。选用托管服务时，在清单同时写 `service` 和 `app.service` 权限，并收集实际要运行的脚本、二进制与依赖。`service.cwd` 和 `service.bundledBinary` 相对于 ZIP 根目录。`service.command` 中的 Node 或 Python 脚本路径相对于 `service.cwd`。使用二进制运行时还需声明 `platforms`。

后台独立部署时，按该服务自己的流程发布后台，ZIP 收集清单声明的包内资源。安装验收时用真实生产 API 验证页面请求。 [后台交付方式](./web-ui.md#确定后台交付方式)

以下清单片段对应包内的 `service/server.py`。服务的启动、就绪与页面调用见[托管本机服务](./web-ui.md#托管本机服务)。

```json
{
  "service": {
    "protocolVersion": 1,
    "apiVersion": "1.0.0",
    "runtime": { "type": "python", "version": ">=3.10" },
    "cwd": "service",
    "command": ["python", "server.py"],
    "ready": { "type": "health" }
  }
}
```

随包提供角色、技能或 MCP 时，声明 `agent` 权限，并将 `agent.identity`、各个 `agent.skills[].path` 和 `agent.mcp` 对应的资源放进 ZIP。技能目录内要有 `SKILL.md`。这些路径都从 ZIP 根目录算起。 [Agent 资源声明示例](./web-ui.md#随应用提供-skill-和普通-mcp)

### 企业交付的 `sdkVersion`

企业 ZIP 的根清单必须填写 `sdkVersion`，取网页构建实际使用的 SDK 精确版本，格式为 `x.y.z`。同时使用 `@bobannomi/app-host` 和 `@bobannomi/client` 时，两者必须一致。项目有 npm 锁文件时，一并核对锁定版本。前端在独立子项目里构建时，从实际安装和解析 SDK 的子项目检查。普通安装允许省略该字段，填写时仍应和实际使用的 SDK 一致。

## 检查实际交付物

用项目自己的生产构建命令生成产物，按上面的结构整理一个入包目录。压缩前检查目录，压缩后检查实际 ZIP。Starter 附带了与 Nomi 安装器共用规则的校验器。使用 Node.js 24，把 [Starter 的 `scripts/` 目录](../assets/starter/scripts/README.md)复制到应用项目后，可以直接检查相应产物。

```sh
node scripts/package.mjs check ./out/nomi-package
node scripts/package.mjs check ./out/com.example.nomi-app-0.1.0.zip
node scripts/package.mjs check ./out/com.example.nomi-app-0.1.0.zip --enterprise
```

路径换成实际入包目录或 ZIP。企业校验从实际安装 SDK 的应用目录运行。修改源码清单或构建配置后，重新生成入包目录和 ZIP，再检查新产物。报缺文件时，核对清单字段、文件在 ZIP 里的实际位置，以及项目构建或复制步骤。

## 安装验收

在目标 Nomi 选择实际 ZIP，核对应用 ID、版本、权限和目标宿主兼容性。打开应用后检查首页资源和一条代表性的业务流程。远程页面用生产地址验收，托管服务检查启动、健康检查和页面实际发出的业务请求。应用有业务登录时，在安装后的窗口走一遍登录、已登录的业务请求和退出。使用 Agent 时验证目标 daemon 上的一次会话运行。 [登录接入建议](./web-ui.md#cookie-与业务鉴权)

## Starter 构建示例

使用 [Starter](../assets/starter/README.md) 时，可运行 `npm run build` 生成并校验 `dist/package/`，用 `npm run check:app` 复查现有产物，用 `npm run pack:app` 重新构建、打包并校验最终 ZIP。企业包使用 `npm run pack:app -- --enterprise`。成功后从 `dist/` 取 `<应用 ID>-<应用版本>.zip`，再按上面的步骤安装验收。
