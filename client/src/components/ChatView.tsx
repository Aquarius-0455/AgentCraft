import { useCallback, useEffect, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  User,
  X,
  Wrench,
  Hand,
  ShieldCheck,
  Unlock,
  Trash2,
} from 'lucide-react'
import type { ChatMessage, ModelInfo, SessionMeta } from '../types/agent'
import { ConfirmModal } from './ConfirmModal'

type ApprovalMode = 'FULL_ACCESS' | 'ALWAYS_ASK' | 'SMART'

interface ChatViewProps {
  session: SessionMeta | null // null = 草稿新对话
  selectedModelCode: string
  activeModel: ModelInfo | undefined
  onSessionCreated: (id: string, title: string) => void
  onTurnComplete: () => void
  onOpenModelManager?: () => void
}

/** 简单 Markdown 渲染（不引入额外库） */
function renderMarkdown(text: string): string {
  return text
    .replace(/```([\w]*)\n?([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[hupol])/gm, '')
}

/** 思考过程折叠面板 */
function ReasoningPanel({ reasoning }: { reasoning: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="reasoning-block mb-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-indigo-400/80 hover:text-indigo-300 font-medium w-full text-left"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        <Sparkles className="h-3 w-3" />
        深度思考过程
        <span className="ml-auto text-indigo-500/60 text-[10px]">{reasoning.length} 字</span>
      </button>
      {open && (
        <div className="mt-2 pt-2 border-t border-indigo-500/15 text-indigo-300/70 whitespace-pre-wrap leading-relaxed">
          {reasoning}
        </div>
      )}
    </div>
  )
}

/** 工具调用审批卡片 */
function ToolApprovalCard({
  toolCallId,
  toolName,
  args,
  onApprove,
  onReject,
}: {
  toolCallId: string
  toolName: string
  args: Record<string, unknown>
  onApprove: () => void
  onReject: () => void
}) {
  return (
    <div className="tool-approval-card animate-fade-in">
      <div className="flex items-start gap-2 mb-3">
        <div className="rounded-lg bg-amber-500/20 p-1.5 flex-shrink-0">
          <Wrench className="h-4 w-4 text-amber-400" />
        </div>
        <div>
          <p className="text-sm font-medium text-amber-300">AI 申请调用工具</p>
          <p className="text-xs text-amber-400/60 mt-0.5 font-mono">{toolName}</p>
        </div>
      </div>
      <div className="rounded-lg bg-black/20 border border-white/5 p-3 mb-3">
        <p className="text-[11px] text-slate-500 mb-1 font-medium uppercase tracking-wider">参数</p>
        <pre className="text-xs text-slate-300 whitespace-pre-wrap">{JSON.stringify(args, null, 2)}</pre>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onApprove}
          className="flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2
                     bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30
                     text-emerald-400 text-sm font-medium transition-all active:scale-95"
        >
          <Check className="h-4 w-4" />
          批准执行
        </button>
        <button
          onClick={onReject}
          className="flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2
                     bg-red-500/10 hover:bg-red-500/20 border border-red-500/20
                     text-red-400 text-sm font-medium transition-all active:scale-95"
        >
          <X className="h-4 w-4" />
          拒绝
        </button>
      </div>
    </div>
  )
}

export function ChatView({
  session,
  selectedModelCode,
  activeModel,
  onSessionCreated,
  onTurnComplete,
  onOpenModelManager,
}: ChatViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const pendingSessionId = useRef<string | null>(session?.id ?? null)
  
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('SMART')
  const [showApprovalDropdown, setShowApprovalDropdown] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [attachments, setAttachments] = useState<{ file: File; url: string }[]>([])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map(file => ({
        file,
        url: URL.createObjectURL(file)
      }))
      setAttachments(prev => [...prev, ...newFiles])
    }
    e.target.value = ''
  }

  const removeAttachment = (idx: number) => {
    setAttachments(prev => {
      const target = prev[idx]
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== idx)
    })
  }

  const APPROVAL_MODES = [
    {
      value: 'ALWAYS_ASK',
      icon: Hand,
      title: '请求批准',
      desc: '每一次工具调用都先征求你的同意',
    },
    {
      value: 'SMART',
      icon: ShieldCheck,
      title: '替我审批',
      desc: '查询类直接执行，写入修改类先征求你的同意',
    },
    {
      value: 'FULL_ACCESS',
      icon: Unlock,
      title: '完全访问',
      desc: '所有操作直接执行，不再询问',
    },
  ] as const

  const currentModeInfo = APPROVAL_MODES.find((m) => m.value === approvalMode) ?? APPROVAL_MODES[1]
  const CurrentIcon = currentModeInfo.icon

  // 当 session 变化时同步 ref
  useEffect(() => {
    pendingSessionId.current = session?.id ?? null
  }, [session?.id])

  const {
    messages,
    input,
    setInput,
    setMessages,
    handleSubmit,
    isLoading,
    addToolResult,
    stop,
  } = useChat({
    api: '/api/v1/chat',
    body: {
      sessionId: pendingSessionId.current,
      modelCode: selectedModelCode,
      approvalMode,
    },
    onResponse: (response) => {
      const newId = response.headers.get('X-Session-Id')
      if (newId) {
        pendingSessionId.current = newId
      }
    },
    onFinish: () => {
      if (pendingSessionId.current && !session) {
        const firstUserMsg = messages.find((m) => m.role === 'user')
        onSessionCreated(pendingSessionId.current, firstUserMsg?.content?.slice(0, 20) ?? '新对话')
      }
      onTurnComplete()
    },
  })

  const handleClearHistory = () => {
    setShowClearConfirm(true)
  }

  const confirmClearHistory = () => {
    setMessages([])
    pendingSessionId.current = null
    setShowClearConfirm(false)
  }

  // 切换会话时重置消息列表并加载历史
  useEffect(() => {
    if (!session) {
      setMessages([])
      return
    }
    fetch(`/api/v1/sessions/${session.id}/messages`)
      .then((r) => r.json())
      .then((data: { messages: ChatMessage[] }) => {
        setMessages(
          (data.messages ?? []).map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            reasoning: m.reasoning,
            experimental_attachments: m.experimental_attachments,
          })),
        )
      })
      .catch(() => setMessages([]))
  }, [session?.id])

  // 自动滚动到底部
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading])

  // Enter 发送 / Shift+Enter 换行
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isLoading && (input.trim() || attachments.length > 0)) {
        let fileList: FileList | undefined = undefined
        if (attachments.length > 0) {
          const dt = new DataTransfer()
          attachments.forEach(a => dt.items.add(a.file))
          fileList = dt.files
        }
        handleSubmit(e as unknown as React.FormEvent, { 
          experimental_attachments: fileList,
          allowEmptySubmit: true
        })
        setAttachments([])
      }
    }
  }

  const handleSendClick = (e: React.MouseEvent) => {
    let fileList: FileList | undefined = undefined
    if (attachments.length > 0) {
      const dt = new DataTransfer()
      attachments.forEach(a => dt.items.add(a.file))
      fileList = dt.files
    }
    handleSubmit(e as unknown as React.FormEvent, { 
      experimental_attachments: fileList,
      allowEmptySubmit: true
    })
    setAttachments([])
  }

  const hasMessages = messages.length > 0

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* ── 顶部工具栏 ── */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2">
          {session ? (
            <>
              <span className="text-sm font-medium text-slate-200 truncate max-w-xs">{session.title}</span>
            </>
          ) : (
            <span className="text-sm text-slate-500">新对话（发送第一条消息后自动保存）</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {activeModel && (
            <div className="flex items-center gap-1.5 rounded-full px-3 py-1
                            bg-white/5 border border-white/10 text-xs text-slate-400">
              <div className={`h-1.5 w-1.5 rounded-full ${activeModel.apiKeyConfigured ? 'bg-emerald-400' : 'bg-red-400'}`} />
              {activeModel.label}
              {activeModel.supportsReasoning && (
                <span className="ml-1 rounded px-1 text-[9px] bg-indigo-500/20 text-indigo-400">深思</span>
              )}
            </div>
          )}
          {hasMessages && (
            <button
              onClick={handleClearHistory}
              title="一键清空历史对话"
              className="p-1.5 ml-2 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* ── 消息区域 ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-5 min-h-0">
        {!hasMessages && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-600/20 to-violet-600/20 border border-indigo-500/30
                            shadow-lg shadow-indigo-500/10 flex items-center justify-center mb-4">
              <Sparkles className="h-8 w-8 text-indigo-400" />
            </div>
            <h2 className="text-xl font-bold text-slate-100 tracking-tight">AgentCraft</h2>
            <p className="text-sm text-slate-400 mt-1.5 max-w-xs leading-relaxed">
              {activeModel?.apiKeyConfigured ? (
                '输入你的问题，开启高质多模型智能对话'
              ) : (
                <span>
                  当前模型「{activeModel?.label ?? '未知'}」尚未配置 API Key，
                  <button
                    onClick={onOpenModelManager}
                    className="text-indigo-400 underline font-medium hover:text-indigo-300 ml-1 cursor-pointer"
                  >
                    前往模型管理配置 ➔
                  </button>
                </span>
              )}
            </p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 animate-fade-in ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {/* AI 头像 */}
            {message.role === 'assistant' && (
              <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 border border-white/20
                              shadow-md shadow-indigo-500/20 flex items-center justify-center flex-shrink-0 mt-0.5 text-white">
                <Bot className="h-4 w-4 text-white" />
              </div>
            )}

            <div className={`max-w-[76%] flex flex-col gap-1 ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
              {/* 深度思考折叠面板 */}
              {message.role === 'assistant' && (message as { reasoning?: string }).reasoning && (
                <ReasoningPanel reasoning={(message as { reasoning?: string }).reasoning!} />
              )}

              {/* 消息正文与附件 */}
              {(message.content || (message.experimental_attachments && message.experimental_attachments.length > 0)) && (
                <div className={message.role === 'user' ? 'msg-user' : 'msg-assistant'}>
                  {/* 渲染附件 */}
                  {message.experimental_attachments && message.experimental_attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {message.experimental_attachments.map((att, i) => {
                        const isImage = att.contentType?.startsWith('image/')
                        return isImage ? (
                          <img key={i} src={att.url} alt={att.name || 'Attachment'} className="max-w-[200px] max-h-[200px] rounded-lg border border-white/20 object-contain bg-black/20" />
                        ) : (
                          <div key={i} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-black/20 border border-white/10 text-xs text-slate-200">
                            <Paperclip className="h-3 w-3" />
                            <span className="truncate max-w-[150px]">{att.name || 'Unknown File'}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* 渲染文字 */}
                  {message.content && (
                    message.role === 'assistant' ? (
                      <div
                        className="prose-chat"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                      />
                    ) : (
                      <p className="text-sm text-slate-100 whitespace-pre-wrap">{message.content}</p>
                    )
                  )}
                </div>
              )}

              {/* 工具调用审批卡片 */}
              {message.toolInvocations?.map((inv) => {
                if (inv.state === 'call') {
                  return (
                    <ToolApprovalCard
                      key={inv.toolCallId}
                      toolCallId={inv.toolCallId}
                      toolName={inv.toolName}
                      args={inv.args as Record<string, unknown>}
                      onApprove={() => addToolResult({ toolCallId: inv.toolCallId, result: '用户已批准，请执行' })}
                      onReject={() => addToolResult({ toolCallId: inv.toolCallId, result: '用户拒绝了此操作，请说明并调整策略' })}
                    />
                  )
                }
                if (inv.state === 'result') {
                  return (
                    <div key={inv.toolCallId} className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-slate-400">
                      <span className="text-slate-500 font-mono">{inv.toolName}</span>
                      {' → '}
                      <span className="text-slate-300">{JSON.stringify(inv.result)}</span>
                    </div>
                  )
                }
                return null
              })}
            </div>

            {/* 用户头像 */}
            {message.role === 'user' && (
              <div className="h-8 w-8 rounded-xl bg-slate-800 border border-white/15 shadow-sm
                              flex items-center justify-center flex-shrink-0 mt-0.5 text-slate-300">
                <User className="h-4 w-4 text-slate-300" />
              </div>
            )}
          </div>
        ))}

        {/* 生成中动画 */}
        {isLoading && messages[messages.length - 1]?.role === 'user' && (
          <div className="flex gap-3 animate-fade-in">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 border border-white/20
                            shadow-md shadow-indigo-500/20 flex items-center justify-center flex-shrink-0 text-white">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <div className="msg-assistant flex items-center gap-2">
              <Loader2 className="h-4 w-4 text-indigo-400 animate-spin" />
              <span className="text-sm text-slate-300 font-medium">AgentCraft 正在思考生成中...</span>
            </div>
          </div>
        )}
      </div>

      {/* ── 输入区域 ── */}
      <div className="flex-shrink-0 px-4 pb-4">
        <div className="relative rounded-xl border border-white/10 bg-white/5 focus-within:border-accent-500/50
                        focus-within:ring-1 focus-within:ring-accent-500/20 transition-all duration-200 flex flex-col">
          {/* 附件预览区 */}
          {attachments.length > 0 && (
            <div className="flex gap-3 px-4 pt-4 pb-1 overflow-x-auto">
              {attachments.map((att, i) => {
                const isImage = att.file.type.startsWith('image/')
                return (
                  <div key={i} className="relative group flex-shrink-0">
                    {isImage ? (
                      <img src={att.url} alt={att.file.name} className="h-14 w-14 object-cover rounded-lg border border-white/20 shadow-sm" />
                    ) : (
                      <div className="h-14 w-24 flex flex-col items-center justify-center rounded-lg border border-white/20 bg-slate-800 shadow-sm text-slate-300 px-2">
                        <Paperclip className="h-4 w-4 mb-1" />
                        <span className="text-[10px] truncate w-full text-center">{att.file.name}</span>
                      </div>
                    )}
                    <button
                      onClick={() => removeAttachment(i)}
                      className="absolute -top-1.5 -right-1.5 bg-slate-800 rounded-full p-0.5 border border-white/20 text-slate-300 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity z-10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="输入消息... (Enter 发送，Shift+Enter 换行)"
            rows={1}
            className="w-full resize-none bg-transparent px-4 pt-3 pb-12 text-sm text-slate-200
                       placeholder-slate-600 focus:outline-none leading-relaxed"
            style={{ maxHeight: '160px', overflowY: 'auto' }}
            onInput={(e) => {
              const t = e.currentTarget
              t.style.height = 'auto'
              t.style.height = `${Math.min(t.scrollHeight, 160)}px`
            }}
          />

          {/* 底部左侧：审批模式下拉选择器 */}
          <div className="absolute bottom-2.5 left-3 flex items-center gap-2 z-20">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowApprovalDropdown((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs
                           bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300
                           transition-all active:scale-95"
              >
                <CurrentIcon className="h-3.5 w-3.5 text-indigo-400" />
                <span className="font-medium">{currentModeInfo.title}</span>
                <ChevronDown className="h-3 w-3 text-slate-500" />
              </button>

              {showApprovalDropdown && (
                <div className="absolute bottom-full left-0 mb-2 w-72 rounded-2xl border border-white/12
                                bg-slate-800/95 backdrop-blur-xl shadow-2xl p-2 z-50 animate-slide-up">
                  {APPROVAL_MODES.map((m) => {
                    const ItemIcon = m.icon
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          setApprovalMode(m.value)
                          setShowApprovalDropdown(false)
                        }}
                        className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-colors ${
                          approvalMode === m.value
                            ? 'bg-accent-500/15 border border-accent-500/30'
                            : 'hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <ItemIcon className="h-4 w-4 text-indigo-400 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-slate-200">{m.title}</p>
                            {approvalMode === m.value && <Check className="h-3.5 w-3.5 text-accent-400" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{m.desc}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            {input.length > 0 && <span className="text-[10px] text-slate-600">{input.length} 字</span>}
          </div>

          {/* 底部右侧：发送/停止按钮 */}
          <div className="absolute bottom-2.5 right-3 flex items-center gap-1.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-white/10 rounded-lg transition-colors"
              title="上传文件"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            {isLoading && (
              <button
                onClick={stop}
                className="rounded-lg px-2 py-1 text-xs text-red-400 hover:bg-red-500/10 transition-all"
              >
                停止
              </button>
            )}
            <button
              onClick={handleSendClick}
              disabled={isLoading || (!input.trim() && attachments.length === 0)}
              className="h-8 w-8 flex items-center justify-center rounded-xl
                         bg-gradient-to-tr from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-30 disabled:cursor-not-allowed
                         text-white transition-all duration-150 active:scale-95 shadow-md shadow-indigo-500/20"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      {showClearConfirm && (
        <ConfirmModal
          title="清空对话"
          message="确定要清空当前对话历史吗？这将会开启一段全新的对话，且无法恢复。"
          confirmText="清空"
          cancelText="取消"
          type="danger"
          onConfirm={confirmClearHistory}
          onCancel={() => setShowClearConfirm(false)}
        />
      )}
    </div>
  )
}
