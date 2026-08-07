import { useEffect, useState } from 'react'
import { BookOpen, FilePlus, Loader2, Save, Trash2, X } from 'lucide-react'
import type { MemoryFile } from '../types/agent'
import { ConfirmModal } from './ConfirmModal'

interface MemoryModalProps {
  onClose: () => void
}

export function MemoryModal({ onClose }: MemoryModalProps) {
  const [files, setFiles] = useState<MemoryFile[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedFile, setSelectedFile] = useState<MemoryFile | null>(null)
  const [editContent, setEditContent] = useState('')
  const [editFilename, setEditFilename] = useState('')
  const [isNew, setIsNew] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTargetFilename, setDeleteTargetFilename] = useState<string | null>(null)

  const loadFiles = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/v1/memory')
      const data = await res.json() as { files: MemoryFile[] }
      setFiles(data.files ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadFiles() }, [])

  const openFile = (file: MemoryFile) => {
    setSelectedFile(file)
    setEditContent(file.content)
    setEditFilename(file.filename)
    setIsNew(false)
    setError('')
  }

  const openNew = () => {
    setSelectedFile(null)
    setEditContent(`# 我的记忆\n\n`)
    setEditFilename(`memory-${Date.now()}.md`)
    setIsNew(true)
    setError('')
  }

  const save = async () => {
    if (!editFilename.trim()) { setError('文件名不能为空'); return }
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/v1/memory/${encodeURIComponent(editFilename)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editContent }),
      })
      if (!res.ok) {
        const d = await res.json() as { error: string }
        throw new Error(d.error)
      }
      await loadFiles()
      setIsNew(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (filename: string) => {
    setDeleteTargetFilename(filename)
  }

  const confirmDeleteFile = async () => {
    if (!deleteTargetFilename) return
    const filename = deleteTargetFilename
    setDeleteTargetFilename(null)
    await fetch(`/api/v1/memory/${encodeURIComponent(filename)}`, { method: 'DELETE' })
    if (selectedFile?.filename === filename) {
      setSelectedFile(null)
      setEditContent('')
    }
    await loadFiles()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6 animate-fade-in">
      <div className="relative w-full max-w-5xl h-[82vh] flex flex-col rounded-2xl glass-panel shadow-2xl border border-white/10 bg-surface-200 animate-slide-up">
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-accent-400" />
            <h2 className="text-base font-semibold text-slate-100">记忆库</h2>
            <span className="text-xs text-slate-500 ml-1">— Profile 内容将自动注入到每次对话的系统提示词中</span>
          </div>
          <button onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* 左侧文件列表 */}
          <div className="w-52 flex-shrink-0 border-r border-white/10 flex flex-col">
            <div className="p-3 border-b border-white/5">
              <button onClick={openNew} className="w-full btn-ghost border border-white/10 text-xs justify-center">
                <FilePlus className="h-3.5 w-3.5" />
                新建记忆文件
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 text-slate-500 animate-spin" />
                </div>
              ) : files.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">暂无记忆文件</p>
              ) : (
                files.map((f) => (
                  <div
                    key={f.filename}
                    className={`group flex items-center gap-1.5 rounded-lg px-2 py-2 cursor-pointer transition-all
                      ${selectedFile?.filename === f.filename
                        ? 'bg-accent-500/15 border border-accent-500/25'
                        : 'hover:bg-white/5 border border-transparent'
                      }`}
                    onClick={() => openFile(f)}
                  >
                    <BookOpen className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
                    <span className="flex-1 text-xs text-slate-300 truncate">{f.filename}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(f.filename) }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-500 hover:text-red-400 transition-all rounded"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 右侧编辑区 */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            {selectedFile || isNew ? (
              <>
                <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5 flex-shrink-0">
                  <input
                    className="flex-1 input-field font-mono text-xs py-1.5"
                    value={editFilename}
                    disabled={!isNew}
                    onChange={(e) => setEditFilename(e.target.value)}
                    placeholder="文件名（如 user-profile.md）"
                  />
                  <button onClick={save} disabled={saving} className="btn-primary text-xs py-1.5">
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {saving ? '保存中...' : '保存'}
                  </button>
                </div>

                {error && (
                  <div className="mx-4 mt-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
                    {error}
                  </div>
                )}

                <textarea
                  className="flex-1 min-h-0 bg-transparent px-4 py-3 text-sm text-slate-300
                             font-mono leading-relaxed focus:outline-none resize-none"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="用 Markdown 格式记录用户偏好、背景信息、工作习惯..."
                />
              </>
            ) : (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-6">
                <BookOpen className="h-10 w-10 text-slate-600 mb-3" />
                <p className="text-sm text-slate-400 font-medium">记忆库</p>
                <p className="text-xs text-slate-500 mt-1 max-w-64">
                  从左侧选择文件进行编辑，或创建新的记忆文件。<br />
                  这些内容将在每次对话时自动注入到 AI 的系统提示词中。
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      {deleteTargetFilename && (
        <ConfirmModal
          title="删除记忆文件确认"
          message={`确定要删除记忆文件「${deleteTargetFilename}」吗？此操作无法撤销。`}
          confirmText="确认删除"
          type="danger"
          onConfirm={confirmDeleteFile}
          onCancel={() => setDeleteTargetFilename(null)}
        />
      )}
    </div>
  )
}
