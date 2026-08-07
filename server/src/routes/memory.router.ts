import { Router } from 'express'
import {
  listMemoryFiles,
  saveMemoryFile,
  deleteMemoryFile,
} from '../services/memory.service.js'

const router = Router()

/**
 * GET /api/v1/memory
 * 列出所有记忆文件
 */
router.get('/', (_req, res) => {
  try {
    res.json({ files: listMemoryFiles() })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '读取失败'
    res.status(500).json({ error: msg })
  }
})

/**
 * PUT /api/v1/memory/:filename
 * 保存（新建或覆盖）一个记忆文件
 */
router.put('/:filename', (req, res) => {
  try {
    const { content = '' } = req.body as { content: string }
    saveMemoryFile(req.params.filename, content)
    res.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '保存失败'
    res.status(400).json({ error: msg })
  }
})

/**
 * DELETE /api/v1/memory/:filename
 * 删除一个记忆文件
 */
router.delete('/:filename', (req, res) => {
  try {
    deleteMemoryFile(req.params.filename)
    res.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '删除失败'
    res.status(400).json({ error: msg })
  }
})

export default router
