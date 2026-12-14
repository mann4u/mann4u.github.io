# 插件化工作台与 DeepSeek Harness

## 当前架构（已实现）

```text
GitHub Pages
  └─ 静态宿主 kernel
       ├─ 插件清单 /plugins/catalog.json
       ├─ Profile iframe
       ├─ Projects iframe
       ├─ Blog iframe → 独立 Astro 构建与原始文章路由
       └─ Lab iframe
```

构建期插件按目录发现与独立 staging 构建；浏览器只加载当前访问的插件。宿主在收到状态握手前设置超时，关闭或切换时移除 iframe。仅有 ready/error 的状态通知桥，不提供任意调用宿主或跨插件能力。发布失败记录不输出插件异常堆栈至公开清单。

## 本地 Agent 原型（已实现，未部署公网）

```text
127.0.0.1:4318 (独立测试界面)
  └─ HTTP + SSE 网关
       └─ SDK 0.3.0-rc.2 / stdio JSON-RPC
            └─ DSH sdk-minimal + restricted patch
                 ├─ list_projects / search_projects / get_project_details
                 └─ Projects JSON 数据源（与静态前端共享）
```

见 [运行说明](../agent/README.md)。本地原型具有真实 Harness 运行时、只读工具和工具事件，使用脚本化本地模型端点通过集成测试。尚未使用真实 DeepSeek 云端模型。每轮使用单独 DSH 进程和临时工作区，限制可用工具、请求大小、并发、运行时间和响应长度。公开静态站仍无 Agent 网关连接。

## 未来公网架构（未部署）

官方 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 使用 Cordis 可组合插件树，模型、工具、会话与 Agent Loop 都可替换。它的正式应用入口依赖 Node.js（参见 [官方架构](https://github.com/deepseek-ai/deepseek-harness/blob/main/docs/architecture.md)）。GitHub Pages 不能托管常驻服务器；因此不能直接将官方运行时作为该静态网站的服务器。

```text
公开 Web 宿主 ──→ 只读能力清单 / 静态内容
       │
       └─ HTTPS 受限网关（未来，独立部署）
              └─ DSH 专用 profile（私有运行时）
                  ├─ 只读作品查询工具
                  ├─ 只读文章检索工具
                  └─ 对话与工具调用
```

网站插件既可有独立的 UI，也可额外提供 Agent 工具实现。真实服务版可让 DSH 成为 Agent 能力调度中心，而浏览器宿主仍是最小的展示、隔离和降级层；这样 DSH 挂掉时网站还能使用。

下一步先验证真实 DeepSeek API 调用，再扩展 Profile、Blog 与前端指令协议。后端依赖已锁定经集成验证的 DSH 版本。后端不可直接暴露 DSH 自带 Web UI、文件系统、终端、凭据或个人工作区给访客；需专用进程/容器、严格读取能力、速率限制、身份/会话分隔、超时及使用额度。官方 [安全说明](https://github.com/deepseek-ai/deepseek-harness/blob/main/SAFETY.md) 明确提示开发预览未完成安全审计，不能当作生产安全边界。

状态：本地网关及 Agent runtime 已实现；真实模型凭据尚未配置验证，且没有公网服务。网站命令面板依然仅提供本地导航。
