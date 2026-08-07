import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { nanoid } from 'nanoid'
import { resolveModelConfig } from './model.service.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../../data')
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json')
const MESSAGES_DIR = path.join(DATA_DIR, 'messages')

export interface SessionMeta {
  id: string
  title: string
  modelCode: string
  createdAt: string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning?: string
  experimental_attachments?: Array<{ name?: string, contentType?: string, url: string }>
  createdAt: string
}

/** 初始化会话数据目录 */
export function ensureSessionDir(): void {
  if (!fs.existsSync(MESSAGES_DIR)) fs.mkdirSync(MESSAGES_DIR, { recursive: true })
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify([]), 'utf-8')
  }
}

const readSessions = (): SessionMeta[] =>
  JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8')) as SessionMeta[]

const writeSessions = (sessions: SessionMeta[]): void =>
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2), 'utf-8')

const messagesFile = (id: string): string => path.join(MESSAGES_DIR, `${id}.json`)

/** 获取全部会话列表（按最近更新降序） */
export function listSessions(): SessionMeta[] {
  return readSessions().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
}

/** 创建新会话 */
export function createSession(title: string, modelCode: string): SessionMeta {
  const sessions = readSessions()
  const now = new Date().toISOString()
  const resolvedCode = resolveModelConfig(modelCode).code
  const session: SessionMeta = {
    id: nanoid(),
    title: title.trim() || '新对话',
    modelCode: resolvedCode,
    createdAt: now,
    updatedAt: now,
  }
  sessions.unshift(session)
  writeSessions(sessions)
  fs.writeFileSync(messagesFile(session.id), JSON.stringify([]), 'utf-8')
  return session
}

/** 更新会话标题 */
export function updateSessionTitle(id: string, title: string): void {
  const sessions = readSessions()
  const s = sessions.find((x) => x.id === id)
  if (!s) return
  s.title = title.slice(0, 30)
  s.updatedAt = new Date().toISOString()
  writeSessions(sessions)
}

/** 更新会话的 updatedAt 时间戳 */
export function touchSession(id: string): void {
  const sessions = readSessions()
  const s = sessions.find((x) => x.id === id)
  if (!s) return
  s.updatedAt = new Date().toISOString()
  writeSessions(sessions)
}

/** 删除会话及其消息历史 */
export function deleteSession(id: string): void {
  const sessions = readSessions().filter((s) => s.id !== id)
  writeSessions(sessions)
  const mf = messagesFile(id)
  if (fs.existsSync(mf)) fs.unlinkSync(mf)
}

/** 批量清空所有会话 */
export function deleteAllSessions(): void {
  const sessions = readSessions()
  for (const s of sessions) {
    const mf = messagesFile(s.id)
    if (fs.existsSync(mf)) fs.unlinkSync(mf)
  }
  writeSessions([])
}

/** 获取会话的历史消息 */
export function getMessages(sessionId: string): ChatMessage[] {
  const mf = messagesFile(sessionId)
  if (!fs.existsSync(mf)) return []
  return JSON.parse(fs.readFileSync(mf, 'utf-8')) as ChatMessage[]
}

/** 追加一条消息到会话历史 */
export function appendMessage(sessionId: string, msg: Omit<ChatMessage, 'id' | 'createdAt'>): ChatMessage {
  const mf = messagesFile(sessionId)
  const messages: ChatMessage[] = fs.existsSync(mf)
    ? JSON.parse(fs.readFileSync(mf, 'utf-8'))
    : []
  const saved: ChatMessage = {
    id: nanoid(),
    ...msg,
    createdAt: new Date().toISOString(),
  }
  messages.push(saved)
  fs.writeFileSync(mf, JSON.stringify(messages, null, 2), 'utf-8')
  touchSession(sessionId)
  return saved
}
