import { useEffect, useState } from 'react'
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DIFFICULTY_TARGET_LABELS,
  DIFFICULTY_TARGETS,
  ExamSpecSchema,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPES,
  type BlueprintItem,
  type Difficulty,
  type DifficultyTarget,
  type QuestionType
} from '@shared/exam'
import { useAppStore } from '../store'

type NewExamProps = {
  onOpenExam: (id: string) => void
}

type SectionDraft = { type: QuestionType; count: number; scoreEach: number }

const DEFAULT_SECTIONS: SectionDraft[] = [
  { type: 'single_choice', count: 10, scoreEach: 3 },
  { type: 'true_false', count: 10, scoreEach: 2 },
  { type: 'fill_blank', count: 5, scoreEach: 4 },
  { type: 'short_answer', count: 3, scoreEach: 10 }
]

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500'
const primaryButton =
  'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function NewExam({ onOpenExam }: NewExamProps) {
  const createExam = useAppStore((state) => state.createExam)
  const saveBlueprint = useAppStore((state) => state.saveBlueprint)
  const generateExam = useAppStore((state) => state.generateExam)
  const materials = useAppStore((state) => state.materials)

  const [step, setStep] = useState<'form' | 'blueprint'>('form')
  const [major, setMajor] = useState('')
  const [course, setCourse] = useState('')
  const [textbook, setTextbook] = useState('')
  const [scope, setScope] = useState('')
  const [totalScore, setTotalScore] = useState('100')
  const [durationMinutes, setDurationMinutes] = useState('120')
  const [difficulty, setDifficulty] = useState<DifficultyTarget>('mixed')
  const [sections, setSections] = useState<SectionDraft[]>(DEFAULT_SECTIONS)
  const [materialIds, setMaterialIds] = useState<string[]>([])

  const [examId, setExamId] = useState<string | null>(null)
  const [blueprint, setBlueprint] = useState<BlueprintItem[]>([])
  const [sourceCount, setSourceCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sectionTotal = sections.reduce((sum, section) => sum + section.count * section.scoreEach, 0)
  const totalMatches = Math.abs(sectionTotal - Number(totalScore)) < 0.01

  useEffect(() => {
    setMaterialIds(materials.map((material) => material.id))
  }, [materials])

  function toggleMaterial(id: string) {
    setMaterialIds(
      materialIds.includes(id) ? materialIds.filter((item) => item !== id) : [...materialIds, id]
    )
  }

  function updateSection(index: number, patch: Partial<SectionDraft>) {
    setSections(sections.map((section, position) => (position === index ? { ...section, ...patch } : section)))
  }

  function addSection() {
    const used = new Set(sections.map((section) => section.type))
    const next = QUESTION_TYPES.find((type) => !used.has(type))
    if (!next) return
    setSections([...sections, { type: next, count: 5, scoreEach: 2 }])
  }

  function removeSection(index: number) {
    if (sections.length <= 1) return
    setSections(sections.filter((_, position) => position !== index))
  }

  function updateBlueprint(index: number, patch: Partial<BlueprintItem>) {
    setBlueprint(blueprint.map((slot, position) => (position === index ? { ...slot, ...patch } : slot)))
  }

  async function handleCreate() {
    setError(null)
    const parsed = ExamSpecSchema.safeParse({
      major,
      course,
      textbook,
      scope,
      totalScore: Number(totalScore),
      durationMinutes: Number(durationMinutes),
      sections,
      difficulty,
      materialIds
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }

    setBusy(true)
    try {
      const exam = await createExam(parsed.data)
      setExamId(exam.id)
      setBlueprint(exam.blueprint)
      setSourceCount(exam.sources.length)
      setStep('blueprint')
    } catch (cause) {
      setError(toMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  async function handleGenerate() {
    if (!examId) return
    setError(null)
    setBusy(true)
    try {
      await saveBlueprint(examId, blueprint)
      await generateExam(examId)
      onOpenExam(examId)
    } catch (cause) {
      setError(toMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  if (step === 'blueprint') {
    return (
      <div className="max-w-5xl">
        <h1 className="text-2xl font-semibold">确认命题蓝图</h1>
        <p className="mt-1 text-sm text-slate-600">
          蓝图决定了每道题考哪个知识点、什么难度。确认无误后开始生成试卷，也可以直接修改下面的内容。
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {sourceCount > 0 ? `已联网检索到 ${sourceCount} 条参考资料。` : '未启用联网搜索，题目将完全依据模型知识生成。'}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-all text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="w-14 px-3 py-2.5 font-medium">序号</th>
                <th className="w-24 px-3 py-2.5 font-medium">题型</th>
                <th className="w-20 px-3 py-2.5 font-medium">分值</th>
                <th className="px-3 py-2.5 font-medium">章节</th>
                <th className="px-3 py-2.5 font-medium">知识点</th>
                <th className="w-28 px-3 py-2.5 font-medium">难度</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {blueprint.map((slot, index) => (
                <tr key={slot.id}>
                  <td className="px-3 py-2 text-slate-500">{index + 1}</td>
                  <td className="px-3 py-2 text-slate-700">{QUESTION_TYPE_LABELS[slot.type]}</td>
                  <td className="px-3 py-2 text-slate-700">{slot.score}</td>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-500"
                      value={slot.chapter}
                      onChange={(event) => updateBlueprint(index, { chapter: event.target.value })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-500"
                      value={slot.knowledgePoint}
                      onChange={(event) => updateBlueprint(index, { knowledgePoint: event.target.value })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      className="w-full rounded border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-500"
                      value={slot.difficulty}
                      onChange={(event) => updateBlueprint(index, { difficulty: event.target.value as Difficulty })}
                    >
                      {DIFFICULTIES.map((level) => (
                        <option key={level} value={level}>
                          {DIFFICULTY_LABELS[level]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex gap-3">
          <button className={primaryButton} disabled={busy} onClick={() => void handleGenerate()}>
            {busy ? '正在启动生成…' : '确认并生成试卷'}
          </button>
          <button className={secondaryButton} disabled={busy} onClick={() => setStep('form')}>
            返回修改规格
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">新建试卷</h1>
      <p className="mt-1 text-sm text-slate-600">
        填写课程信息与考试规格，系统会先联网检索资料，再生成命题蓝图供你确认。
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm break-all text-rose-800">
          {error}
        </div>
      )}

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-medium">课程信息</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">专业</label>
            <input
              className={inputClass}
              value={major}
              onChange={(event) => setMajor(event.target.value)}
              placeholder="例如：计算机科学与技术"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">课程</label>
            <input
              className={inputClass}
              value={course}
              onChange={(event) => setCourse(event.target.value)}
              placeholder="例如：数据结构"
            />
          </div>
          <div className="col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">指定教材（可选）</label>
            <input
              className={inputClass}
              value={textbook}
              onChange={(event) => setTextbook(event.target.value)}
              placeholder="例如：严蔚敏《数据结构（C 语言版）》"
            />
          </div>
          <div className="col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">考试范围</label>
            <textarea
              className={`${inputClass} h-28 resize-y`}
              value={scope}
              onChange={(event) => setScope(event.target.value)}
              placeholder="每行或每分号写一个章节，例如：&#10;线性表&#10;树与二叉树&#10;图&#10;查找与排序"
            />
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-medium">命题资料</h2>
        <p className="mt-1 text-sm text-slate-600">
          勾选后，出题时会按知识点从这些资料中检索相关片段作为命题依据。
        </p>
        {materials.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            资料库为空。可在左侧「资料库」上传教材或往年真题；不上传也能出题。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {materials.map((material) => (
              <li key={material.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-indigo-600"
                    checked={materialIds.includes(material.id)}
                    onChange={() => toggleMaterial(material.id)}
                  />
                  <span className="min-w-0 flex-1 truncate text-slate-700">{material.filename}</span>
                  <span className="shrink-0 text-xs text-slate-500">{material.pageCount} 页</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-medium">考试规格</h2>
        <div className="mt-4 grid grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">满分</label>
            <input
              className={inputClass}
              type="number"
              min={1}
              value={totalScore}
              onChange={(event) => setTotalScore(event.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">考试时长（分钟）</label>
            <input
              className={inputClass}
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">目标难度</label>
            <select
              className={inputClass}
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as DifficultyTarget)}
            >
              {DIFFICULTY_TARGETS.map((target) => (
                <option key={target} value={target}>
                  {DIFFICULTY_TARGET_LABELS[target]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">题型与分值</span>
            <button className={secondaryButton} onClick={addSection}>
              添加题型
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {sections.map((section, index) => (
              <div key={index} className="flex items-center gap-3">
                <select
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  value={section.type}
                  onChange={(event) => updateSection(index, { type: event.target.value as QuestionType })}
                >
                  {QUESTION_TYPES.map((type) => (
                    <option
                      key={type}
                      value={type}
                      disabled={sections.some((other, position) => position !== index && other.type === type)}
                    >
                      {QUESTION_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
                <input
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  type="number"
                  min={1}
                  max={50}
                  value={section.count}
                  onChange={(event) => updateSection(index, { count: Number(event.target.value) })}
                />
                <span className="text-sm text-slate-500">题</span>
                <input
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={section.scoreEach}
                  onChange={(event) => updateSection(index, { scoreEach: Number(event.target.value) })}
                />
                <span className="text-sm text-slate-500">分/题</span>
                <button
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={sections.length <= 1}
                  onClick={() => removeSection(index)}
                >
                  移除
                </button>
              </div>
            ))}
          </div>

          <div className={`mt-3 text-sm ${totalMatches ? 'text-slate-600' : 'text-rose-600'}`}>
            各题型合计 {sectionTotal} 分 / 满分 {totalScore || 0} 分
            {totalMatches ? '' : '（两者必须相等）'}
          </div>
        </div>
      </section>

      <button className={`mt-5 ${primaryButton}`} disabled={busy} onClick={() => void handleCreate()}>
        {busy ? '正在检索资料并生成蓝图…' : '生成命题蓝图'}
      </button>
    </div>
  )
}
