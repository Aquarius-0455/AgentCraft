// AgentCraft 前端数据契约定义

export interface ModelInfo {
  id: string
  code: string
  label: string
  provider: 'OPENAI' | 'ANTHROPIC' | 'GOOGLE'
  isDefault: boolean
  supportsReasoning: boolean
  apiKeyConfigured: boolean
  enabled: boolean
}

export interface ModelAdminInfo extends ModelInfo {
  baseUrl: string | null
  modelId: string
  sortOrder: number
}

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

export interface MemoryFile {
  filename: string
  content: string
  size: number
  updatedAt: string
}

export interface UpsertModelPayload {
  code: string
  label: string
  provider: 'OPENAI' | 'ANTHROPIC' | 'GOOGLE'
  baseUrl?: string
  modelId: string
  apiKey?: string
  isDefault?: boolean
  enabled?: boolean
  supportsReasoning?: boolean
  sortOrder?: number
}
