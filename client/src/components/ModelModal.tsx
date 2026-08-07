import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Settings2,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { ConfirmModal } from './ConfirmModal'
import type { ModelAdminInfo, UpsertModelPayload } from '../types/agent'

const PROVIDERS = [
  { value: 'OPENAI', label: 'OpenAI 协议（兼容 DeepSeek / 通义千问 / Kimi / Ollama）' },
  { value: 'ANTHROPIC', label: 'Anthropic（Claude 系列）' },
  { value: 'GOOGLE', label: 'Google（Gemini 系列）' },
] as const

const PRESET_MODELS = [
  { label: 'DeepSeek V3', provider: 'OPENAI', baseUrl: 'https://api.deepseek.com/v1', modelId: 'deepseek-chat', code: 'deepseek-v3', supportsReasoning: false },
  { label: 'DeepSeek R1', provider: 'OPENAI', baseUrl: 'https://api.deepseek.com/v1', modelId: 'deepseek-reasoner', code: 'deepseek-r1', supportsReasoning: true },
  { label: 'GPT-4o', provider: 'OPENAI', baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o', code: 'gpt-4o', supportsReasoning: false },
  { label: 'Claude 3.5 Sonnet', provider: 'ANTHROPIC', baseUrl: null, modelId: 'claude-3-5-sonnet-20241022', code: 'claude-3-5-sonnet', supportsReasoning: false },
  { label: 'Claude 3.7 Sonnet (Thinking)', provider: 'ANTHROPIC', baseUrl: null, modelId: 'claude-3-7-sonnet-20250219', code: 'claude-3-7-sonnet', supportsReasoning: true },
  { label: 'Gemini 1.5 Pro', provider: 'GOOGLE', baseUrl: null, modelId: 'gemini-1.5-pro', code: 'gemini-1.5-pro', supportsReasoning: false },
  { label: '通义千问 Max', provider: 'OPENAI', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', modelId: 'qwen-max', code: 'qwen-max', supportsReasoning: false },
  { label: 'Kimi (Moonshot)', provider: 'OPENAI', baseUrl: 'https://api.moonshot.cn/v1', modelId: 'moonshot-v1-32k', code: 'kimi-32k', supportsReasoning: false },
  { label: 'Ollama 本地模型', provider: 'OPENAI', baseUrl: 'http://localhost:11434/v1', modelId: 'llama3.2', code: 'ollama-local', supportsReasoning: false },
]

const EMPTY_FORM: UpsertModelPayload = {
  code: '',
  label: '',
  provider: 'OPENAI',
  baseUrl: '',
  modelId: '',
  apiKey: '',
  isDefault: false,
  enabled: true,
  supportsReasoning: false,
  sortOrder: 0,
}

interface ModelModalProps {
  onClose: () => void
}

export function ModelModal({ onClose }: ModelModalProps) {
  const [models, setModels] = useState<ModelAdminInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<ModelAdminInfo | null>(null)
  const [form, setForm] = useState<UpsertModelPayload>(EMPTY_FORM)
  const [showForm, setShowForm] = useState(false)
  const [showPresets, setShowPresets] = useState(false)
  const [error, setError] = useState('')
  const [deleteTargetCode, setDeleteTargetCode] = useState<string | null>(null)

  const loadModels = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/v1/models/admin')
      if (!res.ok) {
        setModels([])
        return
      }
      const data = (await res.json()) as { models: ModelAdminInfo[] }
      setModels(data?.models ?? [])
    } catch (e) {
      console.error('loadModels error:', e)
      setModels([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadModels() }, [])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setShowForm(true)
    setShowPresets(false)
  }

  const openEdit = (m: ModelAdminInfo) => {
    setEditing(m)
    setForm({
      code: m.code,
      label: m.label,
      provider: m.provider,
      baseUrl: m.baseUrl ?? '',
      modelId: m.modelId,
      apiKey: '',
      isDefault: m.isDefault,
      enabled: m.enabled,
      supportsReasoning: m.supportsReasoning,
      sortOrder: m.sortOrder,
    })
    setError('')
    setShowForm(true)
    setShowPresets(false)
  }

  const applyPreset = (preset: (typeof PRESET_MODELS)[number]) => {
    setForm((f) => ({
      ...f,
      code: preset.code,
      label: preset.label,
      provider: preset.provider as 'OPENAI' | 'ANTHROPIC' | 'GOOGLE',
      baseUrl: preset.baseUrl ?? '',
      modelId: preset.modelId,
      supportsReasoning: preset.supportsReasoning,
    }))
    setShowPresets(false)
    setShowForm(true)
  }

  const save = async () => {
    if (!form.code || !form.label || !form.modelId) {
      setError('Code、名称、Model ID 为必填项')
      return
    }
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/v1/models/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const d = await res.json() as { error: string }
        throw new Error(d.error)
      }
      await loadModels()
      setShowForm(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (code: string) => {
    setDeleteTargetCode(code)
  }

  const confirmDeleteModel = async () => {
    if (!deleteTargetCode) return
    const code = deleteTargetCode
    setDeleteTargetCode(null)
    await fetch(`/api/v1/models/admin/${code}`, { method: 'DELETE' })
    await loadModels()
  }

  const handleSetDefault = async (code: string) => {
    await fetch(`/api/v1/models/admin/${code}/default`, { method: 'PATCH' })
    await loadModels()
  }

  const handleToggle = async (code: string, enabled: boolean) => {
    await fetch(`/api/v1/models/admin/${code}/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    })
    await loadModels()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6 animate-fade-in">
      <div className="relative w-full max-w-4xl h-[82vh] flex flex-col rounded-2xl glass-panel shadow-2xl border border-white/10 bg-surface-200 animate-slide-up">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-accent-400" />
            <h2 className="text-base font-semibold text-slate-100">模型管理</h2>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* 操作栏 */}
          {!showForm && (
            <div className="flex gap-2">
              <div className="relative">
                <button onClick={() => setShowPresets((v) => !v)} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  快速添加预设
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {showPresets && (
                  <div className="absolute top-full left-0 mt-1 w-72 rounded-xl border border-white/10
                                  bg-surface-200/95 backdrop-blur-xl shadow-2xl z-10 py-1 animate-slide-up">
                    {PRESET_MODELS.map((p) => (
                      <button
                        key={p.code}
                        onClick={() => applyPreset(p)}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-300
                                   hover:bg-white/5 hover:text-slate-100 transition-colors text-left"
                      >
                        <div className="flex-1">
                          <p className="font-medium text-xs">{p.label}</p>
                          <p className="text-[10px] text-slate-500 font-mono">{p.modelId}</p>
                        </div>
                        {p.supportsReasoning && (
                          <span className="rounded px-1 py-0.5 text-[9px] bg-indigo-500/20 text-indigo-400">深思</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={openCreate} className="btn-ghost bg-white/[0.04] hover:bg-white/[0.08] text-slate-300">
                <Plus className="h-4 w-4" />
                自定义模型
              </button>
            </div>
          )}

          {/* 表单 */}
          {showForm && (
            <div className="card p-4 space-y-3 animate-slide-up">
              <h3 className="text-sm font-semibold text-slate-200">
                {editing ? `编辑模型 · ${editing.code}` : '添加新模型'}
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                    代码 Code <span className="text-red-400">*</span>
                  </label>
                  <input
                    className="input-field font-mono text-xs"
                    placeholder="如 deepseek-r1"
                    value={form.code}
                    disabled={!!editing}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                    显示名称 <span className="text-red-400">*</span>
                  </label>
                  <input
                    className="input-field"
                    placeholder="如 DeepSeek R1"
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                  Provider 协议
                </label>
                <select
                  className="input-field text-xs"
                  value={form.provider}
                  onChange={(e) => setForm({ ...form, provider: e.target.value as 'OPENAI' | 'ANTHROPIC' | 'GOOGLE' })}
                >
                  {PROVIDERS.map((p) => (
                    <option key={p.value} value={p.value} className="bg-slate-900">{p.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                  Base URL <span className="text-slate-600">（可选，自定义代理 / 国内转发地址）</span>
                </label>
                <input
                  className="input-field font-mono text-xs"
                  placeholder="如 https://api.deepseek.com/v1"
                  value={form.baseUrl ?? ''}
                  onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                  Model ID <span className="text-red-400">*</span>
                </label>
                <input
                  className="input-field font-mono text-xs"
                  placeholder="如 deepseek-reasoner"
                  value={form.modelId}
                  onChange={(e) => setForm({ ...form, modelId: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 font-medium uppercase tracking-wider">
                  API Key {editing?.apiKeyConfigured && <span className="text-emerald-400 normal-case">（已配置，留空则不修改）</span>}
                </label>
                <input
                  type="password"
                  className="input-field font-mono text-xs"
                  placeholder={editing?.apiKeyConfigured ? '留空保留原 Key' : '填入 API Key'}
                  value={form.apiKey ?? ''}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={!!form.supportsReasoning}
                    onChange={(e) => setForm({ ...form, supportsReasoning: e.target.checked })}
                  />
                  <span className="text-xs text-slate-400">支持深度思考 (Reasoning)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={!!form.isDefault}
                    onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  />
                  <span className="text-xs text-slate-400">设为默认模型</span>
                </label>
              </div>

              {error && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
                  {error}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="btn-primary">
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  {saving ? '保存中...' : '保存模型'}
                </button>
                <button onClick={() => setShowForm(false)} className="btn-ghost border border-white/10">
                  取消
                </button>
              </div>
            </div>
          )}

          {/* 模型列表 */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 text-slate-500 animate-spin" />
            </div>
          ) : models.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              暂无模型配置，请点击上方按钮添加
            </div>
          ) : (
            <div className="space-y-2">
              {models.map((m) => (
                <div
                  key={m.id}
                  className={`card p-3 flex items-center gap-3 transition-all ${!m.enabled ? 'opacity-50' : ''}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium text-slate-200 truncate">{m.label}</span>
                      {m.isDefault && (
                        <span className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px]
                                         bg-amber-500/15 text-amber-400 border border-amber-500/20 flex-shrink-0">
                          <Star className="h-2.5 w-2.5" />
                          默认
                        </span>
                      )}
                      {m.supportsReasoning && (
                        <span className="rounded px-1 py-0.5 text-[9px] bg-indigo-500/20 text-indigo-400 flex-shrink-0">深思</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono">{m.code}</span>
                      <span>·</span>
                      <span>{m.provider}</span>
                      <span>·</span>
                      <span
                        className={`flex items-center gap-1 ${m.apiKeyConfigured ? 'text-emerald-500' : 'text-red-400'}`}
                      >
                        <div className={`h-1.5 w-1.5 rounded-full ${m.apiKeyConfigured ? 'bg-emerald-400' : 'bg-red-400'}`} />
                        {m.apiKeyConfigured ? 'Key 已配置' : 'Key 未配置'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!m.isDefault && (
                      <button
                        onClick={() => handleSetDefault(m.code)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-all active:scale-95"
                        title="设为默认模型"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleToggle(m.code, !m.enabled)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all active:scale-95 ${
                        m.enabled
                          ? 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.08]'
                          : 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                      }`}
                    >
                      {m.enabled ? '停用' : '启用'}
                    </button>
                    <button
                      onClick={() => openEdit(m)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-white/[0.08] transition-all active:scale-95"
                    >
                      编辑
                    </button>
                    {!m.isDefault && (
                      <button
                        onClick={() => handleDelete(m.code)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all active:scale-95"
                        title="删除模型"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {deleteTargetCode && (
        <ConfirmModal
          title="删除模型确认"
          message={`确定要删除模型「${deleteTargetCode}」吗？此操作无法撤销。`}
          confirmText="确认删除"
          type="danger"
          onConfirm={confirmDeleteModel}
          onCancel={() => setDeleteTargetCode(null)}
        />
      )}
    </div>
  )
}
