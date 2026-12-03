# Nomi 应用开发技能

[SKILL.md](./SKILL.md) 是供 Agent 读取的入口。把完整的 `develop-nomi-app` 目录放入 Agent 已配置的技能目录。调用时告诉 Agent 要接入哪个 Web 项目，例如「用 `develop-nomi-app` 把 `apps/my-board` 接入 Nomi」，也可以指定一个目录来新建应用。

[最小项目](./assets/starter/README.md) 是可直接运行的无框架示例。[页面接入](./references/web-ui.md) 说明如何保留 Vue、React 或其他现有项目，并打开已部署的页面。[模型目录和连接](./references/test-model.md) 说明如何使用开发者提供的供应商、模型和 API key。新增示例代码放在最小项目目录，接入和排查说明放在 `references/`。

Starter 包含宿主连接、会话创建和刷新恢复的完整源码。接入现有项目时，从 [Starter 的连接与恢复步骤](./assets/starter/README.md) 核对用到的接口和版本。

[Nomi 应用 ZIP 交付规范](./references/build.md) 说明安装 ZIP 的目录结构、清单字段、随包资源和企业版 `sdkVersion` 的要求。

应用要接数字员工登录、模型、积分或充值时，查看[数字员工远程 API](./references/digital-employee-api.md)，其中有一段把模型列表交给 SDK 的示例。
