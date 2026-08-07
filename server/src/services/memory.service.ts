import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../../data')
const MEMORY_DIR = path.join(DATA_DIR, 'memory')
const PROFILE_DIR = path.join(MEMORY_DIR, 'profile')

/** 初始化记忆库目录结构 */
export function ensureMemoryDir(): void {
  if (!fs.existsSync(PROFILE_DIR)) fs.mkdirSync(PROFILE_DIR, { recursive: true })
  // 创建一个默认的用户画像示例文件
  const exampleFile = path.join(PROFILE_DIR, 'user-profile.md')
  if (!fs.existsSync(exampleFile)) {
    fs.writeFileSync(
      exampleFile,
      `# 用户偏好与背景

## 回答风格
- 请用简洁、专业的中文回答
- 代码示例请给出完整可运行的版本
- 涉及技术选型时，说明优缺点

## 背景信息
- 技术栈：TypeScript / React / Node.js
- 工作领域：全栈 Web 开发
`,
      'utf-8',
    )
  }
}

export interface MemoryFile {
  filename: string
  content: string
  size: number
  updatedAt: string
}

/** 读取 profile 目录下所有 .md 文件内容，拼成 system prompt 注入段 */
export function buildMemorySystemPrompt(): string {
  if (!fs.existsSync(PROFILE_DIR)) return ''
  const files = fs.readdirSync(PROFILE_DIR).filter((f) => f.endsWith('.md'))
  if (files.length === 0) return ''
  const contents = files
    .map((f) => fs.readFileSync(path.join(PROFILE_DIR, f), 'utf-8').trim())
    .filter(Boolean)
  if (contents.length === 0) return ''
  return `\n\n## 用户背景与偏好（长期记忆）\n\n${contents.join('\n\n---\n\n')}`
}

/** 列出所有记忆文件元信息 */
export function listMemoryFiles(): MemoryFile[] {
  if (!fs.existsSync(PROFILE_DIR)) return []
  return fs
    .readdirSync(PROFILE_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((filename) => {
      const filepath = path.join(PROFILE_DIR, filename)
      const stat = fs.statSync(filepath)
      return {
        filename,
        content: fs.readFileSync(filepath, 'utf-8'),
        size: stat.size,
        updatedAt: stat.mtime.toISOString(),
      }
    })
}

/** 保存记忆文件（创建或覆盖） */
export function saveMemoryFile(filename: string, content: string): void {
  // 只允许 .md 文件，防止路径穿越
  const safe = path.basename(filename)
  if (!safe.endsWith('.md')) throw new Error('记忆文件必须是 .md 格式')
  fs.writeFileSync(path.join(PROFILE_DIR, safe), content, 'utf-8')
}

/** 删除记忆文件 */
export function deleteMemoryFile(filename: string): void {
  const safe = path.basename(filename)
  const target = path.join(PROFILE_DIR, safe)
  if (!fs.existsSync(target)) throw new Error('文件不存在')
  fs.unlinkSync(target)
}
