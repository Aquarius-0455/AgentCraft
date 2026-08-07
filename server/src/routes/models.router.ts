import { Router } from 'express'
import {
  readAllModels,
  toAdminDto,
  upsertModel,
  deleteModel,
  setDefaultModel,
  toggleModelEnabled,
} from '../services/model.service.js'

const router = Router()

/**
 * GET /api/v1/models
 * 对话视图使用的公开模型列表（不含 apiKey 明文）
 */
router.get('/', (_req, res) => {
  const models = readAllModels()
    .filter((m) => m.enabled)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ apiKey: _k, ...rest }) => ({ ...rest, apiKeyConfigured: _k.trim().length > 0 }))
  res.json({ models })
})

/**
 * GET /api/v1/models/admin
 * 管理端全量模型列表（含停用，apiKey 脱敏为布尔值）
 */
router.get('/admin', (_req, res) => {
  const models = readAllModels()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(toAdminDto)
  res.json({ models })
})

/**
 * POST /api/v1/models/admin
 * 新增或更新模型配置
 */
router.post('/admin', (req, res) => {
  try {
    const result = upsertModel(req.body)
    res.json({ model: result })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '操作失败'
    res.status(400).json({ error: msg })
  }
})

/**
 * DELETE /api/v1/models/admin/:code
 * 删除指定模型（默认模型不可删除）
 */
router.delete('/admin/:code', (req, res) => {
  try {
    deleteModel(req.params.code)
    res.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '删除失败'
    res.status(400).json({ error: msg })
  }
})

/**
 * PATCH /api/v1/models/admin/:code/default
 * 将指定模型设为全局默认
 */
router.patch('/admin/:code/default', (req, res) => {
  try {
    setDefaultModel(req.params.code)
    res.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '设置失败'
    res.status(400).json({ error: msg })
  }
})

/**
 * PATCH /api/v1/models/admin/:code/toggle
 * 切换模型启用/停用状态
 */
router.patch('/admin/:code/toggle', (req, res) => {
  try {
    const { enabled } = req.body as { enabled: boolean }
    toggleModelEnabled(req.params.code, enabled)
    res.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '操作失败'
    res.status(400).json({ error: msg })
  }
})

export default router
