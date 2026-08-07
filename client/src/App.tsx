import { useEffect, useState, useCallback } from 'react'
import { Sidebar } from './components/Sidebar'
import { ChatView } from './components/ChatView'
import { ModelModal } from './components/ModelModal'
import { MemoryModal } from './components/MemoryModal'
import { ConfirmModal } from './components/ConfirmModal'
import type { ModelInfo, SessionMeta } from './types/agent'

export default function App() {
  const [sessions, setSessions] = useState<SessionMeta[]>([])
  const [models, setModels] = useState<ModelInfo[]>([])
  const [activeSession, setActiveSession] = useState<SessionMeta | null>(null)
  const [draftId, setDraftId] = useState(0)
  const [selectedModelCode, setSelectedModelCode] = useState<string>('')
  const [showModelModal, setShowModelModal] = useState(false)
  const [showMemoryModal, setShowMemoryModal] = useState(false)
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null)
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false)

  // 加载可用模型列表
  const loadModels = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/models')
      const data = await res.json() as { models: ModelInfo[] }
      const list = data.models ?? []
      setModels(list)
      if (list.length > 0) {
        setModels(list)
        setSelectedModelCode((current) => {
          const exists = list.some((m) => m.code === current)
          if (!current || !exists) {
            const defaultModel = list.find((m) => m.isDefault) ?? list[0]
            return defaultModel.code
          }
          return current
        })
      }
    } catch {
      console.error('[App] 模型列表加载失败')
    }
  }, [])

  // 加载会话列表
  const loadSessions = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/sessions')
      const data = await res.json() as { sessions: SessionMeta[] }
      setSessions(data.sessions ?? [])
    } catch {
      console.error('[App] 会话列表加载失败')
    }
  }, [])

  useEffect(() => {
    loadModels()
    loadSessions()
  }, [])

  // 新建对话（草稿模式：不创建数据库记录，发送首条消息时后端自动创建）
  const handleNewChat = () => {
    setActiveSession(null)
    setDraftId((prev) => prev + 1)
  }

  // 切换历史会话
  const handleSelectSession = (session: SessionMeta) => {
    setActiveSession(session)
  }

  // 删除会话
  const handleDeleteSession = (id: string) => {
    setDeleteSessionId(id)
  }

  const confirmDeleteSession = async () => {
    if (!deleteSessionId) return
    const id = deleteSessionId
    setDeleteSessionId(null)
    await fetch(`/api/v1/sessions/${id}`, { method: 'DELETE' })
    if (activeSession?.id === id) setActiveSession(null)
    await loadSessions()
  }

  const confirmClearAllSessions = async () => {
    setShowClearAllConfirm(false)
    await fetch('/api/v1/sessions', { method: 'DELETE' })
    setActiveSession(null)
    await loadSessions()
  }

  // 后端草稿物化后回调：创建了真实会话
  const handleSessionCreated = useCallback(
    async (id: string, title: string) => {
      const newSession: SessionMeta = {
        id,
        title,
        modelCode: selectedModelCode,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setActiveSession(newSession)
      await loadSessions()
    },
    [selectedModelCode, loadSessions],
  )

  // 一轮对话完成后刷新会话列表（更新标题与时间戳）
  const handleTurnComplete = useCallback(async () => {
    await loadSessions()
  }, [loadSessions])

  const activeModel = models.find((m) => m.code === selectedModelCode)

  return (
    <div className="flex h-screen w-full overflow-hidden bg-surface-300">
      {/* ── 左侧边栏 ── */}
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSession?.id ?? null}
        models={models}
        selectedModelCode={selectedModelCode}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onClearAllSessions={() => setShowClearAllConfirm(true)}
        onOpenModelManager={() => setShowModelModal(true)}
        onOpenMemory={() => setShowMemoryModal(true)}
        onModelChange={setSelectedModelCode}
      />

      {/* ── 主对话区 ── */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col">
        <ChatView
          key={activeSession?.id ? `session-${activeSession.id}` : `draft-session-${draftId}`}
          session={activeSession}
          selectedModelCode={selectedModelCode}
          activeModel={activeModel}
          onSessionCreated={handleSessionCreated}
          onTurnComplete={handleTurnComplete}
          onOpenModelManager={() => setShowModelModal(true)}
        />
      </main>

      {/* ── 弹窗层 ── */}
      {showModelModal && (
        <ModelModal
          onClose={() => {
            setShowModelModal(false)
            loadModels()
          }}
        />
      )}
      {showMemoryModal && (
        <MemoryModal onClose={() => setShowMemoryModal(false)} />
      )}
      {deleteSessionId && (
        <ConfirmModal
          title="删除对话确认"
          message="确定要删除此历史对话吗？此操作无法撤销。"
          confirmText="确认删除"
          type="danger"
          onConfirm={confirmDeleteSession}
          onCancel={() => setDeleteSessionId(null)}
        />
      )}
      {showClearAllConfirm && (
        <ConfirmModal
          title="批量清空历史记录"
          message="确定要清空左侧列表的所有对话记录吗？此操作将会彻底删除所有历史会话且无法恢复。"
          confirmText="全部清空"
          type="danger"
          onConfirm={confirmClearAllSessions}
          onCancel={() => setShowClearAllConfirm(false)}
        />
      )}
    </div>
  )
}
