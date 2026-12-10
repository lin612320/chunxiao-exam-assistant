import { useEffect, useState } from 'react'
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DIFFICULTY_TARGET_LABELS,
  DIFFICULTY_TARGETS,
  ExamSpecSchema,
  questionTypeLabel,
  QUESTION_TYPES,
  type BlueprintItem,
  type Difficulty,
  type DifficultyTarget,
  type QuestionType,
  type ScopePlan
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

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function NewExam({ onOpenExam }: NewExamProps) {
  const createExam = useAppStore((state) => state.createExam)
  const saveBlueprint = useAppStore((state) => state.saveBlueprint)
  const generateExam = useAppStore((state) => state.generateExam)
  const materials = useAppStore((state) => state.materials)
  const uploadMaterials = useAppStore((state) => state.uploadMaterials)
  const customTypes = useAppStore((state) => state.customTypes)
  const addCustomType = useAppStore((state) => state.addCustomType)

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
  const [newTypeName, setNewTypeName] = useState('')
  const [newTypeDescription, setNewTypeDescription] = useState('')
  const [addingType, setAddingType] = useState(false)

  const typeIds: QuestionType[] = [...QUESTION_TYPES, ...customTypes.map((item) => item.id)]

  const [examId, setExamId] = useState<string | null>(null)
  const [blueprint, setBlueprint] = useState<BlueprintItem[]>([])
  const [scopePlan, setScopePlan] = useState<ScopePlan | null>(null)
  const [localHits, setLocalHits] = useState(0)
  const [sourceCount, setSourceCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sectionTotal = sections.reduce((sum, section) => sum + section.count * section.scoreEach, 0)
  const totalMatches = Math.abs(sectionTotal - Number(totalScore)) < 0.01

  useEffect(() => {
    setMaterialIds((current) => {
      const known = new Set(current)
      const added = materials.map((material) => material.id).filter((id) => !known.has(id))
      return added.length === 0 ? current : [...current, ...added]
    })
  }, [materials])

  async function handleUpload() {
    setError(null)
    const paths = await window.api.pickMaterialFiles()
    if (paths.length === 0) return

    setUploading(true)
    try {
      await uploadMaterials(paths)
    } catch (cause) {
      setError(toMessage(cause))
    } finally {
      setUploading(false)
    }
  }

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
    const next = typeIds.find((type) => !used.has(type))
    if (!next) return
    setSections([...sections, { type: next, count: 5, scoreEach: 2 }])
  }

  async function handleAddCustomType() {
    setError(null)
    if (newTypeName.trim() === '') {
      setError('请填写自定义题型名称')
      return
    }

    setAddingType(true)
    try {
      const created = await addCustomType({
        name: newTypeName.trim(),
        description: newTypeDescription.trim()
      })
      setSections((current) => [...current, { type: created.id, count: 2, scoreEach: 10 }])
      setNewTypeName('')
      setNewTypeDescription('')
    } catch (cause) {
      setError(toMessage(cause))
    } finally {
      setAddingType(false)
    }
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
      setScopePlan(exam.scopePlan)
      setLocalHits(exam.localHits)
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

  const steps = (
    <div className="flex items-center gap-2 text-xs">
      <span
        className={`chip ${
          step === 'form' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
        }`}
      >
        1 · 填写规格
      </span>
      <span className="h-px w-6 bg-slate-300" />
      <span
        className={`chip ${
          step === 'blueprint' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
        }`}
      >
        2 · 确认蓝图
      </span>
    </div>
  )

  if (step === 'blueprint') {
    return (
      <div className="max-w-5xl space-y-6">
        <div className="space-y-2">
          {steps}
          <h1 className="ms-page-title">确认命题蓝图</h1>
          <p className="text-sm text-slate-600">
            蓝图决定了每道题考哪个知识点、什么难度。确认无误后开始生成试卷，也可以直接修改下面的内容。
          </p>
          <div className="paper space-y-1.5 px-5 py-4 text-sm text-slate-600">
            <div>
              <span className="font-medium text-slate-700">资料依据：</span>
              {localHits > 0 ? `本地资料命中 ${localHits} 段` : '本地资料未命中'}
              {sourceCount > 0 ? `，联网补充 ${sourceCount} 条` : '，未联网检索'}
            </div>
            {scopePlan && (
              <div>
                <span className="font-medium text-slate-700">范围解读：</span>
                {scopePlan.summary}
              </div>
            )}
            {scopePlan && scopePlan.chapters.length > 0 && (
              <div className="text-xs text-slate-500">覆盖章节：{scopePlan.chapters.join('、')}</div>
            )}
          </div>
        </div>

        {error && (
          <div className="paper border-rose-200 px-5 py-3.5 text-sm break-all text-rose-700">
            {error}
          </div>
        )}

        <div className="paper overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-slate-600">
              <tr>
                <th className="w-14 px-4 py-3 font-medium">序号</th>
                <th className="w-24 px-4 py-3 font-medium">题型</th>
                <th className="w-20 px-4 py-3 font-medium">分值</th>
                <th className="px-4 py-3 font-medium">章节</th>
                <th className="px-4 py-3 font-medium">知识点</th>
                <th className="w-28 px-4 py-3 font-medium">难度</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {blueprint.map((slot, index) => (
                <tr key={slot.id}>
                  <td className="px-4 py-2 text-slate-500">{index + 1}</td>
                  <td className="px-4 py-2 text-slate-700">{questionTypeLabel(slot.type, customTypes)}</td>
                  <td className="px-4 py-2 text-slate-700">{slot.score}</td>
                  <td className="px-4 py-2">
                    <input
                      className="field"
                      value={slot.chapter}
                      onChange={(event) => updateBlueprint(index, { chapter: event.target.value })}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      className="field"
                      value={slot.knowledgePoint}
                      onChange={(event) => updateBlueprint(index, { knowledgePoint: event.target.value })}
                    />
                  </td>
                  <td className="px-4 py-2">
                    <select
                      className="field"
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

        <div className="flex gap-3">
          <button className="btn btn-primary" disabled={busy} onClick={() => void handleGenerate()}>
            {busy ? '正在启动生成…' : '确认并生成试卷'}
          </button>
          <button className="btn btn-soft" disabled={busy} onClick={() => setStep('form')}>
            返回修改规格
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-2">
        {steps}
        <h1 className="ms-page-title">新建试卷</h1>
        <p className="text-sm text-slate-600">
          填写课程信息与考试规格。系统优先从你上传的教材中检索命题依据，本地资料不足时才联网补充。
        </p>
      </div>

      {error && (
        <div className="paper border-rose-200 px-5 py-3.5 text-sm break-all text-rose-700">
          {error}
        </div>
      )}

      <section className="paper panel">
        <h2 className="text-base font-semibold">课程信息</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label className="label">专业</label>
            <input
              className="field"
              value={major}
              onChange={(event) => setMajor(event.target.value)}
              placeholder="例如：计算机科学与技术"
            />
          </div>
          <div>
            <label className="label">课程</label>
            <input
              className="field"
              value={course}
              onChange={(event) => setCourse(event.target.value)}
              placeholder="例如：数据结构"
            />
          </div>
          <div className="col-span-2">
            <label className="label">指定教材（可选）</label>
            <input
              className="field"
              value={textbook}
              onChange={(event) => setTextbook(event.target.value)}
              placeholder="例如：严蔚敏《数据结构（C 语言版）》"
            />
          </div>
          <div className="col-span-2">
            <label className="label">考试范围</label>
            <textarea
              className="field h-28 resize-y"
              value={scope}
              onChange={(event) => setScope(event.target.value)}
              placeholder="用自然语言描述即可，例如：&#10;12章以前&#10;第3到第8章，不含动态规划&#10;也可以逐条列出章节：线性表；树与二叉树；图"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              系统会先解读这段描述，再据此分配章节与知识点；确认蓝图时可以核对解读结果。
            </p>
          </div>
        </div>
      </section>

      <section className="paper panel">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">命题资料</h2>
            <p className="mt-1 text-sm text-slate-600">
              勾选后，出题时会按知识点从这些资料中检索相关片段作为命题依据。
            </p>
          </div>
          <button className="btn btn-soft shrink-0" disabled={uploading} onClick={() => void handleUpload()}>
            {uploading ? '正在解析…' : '上传教材'}
          </button>
        </div>
        {materials.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            还没有上传教材。点「上传教材」导入 PDF、Word、课件或往年真题；不上传也能出题，届时会联网检索。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {materials.map((material) => (
              <li key={material.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-100/60 px-4 py-2.5 text-sm transition hover:border-indigo-300 hover:bg-slate-100">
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

      <section className="paper panel">
        <h2 className="text-base font-semibold">考试规格</h2>
        <div className="mt-4 grid grid-cols-3 gap-4">
          <div>
            <label className="label">满分</label>
            <input
              className="field"
              type="number"
              min={1}
              value={totalScore}
              onChange={(event) => setTotalScore(event.target.value)}
            />
          </div>
          <div>
            <label className="label">考试时长（分钟）</label>
            <input
              className="field"
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
            />
          </div>
          <div>
            <label className="label">目标难度</label>
            <select
              className="field"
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

        <div className="mt-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">题型与分值</span>
            <button className="btn btn-soft" onClick={addSection}>
              添加题型
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {sections.map((section, index) => (
              <div key={index} className="flex items-center gap-3">
                <select
                  className="field flex-1"
                  value={section.type}
                  onChange={(event) => updateSection(index, { type: event.target.value as QuestionType })}
                >
                  {typeIds.map((type) => (
                    <option
                      key={type}
                      value={type}
                      disabled={sections.some((other, position) => position !== index && other.type === type)}
                    >
                      {questionTypeLabel(type, customTypes)}
                    </option>
                  ))}
                </select>
                <input
                  className="field w-24"
                  type="number"
                  min={1}
                  max={50}
                  value={section.count}
                  onChange={(event) => updateSection(index, { count: Number(event.target.value) })}
                />
                <span className="text-sm text-slate-500">题</span>
                <input
                  className="field w-24"
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={section.scoreEach}
                  onChange={(event) => updateSection(index, { scoreEach: Number(event.target.value) })}
                />
                <span className="text-sm text-slate-500">分/题</span>
                <button
                  className="btn btn-danger"
                  disabled={sections.length <= 1}
                  onClick={() => removeSection(index)}
                >
                  移除
                </button>
              </div>
            ))}
          </div>

          <div
            className={`mt-3 text-sm ${
              totalMatches ? 'text-slate-600' : 'text-rose-600'
            }`}
          >
            各题型合计 {sectionTotal} 分 / 满分 {totalScore || 0} 分
            {totalMatches ? '' : '（两者必须相等）'}
          </div>

          <div className="mt-5 border-t border-slate-200/70 pt-4">
            <span className="text-sm font-medium text-slate-700">自定义题型</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                className="field w-44"
                placeholder="名称，如 SQL 语句"
                value={newTypeName}
                onChange={(event) => setNewTypeName(event.target.value)}
              />
              <input
                className="field min-w-56 flex-1"
                placeholder="命题要求（可选），如：写出一条 SQL 查询语句"
                value={newTypeDescription}
                onChange={(event) => setNewTypeDescription(event.target.value)}
              />
              <button
                className="btn btn-soft shrink-0"
                disabled={addingType}
                onClick={() => void handleAddCustomType()}
              >
                {addingType ? '正在添加…' : '新增题型'}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              自定义题型按主观题处理：文本作答，交卷后由模型评分。新增后会保存到设置里，并直接加入上面的题型列表。
            </p>
          </div>
        </div>
      </section>

      <button className="btn btn-primary px-6 py-3" disabled={busy} onClick={() => void handleCreate()}>
        {busy ? '正在检索资料并生成蓝图…' : '生成命题蓝图'}
      </button>
    </div>
  )
}
