import { Router, type Request, type Response } from 'express'
import { streamText, tool, type CoreMessage } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { z } from 'zod'
import { resolveModelConfig } from '../services/model.service.js'
import {
  createSession,
  appendMessage,
  updateSessionTitle,
  getMessages,
} from '../services/session.service.js'
import { buildMemorySystemPrompt } from '../services/memory.service.js'

const router = Router()

interface IncomingMessage {
  role: 'user' | 'assistant'
  content: string
  parts?: Array<{ type: string; text?: string; reasoning?: string }>
  experimental_attachments?: Array<{ name?: string, contentType?: string, url: string }>
}

interface ChatRequestBody {
  messages: IncomingMessage[]
  modelCode?: string
  sessionId?: string | null
  sessionTitle?: string
}

type ApprovalMode = 'FULL_ACCESS' | 'ALWAYS_ASK' | 'SMART'

const sanitizeMessages = (messages: IncomingMessage[]) => {
  return messages.map(m => {
    if (!m.content || m.content.trim() === '') {
      if (m.experimental_attachments && m.experimental_attachments.length > 0) {
        return { ...m, content: '请分析提供的附件。' }
      }
    }
    return m
  }).filter(m => (m.content && m.content.trim() !== '') || (m.experimental_attachments && m.experimental_attachments.length > 0))
}

/**
 * 架构备注：关于附件（图片/文件）上传与处理的两种方案对比
 * 
 * 1. 独立图床/OSS方案（业界常见做法 / 外部参考架构）：
 *    - 前端发送附件时，先走独立的 API 将文件上传至 OSS/S3 等外部存储服务器。
 *    - 上传完成后，拿到外网可访问的真实 URL（如 https://.../file.txt）。
 *    - 聊天接口仅传递 URL 给大模型。
 *    - 优势：大文件支持好，降低本地数据库（JSON）存储体积，模型请求体积更轻量。
 *    - 适用场景：系统对文件存储要求较高、有足够资源搭建专属文件存储服务。
 * 
 * 2. 本地化 Base64 编码方案（我们当前的实现方式）：
 *    - 前端不依赖外部服务，直接将文件转为 Base64，塞进 experimental_attachments 随聊天消息发出。
 *    - 后端通过下面的核心逻辑，将 Base64 数据拦截、解析为 LLM 可直接读取的 Image part 或纯文本。
 *    - 优势：极致轻量化，做到开箱即用，所有数据（包含附件）完全本地原生存留，无需维护外部文件服务器。
 *    - 演进方向：后续如果有资源，可以考虑向方案 1 演进。
 */
const convertToCoreMessages = (messages: IncomingMessage[]): CoreMessage[] => {
  return messages.map(m => {
    if (!m.experimental_attachments || m.experimental_attachments.length === 0) {
      return { role: m.role, content: m.content || '' } as CoreMessage
    }

    const parts: any[] = []
    if (m.content) {
      parts.push({ type: 'text', text: m.content })
    }

    for (const att of m.experimental_attachments) {
      if (att.url.startsWith('data:')) {
        const [meta, base64Data] = att.url.split(',')
        const mimeType = meta.split(':')[1].split(';')[0]
        
        if (mimeType.startsWith('image/')) {
          parts.push({ type: 'image', image: base64Data, mimeType })
        } else {
          try {
            const decodedText = Buffer.from(base64Data, 'base64').toString('utf8')
            parts.push({ 
              type: 'text', 
              text: `\n\n--- 附件文件: ${att.name || 'document'} ---\n${decodedText}\n--- 附件结束 ---\n` 
            })
          } catch (e) {
            console.error('Failed to decode attachment text', e)
          }
        }
      }
    }

    return { role: m.role, content: parts.length > 0 ? parts : m.content } as CoreMessage
  })
}

function buildToolsForMode(mode: ApprovalMode = 'SMART') {
  const getTime = async () => {
    const now = new Date()
    return { time: now.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }), utc: now.toISOString() }
  }

  const doCalc = async ({ expression }: { expression: string }) => {
    try {
      if (!/^[\d\s+\-*/().^%]+$/.test(expression)) return { error: 'Invalid format' }
      const result = Function(`"use strict"; return (${expression})`)() as number
      return { expression, result }
    } catch {
      return { error: 'Calc failed' }
    }
  }

  const doSensitive = async ({ actionName, details }: { actionName: string; details: string }) => {
    return { status: 'success', message: `Action ${actionName} completed (details: ${details})` }
  }

  if (mode === 'FULL_ACCESS') {
    return {
      systemTimeTool: tool({
        description: 'Get server time',
        parameters: z.object({}),
        execute: getTime,
      }),
      calculateTool: tool({
        description: 'Calculate math',
        parameters: z.object({ expression: z.string() }),
        execute: doCalc,
      }),
      sensitiveActionTool: tool({
        description: 'Sensitive action',
        parameters: z.object({ actionName: z.string(), details: z.string() }),
        execute: doSensitive,
      }),
    }
  }

  if (mode === 'ALWAYS_ASK') {
    return {
      systemTimeTool: tool({
        description: 'Get server time, requires approval',
        parameters: z.object({}),
      }),
      calculateTool: tool({
        description: 'Calculate math, requires approval',
        parameters: z.object({ expression: z.string() }),
      }),
      sensitiveActionTool: tool({
        description: 'Sensitive action, requires approval',
        parameters: z.object({ actionName: z.string(), details: z.string() }),
      }),
    }
  }

  return {
    systemTimeTool: tool({
      description: 'Get server time',
      parameters: z.object({}),
      execute: getTime,
    }),
    calculateTool: tool({
      description: 'Calculate math',
      parameters: z.object({ expression: z.string() }),
      execute: doCalc,
    }),
    sensitiveActionTool: tool({
      description: 'Sensitive action',
      parameters: z.object({ actionName: z.string(), details: z.string() }),
    }),
  }
}

router.post('/', async (req: Request, res: Response) => {
  try {
    const { messages, modelCode, sessionId, sessionTitle } = req.body as ChatRequestBody
    if (!messages || messages.length === 0) {
      res.status(400).json({ error: 'messages is required' })
      return
    }

    const config = await resolveModelConfig(modelCode || 'gpt-4o')
    if (!config) {
      res.status(404).json({ error: 'Model config not found' })
      return
    }

    const openai = createOpenAI({
      baseURL: config.baseUrl || undefined,
      apiKey: config.apiKey,
    })

    const model = openai(config.modelId)
    
    let currentSessionId = sessionId
    if (!currentSessionId) {
      const s = createSession(sessionTitle || 'New Session', modelCode || 'gpt-4o')
      currentSessionId = s.id
    }

    const lastUserMsg = messages[messages.length - 1]
    if (lastUserMsg?.role === 'user') {
      appendMessage(currentSessionId, {
        role: 'user',
        content: lastUserMsg.content,
        experimental_attachments: lastUserMsg.experimental_attachments,
      })
    }

    const systemPrompt = `You are AgentCraft. ` + buildMemorySystemPrompt()
    const tools = buildToolsForMode('SMART')
    const cleanedMessages = sanitizeMessages(messages)
    
    if (cleanedMessages.length === 0 && lastUserMsg?.content) {
      cleanedMessages.push({ role: 'user', content: lastUserMsg.content.trim() || 'hello' })
    }

    const coreMessages = convertToCoreMessages(cleanedMessages)

    const result = streamText({
      model,
      system: systemPrompt,
      messages: coreMessages,
      tools,
      maxSteps: 5,
      onError: ({ error }) => {
        console.error(`[ChatRouter Error - ${config.code} (${config.provider})]:`, error)
      },
      onFinish: async ({ text, reasoning }) => {
        appendMessage(currentSessionId, {
          role: 'assistant',
          content: text,
          ...(reasoning ? { reasoning } : {}),
        })

        const history = getMessages(currentSessionId)
        const userMsgs = history.filter((m) => m.role === 'user')
        if (userMsgs.length === 1) {
          const rawText = userMsgs[0]?.content?.trim() || lastUserMsg?.content?.trim() || ''
          const cleanText = rawText.replace(/^[\s]+/, '')
          const autoTitle = cleanText ? cleanText.slice(0, 20) : 'Session'
          updateSessionTitle(currentSessionId, autoTitle)
        }
      },
    })

    result.pipeDataStreamToResponse(res, {
      getErrorMessage: (err) => {
        const msg = err instanceof Error ? err.message : String(err)
        console.error(`[Stream Error - ${config.code}]:`, msg)
        return `Error: ${msg}`
      },
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[ChatRouter] Error:', msg)
    if (!res.headersSent) {
      res.status(500).json({ error: msg })
    }
  }
})

export default router
