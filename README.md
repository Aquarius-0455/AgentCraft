# ⚡ AgentCraft

轻量级多模型 AI Agent 工作台，基于 **React 19 + Node.js + Vercel AI SDK** 构建。

![AgentCraft Preview](./sleg.png)

零数据库依赖，开箱即用。支持 DeepSeek R1/V3、GPT-4o、Claude 3.5/3.7、Gemini、通义千问、Kimi 及本地 Ollama 模型。

---

## ✨ 核心特性

- 🤖 **多模型动态切换** — 支持 OpenAI 协议兼容的所有主流大模型，提供自定义 Base URL 接入网关，支持动态切换默认模型。
- 🔐 **API Key 安全脱敏** — 密钥只保存在后端本地 JSON，接口强脱敏（前端仅展示 `apiKeyConfigured: true`）。
- 🛡️ **三档工具审批模式 (Human-in-the-Loop)** — 匹配生产级安全策略：
  - 🖐️ **请求批准 (`ALWAYS_ASK`)**：每一次工具调用均弹出卡片征求用户同意；
  - 🛡️ **替我审批 (`SMART` - 默认)**：查询计算类直接自动执行，敏感写操作拦截弹出审批卡片；
  - 🔓 **完全访问 (`FULL_ACCESS`)**：所有工具自动直接执行，不再询问。
- 🧠 **多厂商深度思考抹平 (Reasoning)** — 消除 DeepSeek R1（`reasoning_content`）与 Claude 3.7（`thinking.budgetTokens`）底层控制参数差异，前端统一提取并以 **「✨ 深度思考过程 (折叠/展开)」** 面板展示。
- 📎 **纯本地化多模态与文件上传** — 零外部图床依赖！支持图片与常见文本文件上传：
  - 前端：原生图文混排聊天气泡，支持图片缩略图及文件卡片预览。
  - 后端：直传 Base64，特制“降维解构器”将纯文本文件无缝拼接入 Prompt、图片转为原生 Image Part，绕过官方 API 格式限制。自带智能空文本拦截（当用户仅发送文件时，自动注入指令以防 LLM 报错），完美兼容所有主流大模型。
- ⚡ **SSE 打字机流式输出** — 基于 Vercel AI SDK `streamText` + `pipeDataStreamToResponse`。
- 💬 **轻量级会话管理** — 草稿会话延迟物化，新建会话不产生空记录；侧边栏支持**一键清空全部历史会话**。
- 📚 **记忆库注入 (Profile Memory)** — Markdown 记忆文件自动注入 System Prompt，持久影响 AI 回答偏好。
- 💻 **82vh 大屏舒适交互** — 模型管理与记忆库弹窗采用 82vh 高度与 5xl 宽屏布局。

---

## 🚀 快速启动

### 1. 克隆并安装依赖

```bash
git clone https://github.com/your-username/agentcraft.git
cd agentcraft

# 安装依赖并一键启动全栈服务
npm install
npm run install:all
npm run dev
```

- 前端界面：http://localhost:3000
- 后端服务：http://localhost:6001

### 2. 配置 API Key

1. 打开浏览器访问 http://localhost:3000
2. 点击左侧侧边栏底部「模型管理」
3. 点击「快速添加预设」（如 DeepSeek R1 / V3、GPT-4o 等）或自定义添加，填入 API Key 并保存
4. 保存后即可在顶部下拉框中随时切换模型并开始对话！

---

## 📁 项目结构

```
agentcraft/
├── server/                  # 后端 Node.js + Express + Vercel AI SDK
│   ├── src/
│   │   ├── index.ts         # Express 服务入口（端口 6001）
│   │   ├── services/        # 业务逻辑层（模型/会话/记忆）
│   │   └── routes/          # API 路由（models/sessions/memory/chat）
│   └── data/                # 本地 JSON 数据文件（.gitignore 隔离）
│       ├── models.json      # 模型配置（含 API Key，勿提交）
│       ├── sessions.json    # 会话元数据列表
│       └── messages/        # 各会话的消息历史
└── client/                  # 前端 React 19 + Vite + Tailwind CSS
    └── src/
        ├── App.tsx           # 根布局
        ├── components/
        │   ├── Sidebar.tsx   # 侧边栏（会话列表 + 模型切换）
        │   ├── ChatView.tsx  # 对话视图（SSE 流 + 思考折叠 + 审批卡片 + 3档审批模式）
        │   ├── ModelModal.tsx # 模型管理弹窗（82vh 舒适布局）
        │   └── MemoryModal.tsx # 记忆库弹窗（82vh 大屏 Markdown 编辑）
        └── types/agent.ts    # TypeScript 前端数据契约
```

---

## 🔧 支持的模型（开箱预设）

| 模型 | Provider | 思考模式支持 | 说明 |
|------|----------|:---:|------|
| DeepSeek V3 | OPENAI | - | 性价比首选通用大模型 |
| DeepSeek R1 | OPENAI | ✅ | 原生 Reasoning 思考链输出 |
| GPT-4o | OPENAI | - | OpenAI 旗舰模型 |
| Claude 3.5 Sonnet | ANTHROPIC | - | Anthropic 旗舰模型 |
| Claude 3.7 Sonnet | ANTHROPIC | ✅ | Extended Thinking 思考流 |
| Gemini 1.5 Pro | GOOGLE | - | Google 旗舰模型 |
| 通义千问 Max | OPENAI | - | 阿里原生大模型（兼容 OpenAI 协议） |
| Kimi (Moonshot) | OPENAI | - | 长文本大模型（兼容 OpenAI 协议） |
| Ollama 本地模型 | OPENAI | - | 本地私有化部署支持 |

---

## 📄 License

MIT
