# Mann · Personal Workspace

[在线工作台](https://mann4u.github.io/) · 受 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 **Everything is a Plugin** 架构启发。

这是运行在 GitHub Pages 的静态个人工作台，而不是已部署的 DeepSeek Harness 服务。公开站点不保存 API Key，不暴露本地 Agent 或 shell。

## 本地运行

```sh
npm ci
npm test
npm run build
npm run preview
```

访问 http://127.0.0.1:4321/ 。`npm run dev` 会先构建再启动预览服务；编辑后重新构建即可。原有 Astro 博客作为独立插件依旧可用。

## 架构

- `kernel/`：极小静态宿主，负责导航、清单加载、插件状态、命令面板和运行时隔离。
- `plugins/<id>/`：独立插件，包含自己的 `plugin.json`、`site/` 和可选 `build.mjs`。
- `scripts/build.mjs`：扫描每个插件的声明，分别构建，异常时跳过该插件并在目录清单中标记失败。
- `plugins.config.json`：站点级停用列表。用户在插件管理器中的开关只作用于当前浏览器。
- `dist/plugins/catalog.json`：版本化机器可读能力清单；`dist/llms.txt` 提供公开 Agent 导航。
- `plugins/blog/astro/`：迁移的 Astro 博客源码。成功构建时保留 `/archive/`、`/posts/*/`、`/about/` 原链接。

## 增加、停用、移除插件

将独立目录放在 `plugins/`，例如：

```text
plugins/hello/
  plugin.json
  site/
    index.html
```

`plugin.json`：

```json
{
  "id": "hello",
  "title": "Hello",
  "subtitle": "EXAMPLE",
  "description": "一个独立插件",
  "version": "1.0.0",
  "order": 50,
  "entry": "index.html",
  "tags": ["example"]
}
```

插件 HTML 引用 `/kernel/plugin-sdk.js`（defer）进行就绪与异常状态通知。可选引用 `/kernel/plugin.css`，或使用完全独立的样式。插件在无同源权限的 sandbox iframe 内运行，其链接如需新窗口应使用 target="_blank" rel="noopener noreferrer"。

可选 `"build": "build.mjs"`：构建进程在该插件目录启动，接收两个参数（插件输出目录、迁移路由输出目录）。本项目只允许既有博客导出指定的兼容路由。其他插件只拥有自己的挂载路径。请勿执行不可信的构建脚本。

- 站点级停用：在 `plugins.config.json` 中把插件 ID 放进 `disabled`。
- 本机停用：在网站的插件管理器点击停用。
- 删除：移除插件目录，重新构建。宿主无需改代码。
- 出错：无效清单、缺失入口或构建进程失败不会阻止其余插件发布。浏览器中未就绪或未捕获错误会局部显示故障。实验室有真实的异常测试按钮。

**隔离边界**：构建脚本以当前开发者权限运行，并非操作系统沙箱；运行时 iframe 不共享宿主 DOM，但浏览器资源耗尽、共享宿主代码错误、公共依赖故障不能保证完全隔离。真实外部插件与 AI Agent 需要额外安全边界。

## DSH 本地原型

新增 [agent/](agent/README.md)：独立本地 Projects Agent，使用官方 DSH SDK 和三个只读项目工具。Projects 前端和 Agent 共享项目目录。真实运行时已通过无付费 API 调用的集成测试（本机脚本化模型端点）；尚未连接真实云端模型、尚未面向公网部署。

详情见 [docs/architecture.md](docs/architecture.md)。GitHub Pages 依然独立运行，无须安装 Agent 依赖。
