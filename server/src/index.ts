import express from 'express'
import cors from 'cors'
import { ensureDataDir } from './services/model.service.js'
import { ensureSessionDir } from './services/session.service.js'
import { ensureMemoryDir } from './services/memory.service.js'
import modelsRouter from './routes/models.router.js'
import sessionsRouter from './routes/sessions.router.js'
import memoryRouter from './routes/memory.router.js'
import chatRouter from './routes/chat.router.js'

const app = express()
const PORT = 6001

// ── 初始化数据目录与默认配置文件 ──────────────────────────────────────────────
ensureDataDir()
ensureSessionDir()
ensureMemoryDir()

// ── 中间件 ────────────────────────────────────────────────────────────────────
app.use(cors({ origin: 'http://localhost:3000', exposedHeaders: ['X-Session-Id'] }))
app.use(express.json({ limit: '4mb' }))

// ── 路由挂载 ──────────────────────────────────────────────────────────────────
app.use('/api/v1/models', modelsRouter)
app.use('/api/v1/sessions', sessionsRouter)
app.use('/api/v1/memory', memoryRouter)
app.use('/api/v1/chat', chatRouter)

// ── 健康检查 ──────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'AgentCraft Server', timestamp: new Date().toISOString() })
})

app.listen(PORT, () => {
  console.log(`\n🚀 AgentCraft 服务已启动`)
  console.log(`   后端服务：http://localhost:${PORT}`)
  console.log(`   健康检查：http://localhost:${PORT}/health`)
  console.log(`   模型管理：http://localhost:${PORT}/api/v1/models/admin\n`)
})
