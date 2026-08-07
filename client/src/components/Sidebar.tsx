import { useState } from 'react'
import {
  Bot,
  BookOpen,
  CalendarClock,
  ChevronDown,
  MessageSquarePlus,
  MoreHorizontal,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { ModelInfo, SessionMeta } from '../types/agent'

interface SidebarProps {
  sessions: SessionMeta[]
  activeSessionId: string | null
  models: ModelInfo[]
  selectedModelCode: string
  onNewChat: () => void
  onSelectSession: (session: SessionMeta) => void
  onDeleteSession: (id: string) => void
  onClearAllSessions: () => void
  onOpenModelManager: () => void
  onOpenMemory: () => void
  onModelChange: (code: string) => void
}

export function Sidebar({
  sessions,
  activeSessionId,
  models,
  selectedModelCode,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onClearAllSessions,
  onOpenModelManager,
  onOpenMemory,
  onModelChange,
}: SidebarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [showModelPicker, setShowModelPicker] = useState(false)

  const activeModel = models.find((m) => m.code === selectedModelCode)

  return (
    <aside className="flex h-full w-64 flex-shrink-0 flex-col glass-panel border-r border-white/8">
      {/* ── Logo 区 ── */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 shadow-lg shadow-indigo-500/25 border border-white/20">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold text-slate-100 tracking-tight leading-none">AgentCraft</span>
            <span className="text-[10px] text-slate-400 font-medium tracking-wide mt-0.5">AI Agent Workbench</span>
          </div>
        </div>
        <span className="rounded-md px-1.5 py-0.5 text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
          PRO
        </span>
      </div>

      {/* ── 新建对话按钮 ── */}
      <div className="px-3 pt-3.5 pb-2">
        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5
                     bg-gradient-to-r from-indigo-600/20 to-violet-600/20 hover:from-indigo-600/35 hover:to-violet-600/35
                     border border-indigo-500/30 hover:border-indigo-500/50
                     text-indigo-300 hover:text-white text-sm font-medium
                     shadow-md shadow-indigo-500/5 transition-all duration-200 active:scale-[0.98]"
        >
          <MessageSquarePlus className="h-4 w-4" />
          新建对话
        </button>
      </div>

      {/* ── 快捷功能入口 ── */}
      <div className="px-3 pb-2 flex gap-1.5">
        <button
          onClick={onOpenMemory}
          className="flex-1 flex items-center gap-1.5 rounded-lg px-2 py-2
                     text-slate-400 hover:text-slate-200 hover:bg-white/5
                     text-xs transition-all duration-150"
        >
          <BookOpen className="h-3.5 w-3.5" />
          记忆库
        </button>
        <button
          onClick={onOpenModelManager}
          className="flex-1 flex items-center gap-1.5 rounded-lg px-2 py-2
                     text-slate-400 hover:text-slate-200 hover:bg-white/5
                     text-xs transition-all duration-150"
        >
          <Settings2 className="h-3.5 w-3.5" />
          模型管理
        </button>
      </div>

      {/* ── 历史对话列表 ── */}
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CalendarClock className="h-8 w-8 text-slate-600 mb-2" />
            <p className="text-xs text-slate-500">暂无对话记录</p>
            <p className="text-xs text-slate-600 mt-1">点击「新建对话」开始</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2 pb-1 pt-1">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                历史对话
              </span>
              <button
                onClick={onClearAllSessions}
                className="text-[10px] flex items-center text-slate-500 hover:text-red-400 hover:bg-red-500/10 px-1.5 py-0.5 rounded transition-all"
                title="清空全部记录"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                清空
              </button>
            </div>
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`group relative flex items-center rounded-xl px-2.5 py-2 cursor-pointer transition-all duration-150
                  ${activeSessionId === s.id
                    ? 'bg-gradient-to-r from-indigo-500/20 to-violet-500/10 border-l-2 border-indigo-400 border-y border-r border-indigo-500/20 text-slate-100 font-medium shadow-sm'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200 border border-transparent'
                  }`}
                onClick={() => onSelectSession(s)}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <Bot className="h-3.5 w-3.5 mr-2 flex-shrink-0 opacity-60" />
                <span className="flex-1 truncate text-sm leading-snug">{s.title}</span>

                {/* 删除按钮（hover 显示） */}
                {(hoveredId === s.id || activeSessionId === s.id) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteSession(s.id)
                    }}
                    className="ml-1 flex-shrink-0 rounded p-0.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── 底部模型切换器 ── */}
      <div className="border-t border-white/10 p-3">
        <p className="mb-1.5 text-[10px] font-medium text-slate-500 uppercase tracking-wider px-1">
          当前模型
        </p>
        <div className="relative">
          <button
            onClick={() => setShowModelPicker((v) => !v)}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2
                       bg-white/5 hover:bg-white/8 border border-white/10
                       text-slate-300 text-sm transition-all duration-150"
          >
            <div className={`h-2 w-2 rounded-full flex-shrink-0 ${
              activeModel?.apiKeyConfigured ? 'bg-emerald-400' : 'bg-red-400 animate-pulse-soft'
            }`} />
            <span className="flex-1 text-left truncate text-xs">
              {activeModel?.label ?? '选择模型'}
            </span>
            {activeModel?.supportsReasoning && (
              <span className="rounded px-1 py-0.5 text-[9px] bg-indigo-500/20 text-indigo-400 font-medium flex-shrink-0">
                深思
              </span>
            )}
            <ChevronDown className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
          </button>

          {showModelPicker && (
            <div className="absolute bottom-full left-0 right-0 mb-1 rounded-lg border border-white/12
                            bg-surface-200/95 backdrop-blur-xl shadow-2xl z-50 py-1 animate-slide-up">
              {models.map((m) => (
                <button
                  key={m.code}
                  onClick={() => { onModelChange(m.code); setShowModelPicker(false) }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors text-left
                    ${m.code === selectedModelCode ? 'bg-accent-500/15 text-accent-300' : 'text-slate-300 hover:bg-white/5'}`}
                >
                  <div className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${m.apiKeyConfigured ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  <span className="flex-1 truncate text-xs">{m.label}</span>
                  {m.supportsReasoning && (
                    <span className="rounded px-1 py-0.5 text-[9px] bg-indigo-500/20 text-indigo-400">深思</span>
                  )}
                  {!m.apiKeyConfigured && (
                    <span className="text-[9px] text-red-400">未配置</span>
                  )}
                </button>
              ))}
              {models.length === 0 && (
                <p className="px-3 py-2 text-xs text-slate-500">暂无可用模型，请先配置</p>
              )}
              <div className="border-t border-white/10 mt-1 pt-1">
                <button
                  onClick={() => {
                    setShowModelPicker(false)
                    onOpenModelManager()
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-indigo-400 hover:text-indigo-300 hover:bg-white/5 transition-colors text-left font-medium"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>模型管理...</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
