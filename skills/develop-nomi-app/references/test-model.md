# 接入应用自己的模型

应用用 `providers` 把供应商、模型列表和模型连接交给 `BobanNomiClient`。供应商的 `name` 是应用代码里的稳定标识。每个模型用所属供应商和模型 ID 选中。

- **自带供应商**。从用户或开发者的配置取得模型 ID、OpenAI 兼容的 `baseUrl` 和模型 `apiKey`。
- **数字员工**。应用用登录后取得的账号访问令牌向数字员工服务取 `apiUrl` 和模型 `apiKey`。用模型 key 请求网关的 `/models`，再把模型列表和 `{ baseUrl: apiUrl, apiKey, apiFormat: "openai" }` 提供给 SDK。 [数字员工远程 API](./digital-employee-api.md#模型目录)

省略 `providers` 时，`client.models.list()` 读取当前 daemon 已配置的模型目录。

## 页面如何把模型连接交给 daemon

1. 页面调用 `host.getAuthorizedAgentConnection()` 取得**访问会话的授权连接**。返回的 `clientOptions` 用于初始化 Client，模型地址和密钥另由应用通过 `providers` 提供。
2. `client.models.list()` 读取供应商和模型的展示信息。`providers` 可以异步加载目录。供应商的 `connection` 由 SDK 在下一步按需加载。
3. 创建会话或保存模型选择时，**页面里的 Client SDK** 读取所选供应商的**模型网关连接**。`connection` 可以是对象，也可以是接收 `{ signal }` 的异步函数。应用有自己的服务端时，页面加载函数可向它取得网关地址和模型 key。返回的 key 会经过页面 SDK，由 SDK 通过 AppHost 的授权连接提交给当前 daemon。
4. 会话创建或模型配置保存成功后，当前 daemon 绑定这份连接。调用 `session.prompt()` 时，由该 daemon 使用已绑定的配置请求模型网关。页面通过原会话和 Run ID 读取回复。

开发窗口里的「当前 daemon」是桌面主进程为该项目启动的开发 daemon，使用自己的数据目录和模型配置。内置工作台与正式安装的应用使用当前桌面连接的 daemon，应用仍按自己的授权访问会话。工作台里的「连接 BobanNomi 账号」把数字员工模型连接保存到当前桌面 daemon。应用接入数字员工时，由应用自己的登录流程取得账号的模型连接。

应用的 Web 服务负责提供页面和热更新。

下面的 `gatewayUrl`、`apiKey` 和 `models` 由应用在运行时提供。接入 Nomi 桌面时，使用 AppHost 授予的 `agent` 能力。

```js
import { connectAppHost } from "@bobannomi/app-host"
import { BobanNomiClient } from "@bobannomi/client"

const host = await connectAppHost({ hostApi: "^0.1.3" })
const { clientOptions } = await host.getAuthorizedAgentConnection()
const name = "my-provider"
const displayName = "我的供应商"
const client = new BobanNomiClient({
  ...clientOptions,
  providers: [{
    name,
    displayName,
    models: models.map(({ id, label }) => ({ id, label, provider: displayName, providerName: name })),
    connection: { baseUrl: gatewayUrl, apiKey, apiFormat: "openai" },
  }],
})

const choices = (await client.models.list()).flatMap(provider =>
  provider.models.map(model => ({
    label: model.label,
    value: { provider: provider.name, model: model.id },
  })),
)

async function send(model, text) {
  const { id } = await client.sessions.create({ outsideProject: true, configuration: { model } })
  const session = client.sessions.byId(id)
  const { run } = await session.prompt({ items: [{ type: "text", text }] })
  return run ? session.waitForRun(run.id) : undefined
}
```

界面把选项的 `value` 传给 `send()`。已有会话可用 `session.configuration.update()` 切换模型，再发送消息。Starter 提供[选项目、完整或流式回复以及刷新恢复](../assets/starter/README.md#跑起来)。

模型 key 通过运行时的应用配置提供。构建产物只包含页面代码和静态资源，模型选项和页面恢复记录只保存所需的展示信息与会话标识。更新网关地址或更换 key 时，用 `session.configuration.update()` 保存同一个模型的配置。遇到配置版本冲突，重新读取配置版本再发起新保存。回包丢失时用原请求查询回执。联调时，用同一源码版本的 Nomi 和 Client SDK。

在清单声明 `network.connect`，把模型网关的 HTTPS 来源放进 `network.allowedOrigins`，安装时一起批准。开发窗口接受同一份清单，可连接 HTTPS 网关和本机测试网关。模型失败时核对当前账号的地址、密钥和模型 ID。
