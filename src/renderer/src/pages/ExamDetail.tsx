import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  EXPORT_FORMATS,
  EXPORT_FORMAT_LABELS,
  EXPORT_VARIANTS,
  EXPORT_VARIANT_LABELS,
  isChoiceType,
  questionTypeLabel,
  QUESTION_TYPES,
  type AttemptSummary,
  type Exam,
  type ExportFormat,
  type ExportVariant,
  type Question,
  type QuestionType
} from '@shared/exam'
import { useAppStore } from '../store'
import { Figure, RichText } from '../components/RichText'
import { Loader } from '../components/Loader'

type ExamDetailProps = {
  examId: string
  onBack: () => void
  onStartAttempt: (attemptId: string) => void
  onOpenAttempt: (attemptId: string) => void
}

const POLL_INTERVAL = 1500
const MAX_OPTIONS = 8

const STATUS_LABELS: Record<Exam['status'], string> = {
  draft: '待生成',
  generating: '生成中',
  ready: '已生成',
  failed: '生成失败'
}

const STATUS_STYLES: Record<Exam['status'], string> = {
  draft: 'bg-slate-100 text-slate-600',
  generating: 'bg-sky-100/90 text-sky-700',
  ready: 'bg-emerald-100/85 text-emerald-700',
  failed: 'bg-rose-100/85 text-rose-700'
}

function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw.replace(/^Error invoking remote method '[^']*':\s*/, '').replace(/^Error:\s*/, '')
}

function groupByType(questions: Question[]): Array<{ type: Question['type']; items: Question[] }> {
  const groups: Array<{ type: Question['type']; items: Question[] }> = []
  for (const question of questions) {
    const last = groups[groups.length - 1]
    if (last && last.type === question.type) {
      last.items.push(question)
    } else {
      groups.push({ type: question.type, items: [question] })
    }
  }
  return groups
}

function SourceText({ question }: { question: Question }) {
  if (question.sourceKind === 'web' && question.sourceRef) {
    return (
      <a className="text-indigo-600 underline" href={question.sourceRef} target="_blank" rel="noreferrer">
        {question.sourceRef}
      </a>
    )
  }
  if (question.sourceKind === 'material') return <>{question.sourceRef}</>
  return <>模型知识</>
}

function QuestionCard({ question, showAnswers }: { question: Question; showAnswers: boolean }) {
  const flagged = question.reviewStatus === 'flagged'
  return (
    <li className={`paper p-6 ${flagged ? 'border-amber-200' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-2 text-sm leading-relaxed text-slate-800">
          <span className="shrink-0 font-medium text-slate-500">{question.seq}.</span>
          <RichText text={question.stem} className="min-w-0 flex-1" />
        </div>
        <span className="chip shrink-0 bg-slate-100 text-slate-600">{question.score} 分</span>
      </div>

      <Figure svg={question.figure} className="rich-figure" />

      {question.options && (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {question.options.map((option) => (
            <li key={option.label}>
              <span className="mr-2 font-medium text-slate-500">{option.label}.</span>
              <RichText text={option.text} inline />
            </li>
          ))}
        </ul>
      )}

      {showAnswers && (
        <div className="answer-box mt-4 space-y-1.5 p-4 text-sm">
          <div className="text-slate-700">
            <span className="font-medium text-slate-800">答案：</span>
            <RichText text={question.answer} inline />
          </div>
          <div className="leading-relaxed text-slate-600">
            <span className="font-medium text-slate-800">解析：</span>
            <RichText text={question.explanation} />
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>知识点：{question.knowledgePoints.join('、')}</span>
        <span>难度：{DIFFICULTY_LABELS[question.difficulty]}</span>
        <span>
          来源：<SourceText question={question} />
        </span>
      </div>

      {question.reviewNote && (
        <div
          className={`mt-3 rounded-2xl px-4 py-2.5 text-xs ${
            flagged ? 'bg-amber-100/70 text-amber-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {flagged ? '需要人工确认：' : ''}
          {question.reviewNote}
        </div>
      )}
    </li>
  )
}

type EditorProps = {
  question: Question
  dirty: boolean
  busy: boolean
  onChange: (next: Question) => void
  onSave: () => void
  onDelete: () => void
  onRegenerate: (feedback: string) => void
  onDragStart: () => void
  onDrop: () => void
}

function OptionsField({ question, onChange }: { question: Question; onChange: (next: Question) => void }) {
  const options = question.options ?? []

  function setText(index: number, text: string) {
    onChange({
      ...question,
      options: options.map((option, position) => (position === index ? { ...option, text } : option))
    })
  }

  function addOption() {
    onChange({
      ...question,
      options: [...options, { label: String.fromCharCode(65 + options.length), text: '' }]
    })
  }

  function removeOption(index: number) {
    const remaining = options.filter((_, position) => position !== index)
    const letters = [...question.answer.toUpperCase()]
      .map((letter) => letter.charCodeAt(0) - 65)
      .filter((position) => position >= 0 && position < options.length)
      .filter((position) => position !== index)
      .map((position) => (position > index ? position - 1 : position))
    onChange({
      ...question,
      options: remaining.map((option, position) => ({
        ...option,
        label: String.fromCharCode(65 + position)
      })),
      answer: letters.map((position) => String.fromCharCode(65 + position)).join('')
    })
  }

  return (
    <div className="mt-4">
      <span className="label">选项</span>
      <div className="space-y-2">
        {options.map((option, index) => (
          <div key={index} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-sm font-medium text-slate-500">{option.label}.</span>
            <input
              className="field"
              value={option.text}
              onChange={(event) => setText(index, event.target.value)}
            />
            <button
              type="button"
              className="shrink-0 rounded-full px-2 py-1 text-sm text-slate-400 transition hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
              disabled={options.length <= 2}
              onClick={() => removeOption(index)}
            >
              删除
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-2 text-sm text-indigo-600 transition hover:text-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={options.length >= MAX_OPTIONS}
        onClick={addOption}
      >
        + 添加选项
      </button>
    </div>
  )
}

function AnswerField({ question, onChange }: { question: Question; onChange: (next: Question) => void }) {
  if (question.type === 'single_choice' || question.type === 'multiple_choice') {
    const picked = [...question.answer.toUpperCase()]
    function toggle(label: string) {
      if (question.type === 'single_choice') {
        onChange({ ...question, answer: label })
        return
      }
      const next = new Set(picked)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      onChange({ ...question, answer: [...next].sort().join('') })
    }

    return (
      <div className="flex flex-wrap gap-2">
        {(question.options ?? []).map((option) => (
          <button
            key={option.label}
            type="button"
            onClick={() => toggle(option.label)}
            className={`h-9 w-9 rounded-2xl text-sm font-medium transition ${
              picked.includes(option.label)
                ? 'btn-primary'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    )
  }

  if (question.type === 'true_false') {
    return (
      <div className="flex gap-2">
        {['正确', '错误'].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onChange({ ...question, answer: value })}
            className={`btn ${question.answer === value ? 'btn-primary' : 'btn-soft'}`}
          >
            {value}
          </button>
        ))}
      </div>
    )
  }

  return (
    <textarea
      className="field"
      rows={2}
      value={question.answer}
      onChange={(event) => onChange({ ...question, answer: event.target.value })}
    />
  )
}

function QuestionEditor({
  question,
  dirty,
  busy,
  onChange,
  onSave,
  onDelete,
  onRegenerate,
  onDragStart,
  onDrop
}: EditorProps) {
  const [dragEnabled, setDragEnabled] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const customTypes = useAppStore((state) => state.customTypes)
  const isChoice = isChoiceType(question.type)

  return (
    <li
      draggable={dragEnabled}
      onDragStart={onDragStart}
      onDragEnd={() => setDragEnabled(false)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      className={`paper-lift p-6 ${dirty ? 'ring-2 ring-indigo-300' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span
          title="拖拽调整顺序"
          className="cursor-grab select-none text-lg leading-none text-slate-400"
          onMouseDown={() => setDragEnabled(true)}
          onMouseUp={() => setDragEnabled(false)}
        >
          ⠿
        </span>
        <span className="text-sm font-medium text-slate-500">{question.seq}.</span>
        <span className="chip bg-indigo-100/80 text-indigo-700">
          {questionTypeLabel(question.type, customTypes)}
        </span>
        <label className="ml-auto flex shrink-0 items-center gap-2 text-sm whitespace-nowrap text-slate-600">
          分值
          <input
            type="number"
            min="0.5"
            step="0.5"
            className="field w-20"
            value={question.score}
            onChange={(event) => onChange({ ...question, score: Number(event.target.value) })}
          />
        </label>
      </div>

      <div className="mt-4">
        <span className="label">题干</span>
        <textarea
          className="field"
          rows={3}
          value={question.stem}
          onChange={(event) => onChange({ ...question, stem: event.target.value })}
        />
      </div>

      {isChoice && <OptionsField question={question} onChange={onChange} />}

      <div className="mt-4">
        <span className="label">答案</span>
        <AnswerField question={question} onChange={onChange} />
      </div>

      <div className="mt-4">
        <span className="label">解析</span>
        <textarea
          className="field"
          rows={3}
          value={question.explanation}
          onChange={(event) => onChange({ ...question, explanation: event.target.value })}
        />
      </div>

      <div className="mt-4">
        <span className="label">配图（SVG，可留空）</span>
        <textarea
          className="field font-mono text-xs"
          rows={3}
          placeholder="<svg viewBox=&quot;0 0 400 300&quot; xmlns=&quot;http://www.w3.org/2000/svg&quot;>…</svg>"
          value={question.figure ?? ''}
          onChange={(event) =>
            onChange({ ...question, figure: event.target.value === '' ? null : event.target.value })
          }
        />
        <Figure svg={question.figure} className="rich-figure" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <span className="label">知识点</span>
          <input
            className="field"
            value={question.knowledgePoints[0] ?? ''}
            onChange={(event) => onChange({ ...question, knowledgePoints: [event.target.value] })}
          />
        </div>
        <div>
          <span className="label">难度</span>
          <select
            className="field"
            value={question.difficulty}
            onChange={(event) =>
              onChange({ ...question, difficulty: event.target.value as Question['difficulty'] })
            }
          >
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {DIFFICULTY_LABELS[difficulty]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 text-xs text-slate-500">
        来源：<SourceText question={question} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={onSave}>
          保存
        </button>
        <button
          type="button"
          className="btn btn-soft"
          disabled={busy}
          onClick={() => setFeedbackOpen((open) => !open)}
        >
          重新生成
        </button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={onDelete}>
          删除
        </button>
        {busy && <span className="text-xs text-slate-500">处理中…</span>}
      </div>

      {feedbackOpen && (
        <div className="mt-3 flex gap-2">
          <input
            className="field"
            placeholder="可选：告诉模型希望怎么改，例如「选项太简单」"
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary shrink-0"
            disabled={busy}
            onClick={() => {
              onRegenerate(feedback)
              setFeedbackOpen(false)
              setFeedback('')
            }}
          >
            确认重写
          </button>
        </div>
      )}
    </li>
  )
}

export function ExamDetail({ examId, onBack, onStartAttempt, onOpenAttempt }: ExamDetailProps) {
  const exam = useAppStore((state) => state.exam)
  const loadExam = useAppStore((state) => state.loadExam)
  const generateExam = useAppStore((state) => state.generateExam)
  const customTypes = useAppStore((state) => state.customTypes)
  const [showAnswers, setShowAnswers] = useState(true)
  const [starting, setStarting] = useState(false)
  const [attempts, setAttempts] = useState<AttemptSummary[]>([])

  const [editing, setEditing] = useState(false)
  const [items, setItems] = useState<Question[]>([])
  const [saved, setSaved] = useState<Question[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [newType, setNewType] = useState<QuestionType>('single_choice')
  const [newScore, setNewScore] = useState('3')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf')
  const [exportVariant, setExportVariant] = useState<ExportVariant>('both')
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const dragIndex = useRef<number | null>(null)

  const current = exam && exam.id === examId ? exam : null
  const typeIds: QuestionType[] = [...QUESTION_TYPES, ...customTypes.map((item) => item.id)]

  useEffect(() => {
    void loadExam(examId)
  }, [examId, loadExam])

  useEffect(() => {
    let cancelled = false
    void window.api.listAttempts(examId).then((list) => {
      if (!cancelled) setAttempts(list)
    })
    return () => {
      cancelled = true
    }
  }, [examId])

  useEffect(() => {
    if (current?.status !== 'generating') return
    const timer = setInterval(() => {
      void loadExam(examId)
    }, POLL_INTERVAL)
    return () => clearInterval(timer)
  }, [current?.status, examId, loadExam])

  const dirtyIds = useMemo(() => {
    const dirty = new Set<string>()
    items.forEach((item, index) => {
      const origin = saved[index]
      if (!origin || JSON.stringify(item) !== JSON.stringify(origin)) dirty.add(item.id)
    })
    return dirty
  }, [items, saved])

  function replaceQuestion(next: Question) {
    setItems((prev) => prev.map((item) => (item.id === next.id ? next : item)))
    setSaved((prev) => prev.map((item) => (item.id === next.id ? next : item)))
  }

  function startEditing() {
    if (!current) return
    setEditError(null)
    setItems(current.questions)
    setSaved(current.questions)
    setEditing(true)
  }

  async function finishEditing() {
    if (dirtyIds.size > 0 && !window.confirm('有未保存的修改，确定退出编辑吗？')) return
    setEditing(false)
    await loadExam(examId)
  }

  async function handleSave(id: string) {
    const item = items.find((question) => question.id === id)
    if (!item) return
    setBusyId(id)
    setEditError(null)
    try {
      replaceQuestion(await window.api.updateQuestion(examId, item))
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('确定删除这道题吗？')) return
    setBusyId(id)
    setEditError(null)
    try {
      await window.api.deleteQuestion(examId, id)
      const renumber = (list: Question[]): Question[] =>
        list.filter((item) => item.id !== id).map((item, index) => ({ ...item, seq: index + 1 }))
      setItems(renumber)
      setSaved(renumber)
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  async function handleRegenerateQuestion(id: string, feedback: string) {
    setBusyId(id)
    setEditError(null)
    try {
      replaceQuestion(await window.api.regenerateQuestion(examId, id, feedback))
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  async function handleAdd() {
    const score = Number(newScore)
    if (!Number.isFinite(score) || score <= 0) {
      setEditError('请输入大于 0 的分值')
      return
    }
    setAdding(true)
    setEditError(null)
    try {
      const created = await window.api.addQuestion(examId, newType, score)
      setItems((prev) => [...prev, created])
      setSaved((prev) => [...prev, created])
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setAdding(false)
    }
  }

  async function handleDrop(targetIndex: number) {
    const from = dragIndex.current
    dragIndex.current = null
    if (from === null || from === targetIndex) return

    const reordered = [...items]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(targetIndex, 0, moved)
    const renumbered = reordered.map((item, index) => ({ ...item, seq: index + 1 }))
    setItems(renumbered)
    setSaved((prev) => renumbered.map((item) => prev.find((origin) => origin.id === item.id) ?? item))
    setEditError(null)
    try {
      await window.api.reorderQuestions(
        examId,
        renumbered.map((item) => item.id)
      )
    } catch (error) {
      setEditError(errorMessage(error))
    }
  }

  async function handleRegenerate() {
    setStarting(true)
    try {
      await generateExam(examId)
      await loadExam(examId)
    } finally {
      setStarting(false)
    }
  }

  async function handleExport() {
    setExporting(true)
    setExportMessage(null)
    try {
      const path = await window.api.exportExam(examId, exportFormat, exportVariant)
      setExportMessage(path ? { ok: true, text: `已导出到 ${path}` } : { ok: false, text: '已取消导出' })
    } catch (error) {
      setExportMessage({ ok: false, text: errorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  async function handleStartAttempt() {
    try {
      const attempt = await window.api.startAttempt(examId)
      onStartAttempt(attempt.id)
    } catch (error) {
      setExportMessage({ ok: false, text: errorMessage(error) })
    }
  }

  if (!current) {
    return <Loader label="正在加载试卷…" />
  }

  const groups = groupByType(current.questions)
  const totalScore = current.questions.reduce((sum, question) => sum + question.score, 0)
  const progressPercent =
    current.progressTotal > 0 ? Math.round((current.progressDone / current.progressTotal) * 100) : 0
  const editingScore = items.reduce((sum, question) => sum + question.score, 0)

  return (
    <div className="max-w-4xl space-y-6">
      <button className="btn btn-soft" onClick={onBack}>
        ← 返回试卷列表
      </button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="ms-page-title">{current.title}</h1>
            <span className={`chip ${STATUS_STYLES[current.status]}`}>{STATUS_LABELS[current.status]}</span>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {current.spec.major} · {current.spec.course} · 满分 {current.spec.totalScore} 分 ·{' '}
            {current.spec.durationMinutes} 分钟 · 共 {current.questions.length} 题 · 合计 {totalScore} 分
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {editing ? (
            <button className="btn btn-primary" onClick={() => void finishEditing()}>
              完成编辑
            </button>
          ) : (
            <>
              <button className="btn btn-soft" onClick={() => setShowAnswers(!showAnswers)}>
                {showAnswers ? '隐藏答案' : '显示答案'}
              </button>
              <button
                className="btn btn-soft"
                disabled={current.status === 'generating' || current.questions.length === 0}
                onClick={startEditing}
              >
                编辑试卷
              </button>
              <button
                className="btn btn-soft"
                disabled={starting || current.status === 'generating'}
                onClick={() => void handleRegenerate()}
              >
                重新生成
              </button>
            </>
          )}
        </div>
      </div>

      {current.status === 'generating' && (
        <div className="paper p-6">
          <div className="flex items-center justify-between text-sm text-slate-700">
            <span>{current.progressStep || '正在准备…'}</span>
            <span className="tabular-nums text-slate-500">
              {current.progressDone} / {current.progressTotal}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-300 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-slate-500">
            生成过程包含命题、格式校验、查重和审校四个阶段，请稍候。
          </p>
        </div>
      )}

      {current.status === 'failed' && (
        <div className="paper border-rose-200 p-6 text-sm text-rose-700">
          <div className="font-medium">生成失败</div>
          <div className="mt-1 break-all">{current.error ?? '未知错误'}</div>
        </div>
      )}

      {current.status === 'draft' && (
        <div className="paper p-6 text-sm text-slate-600">
          蓝图已保存，尚未生成题目。点击右上角「重新生成」开始出题。
        </div>
      )}

      {!editing && current.questions.length > 0 && (
        <div className="paper p-6">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label">格式</span>
              <select
                className="field"
                value={exportFormat}
                onChange={(event) => setExportFormat(event.target.value as ExportFormat)}
              >
                {EXPORT_FORMATS.map((format) => (
                  <option key={format} value={format}>
                    {EXPORT_FORMAT_LABELS[format]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="label">内容</span>
              <select
                className="field"
                value={exportVariant}
                onChange={(event) => setExportVariant(event.target.value as ExportVariant)}
              >
                {EXPORT_VARIANTS.map((variant) => (
                  <option key={variant} value={variant}>
                    {EXPORT_VARIANT_LABELS[variant]}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn btn-soft" disabled={exporting} onClick={() => void handleExport()}>
              {exporting ? '正在导出…' : '导出试卷'}
            </button>
            <button className="btn btn-primary" onClick={() => void handleStartAttempt()}>
              开始答题
            </button>
          </div>
          {exportMessage && (
            <p
              className={`mt-3 break-all text-sm ${
                exportMessage.ok ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {exportMessage.text}
            </p>
          )}
        </div>
      )}

      {!editing && attempts.length > 0 && (
        <div className="paper p-6">
          <div className="text-base font-semibold">答题记录</div>
          <ul className="mt-3 space-y-2 text-sm">
            {attempts.map((attempt) => (
              <li key={attempt.id} className="flex items-center justify-between gap-4">
                <span className="text-slate-600">
                  {attempt.submittedAt
                    ? new Date(attempt.submittedAt).toLocaleString('zh-CN', { hour12: false })
                    : '进行中'}
                </span>
                <span className="text-slate-700">
                  {attempt.status === 'submitted'
                    ? `${attempt.totalScore} / ${attempt.maxScore} 分`
                    : '未交卷'}
                </span>
                <button
                  className="text-indigo-600 transition hover:text-indigo-500"
                  onClick={() =>
                    attempt.status === 'submitted'
                      ? onOpenAttempt(attempt.id)
                      : onStartAttempt(attempt.id)
                  }
                >
                  {attempt.status === 'submitted' ? '查看成绩' : '继续答题'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {editing ? (
        <div className="space-y-4">
          <div className="paper flex flex-wrap items-end gap-3 p-5">
            <div>
              <span className="label">题型</span>
              <select
                className="field"
                value={newType}
                onChange={(event) => setNewType(event.target.value as QuestionType)}
              >
                {typeIds.map((type) => (
                  <option key={type} value={type}>
                    {questionTypeLabel(type, customTypes)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="label">分值</span>
              <input
                type="number"
                min="0.5"
                step="0.5"
                className="field w-24"
                value={newScore}
                onChange={(event) => setNewScore(event.target.value)}
              />
            </div>
            <button className="btn btn-primary" disabled={adding} onClick={() => void handleAdd()}>
              {adding ? '正在出题…' : '添加题目'}
            </button>
            <span className="text-xs text-slate-500">
              共 {items.length} 题 · 合计 {editingScore} 分 · 拖拽左侧手柄可调整顺序
            </span>
          </div>

          {editError && (
            <div className="paper border-rose-200 px-4 py-3 text-sm text-rose-700">
              {editError}
            </div>
          )}

          <ul className="space-y-4">
            {items.map((question, index) => (
              <QuestionEditor
                key={question.id}
                question={question}
                dirty={dirtyIds.has(question.id)}
                busy={busyId === question.id}
                onChange={(next) =>
                  setItems((prev) => prev.map((item) => (item.id === question.id ? next : item)))
                }
                onSave={() => void handleSave(question.id)}
                onDelete={() => void handleDelete(question.id)}
                onRegenerate={(feedback) => void handleRegenerateQuestion(question.id, feedback)}
                onDragStart={() => {
                  dragIndex.current = index
                }}
                onDrop={() => void handleDrop(index)}
              />
            ))}
          </ul>
        </div>
      ) : (
        <>
          {current.sources.length > 0 && (
            <details className="paper p-6">
              <summary className="cursor-pointer text-base font-semibold">
                联网参考资料
                <span className="ml-2 text-sm font-normal text-slate-500">共 {current.sources.length} 条</span>
              </summary>
              <ul className="mt-3 space-y-2 text-sm">
                {current.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      className="font-medium text-indigo-600 underline"
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {source.title}
                    </a>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{source.snippet}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {groups.length > 0 && (
            <div className="space-y-7">
              {groups.map((group) => (
                <section key={group.type}>
                  <div className="mb-3 flex items-center gap-3">
                    <h2 className="text-base font-semibold">{questionTypeLabel(group.type, customTypes)}</h2>
                    <span className="chip bg-slate-100 text-slate-500">共 {group.items.length} 题</span>
                  </div>
                  <ul className="space-y-4">
                    {group.items.map((question) => (
                      <QuestionCard key={question.id} question={question} showAnswers={showAnswers} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
