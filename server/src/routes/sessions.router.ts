import { Router } from 'express'
import {
  listSessions,
  createSession,
  deleteSession,
  deleteAllSessions,
  getMessages,
  updateSessionTitle,
} from '../services/session.service.js'

const router = Router()

/**
 * GET /api/v1/sessions
 * 获取全部会话列表（按最近更新降序）
 */
router.get('/', (_req, res) => {
  res.json({ sessions: listSessions() })
})

/**
 * POST /api/v1/sessions
 * 创建新会话（草稿首次发送消息时调用）
 */
router.post('/', (req, res) => {
  const { title = '新对话', modelCode = '' } = req.body as {
    title?: string
    modelCode?: string
  }
  const session = createSession(title, modelCode)
  res.json({ session })
})

/**
 * PATCH /api/v1/sessions/:id/title
 * 更新会话标题
 */
router.patch('/:id/title', (req, res) => {
  const { title } = req.body as { title: string }
  updateSessionTitle(req.params.id, title)
  res.json({ success: true })
})

/**
 * GET /api/v1/sessions/:id/messages
 * 获取指定会话的历史消息列表
 */
router.get('/:id/messages', (req, res) => {
  res.json({ messages: getMessages(req.params.id) })
})

/**
 * DELETE /api/v1/sessions/:id
 * 删除会话及其全部消息历史
 */
router.delete('/:id', (req, res) => {
  deleteSession(req.params.id)
  res.json({ success: true })
})

/**
 * DELETE /api/v1/sessions
 * 批量清空所有会话及其消息历史
 */
router.delete('/', (_req, res) => {
  deleteAllSessions()
  res.json({ success: true })
})

export default router
