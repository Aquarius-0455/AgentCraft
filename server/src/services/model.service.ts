import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { nanoid } from 'nanoid'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../../data')
const MODELS_FILE = path.join(DATA_DIR, 'models.json')

// 默认模型配置模板（首次启动自动生成，用户填入真实 Key 即可使用）
const DEFAULT_MODELS: ModelConfig[] = [
  {
    id: nanoid(),
    code: 'deepseek-v3',
    label: 'DeepSeek V3',
    provider: 'OPENAI',
    baseUrl: 'https://api.deepseek.com/v1',
    modelId: 'deepseek-chat',
    apiKey: '',
    isDefault: true,
    enabled: true,
    supportsReasoning: false,
    sortOrder: 0,
  },
  {
    id: nanoid(),
    code: 'deepseek-r1',
    label: 'DeepSeek R1',
    provider: 'OPENAI',
    baseUrl: 'https://api.deepseek.com/v1',
    modelId: 'deepseek-reasoner',
    apiKey: '',
    isDefault: false,
    enabled: true,
    supportsReasoning: true,
    sortOrder: 1,
  },
  {
    id: nanoid(),
    code: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'OPENAI',
    baseUrl: 'https://api.openai.com/v1',
    modelId: 'gpt-4o',
    apiKey: '',
    isDefault: false,
    enabled: true,
    supportsReasoning: false,
    sortOrder: 2,
  },
]

export interface ModelConfig {
  id: string
  code: string
  label: string
  provider: 'OPENAI' | 'ANTHROPIC' | 'GOOGLE'
  baseUrl: string | null
  modelId: string
  apiKey: string
  isDefault: boolean
  enabled: boolean
  supportsReasoning: boolean
  sortOrder: number
}

/** 初始化数据目录，确保配置文件存在 */
export function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  if (!fs.existsSync(MODELS_FILE)) {
    fs.writeFileSync(MODELS_FILE, JSON.stringify(DEFAULT_MODELS, null, 2), 'utf-8')
    console.log('[ModelService] 初始化模型配置文件，请前往管理页面填写 API Key。')
  }
}

/** 读取全部模型配置（含 apiKey，仅服务端使用） */
export function readAllModels(): ModelConfig[] {
  return JSON.parse(fs.readFileSync(MODELS_FILE, 'utf-8')) as ModelConfig[]
}

/** 写入全部模型配置 */
function writeAllModels(models: ModelConfig[]): void {
  fs.writeFileSync(MODELS_FILE, JSON.stringify(models, null, 2), 'utf-8')
}

/** 按 code 查找启用的模型，找不到则返回默认模型（用于 chat 时解析） */
export function resolveModelConfig(code?: string): ModelConfig {
  const all = readAllModels()
  const enabled = all.filter((m) => m.enabled)
  const found = code ? enabled.find((m) => m.code === code) : null
  const defaultModel = enabled.find((m) => m.isDefault) ?? enabled[0]
  const resolved = found ?? defaultModel
  if (!resolved) throw new Error('没有可用的模型配置，请在管理页面添加至少一个模型并填写 API Key。')
  return resolved
}

// ── 管理端 DTO（密钥脱敏，绝不回传 apiKey 明文） ──────────────────────────

export interface ModelAdminDto extends Omit<ModelConfig, 'apiKey'> {
  apiKeyConfigured: boolean
}

export function toAdminDto(m: ModelConfig): ModelAdminDto {
  const { apiKey, ...rest } = m
  return { ...rest, apiKeyConfigured: apiKey.trim().length > 0 }
}

// ── 管理端 CRUD ──────────────────────────────────────────────────────────────

export interface UpsertModelInput {
  id?: string
  code: string
  label: string
  provider: 'OPENAI' | 'ANTHROPIC' | 'GOOGLE'
  baseUrl?: string | null
  modelId: string
  apiKey?: string
  isDefault?: boolean
  enabled?: boolean
  supportsReasoning?: boolean
  sortOrder?: number
}

/** 新增或更新模型配置。更新时若 apiKey 为空则保留旧值。 */
export function upsertModel(input: UpsertModelInput): ModelAdminDto {
  const models = readAllModels()
  const existingIdx = models.findIndex((m) => m.code === input.code)

  // 如果设为默认，先清除其他模型的默认标记
  if (input.isDefault) {
    models.forEach((m) => { m.isDefault = false })
  }

  if (existingIdx >= 0) {
    const old = models[existingIdx]
    models[existingIdx] = {
      ...old,
      label: input.label,
      provider: input.provider,
      baseUrl: input.baseUrl ?? old.baseUrl,
      modelId: input.modelId,
      // 编辑时若不传入新 key 则保留旧 key
      apiKey: input.apiKey?.trim() ? input.apiKey.trim() : old.apiKey,
      isDefault: input.isDefault ?? old.isDefault,
      enabled: input.enabled ?? old.enabled,
      supportsReasoning: input.supportsReasoning ?? old.supportsReasoning,
      sortOrder: input.sortOrder ?? old.sortOrder,
    }
    writeAllModels(models)
    return toAdminDto(models[existingIdx])
  }

  const newModel: ModelConfig = {
    id: input.id ?? nanoid(),
    code: input.code,
    label: input.label,
    provider: input.provider,
    baseUrl: input.baseUrl ?? null,
    modelId: input.modelId,
    apiKey: input.apiKey?.trim() ?? '',
    isDefault: input.isDefault ?? false,
    enabled: input.enabled ?? true,
    supportsReasoning: input.supportsReasoning ?? false,
    sortOrder: input.sortOrder ?? models.length,
  }
  models.push(newModel)
  writeAllModels(models)
  return toAdminDto(newModel)
}

/** 删除模型（默认模型不允许删除） */
export function deleteModel(code: string): void {
  const models = readAllModels()
  const target = models.find((m) => m.code === code)
  if (!target) throw new Error(`模型 ${code} 不存在`)
  if (target.isDefault) throw new Error('默认模型不可删除，请先将其他模型设为默认后再操作。')
  writeAllModels(models.filter((m) => m.code !== code))
}

/** 将指定模型设为全局默认 */
export function setDefaultModel(code: string): void {
  const models = readAllModels()
  const target = models.find((m) => m.code === code)
  if (!target) throw new Error(`模型 ${code} 不存在`)
  if (!target.enabled) throw new Error('已停用的模型不可设为默认')
  models.forEach((m) => { m.isDefault = m.code === code })
  writeAllModels(models)
}

/** 切换模型启用/停用状态 */
export function toggleModelEnabled(code: string, enabled: boolean): void {
  const models = readAllModels()
  const target = models.find((m) => m.code === code)
  if (!target) throw new Error(`模型 ${code} 不存在`)
  if (target.isDefault && !enabled) throw new Error('默认模型不可停用，请先将其他模型设为默认后再操作。')
  target.enabled = enabled
  writeAllModels(models)
}
