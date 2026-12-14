# Projects Agent · 本地原型

本服务使用官方 DeepSeek Harness TypeScript SDK **0.3.0-rc.2**（依赖锁定），并非自行模拟 Agent Loop。它独立于 GitHub Pages，当前只为本地开发者提供只读项目问答。

## 本地运行

需要 Node.js 24.22.3–24.x（已验证 24.24.0；或 Node.js >=26.13.1）及 npm。从仓库根目录执行：

```sh
cd agent
npm ci
npm test
npm run test:integration
npm start
```

打开 <http://127.0.0.1:4318/>。未设置 API Key 时会展示项目目录和配置提示，不会生成模拟回答。集成测试使用本机的脚本化 Messages API 端点，但 SDK、DSH 子进程、工具注册、Agent Loop、工具结果、HTTP/SSE 网关都是真实运行；测试不消耗模型额度、不读取真实 API Key。

需要真正与 DeepSeek 模型对话时，在启动服务的终端安全设置 `DEEPSEEK_API_KEY` 环境变量后重新执行 `npm start`。例如 Bash：

```bash
read -rs -p "DeepSeek API Key: " DEEPSEEK_API_KEY; echo
export DEEPSEEK_API_KEY
npm start
```

PowerShell 7：

```powershell
$env:DEEPSEEK_API_KEY = Read-Host "DeepSeek API Key" -MaskInput
npm start
```

默认模型为 `deepseek-v4-flash`。模型调用会产生 API 费用。密钥只存在启动进程环境中，不要提交到 Git、写入静态网页或发给他人。未有真实密钥时，不能验证云端模型可用性或回答质量。

## 调用链路

```text
Local browser → POST /api/chat (SSE)
  → server.mjs (input limits, one active request, exact local origin)
  → harness.mjs
  → @deepseek-ai/dsh-sdk-client (stdio JSON-RPC)
  → DSH sdk-minimal + isolated patch
  → DeepSeek model → Tool Calling
  → projects-plugin.mjs (ctx.tools.register + guard)
  → plugins/projects/agent-tools.mjs → catalog.mjs → projects.json
  → model → answer and tool events → browser
```

目录由 Projects 插件管理；静态站构建通过 `plugins/projects/build.mjs` 渲染相同数据。新增项目只需更新该 JSON 源；未知技术细节不根据仓库名猜测。

| 接口 | 功能 |
|---|---|
| GET / | 本地测试界面 |
| GET /api/health | 配置状态（不是模型连通性探测） |
| GET /api/capabilities | 三个只读工具与会话模式 |
| GET /api/projects | 公开目录 |
| POST /api/chat | 单轮问答 JSON 输入，SSE 输出 |

请求体示例：`{"question":"列出公开项目，说明哪个与插件化有关。"}`。POST 必须来自本机界面同源（Host、Origin 检查）；没有跨域授权。SSE 事件只包含工具名称、成功/失败状态和最终回答，不暴露内部完整会话/推理轨迹。当前没有跨轮历史、实时 GitHub API 或 RAG。

## 边界与后续

- **仅限本地实验，禁止公网暴露。** 固定回环监听地址，不提供外部访问；不是生产级认证或隔离。
- 默认 SDK minimal 带 Shell 与图像读取；本原型通过 profile patch 禁用相关工具和会话日志上传，并通过 `ctx.tools.guard()` 限定只执行三个项目工具。集成测试检查每次实际模型请求的工具声明。
- 每次请求启动新的 DSH 子进程和临时 home/workspace，传入最小化环境，超时或断开时关闭子进程，结束后清理临时目录。请求大小、长度、并发及模型输出有上限；没有持久化会话。
- 以上不是操作系统沙箱。DSH 是实验性软件；公开部署需独立低权限容器/VM、网络出口控制、认证、全局额度、审计和进一步安全测试。
- 测试用 Messages endpoint 只由后端集成测试注入，不能从 HTTP 请求指定。模型密钥不会发给测试桩。
- 当前静态站不访问本地后端、不会弹出 AI 聊天窗口。未来应通过独立 HTTPS 网关连接受限实例，再扩展 Profile、Blog、Knowledge、前端指令及会话管理。

官方参考：[SDK](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/sdk/client)、[工具扩展](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/adding-a-tool.md)、[sdk-minimal](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/bundle/sdk-minimal)、[安全说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/SAFETY.md)。
