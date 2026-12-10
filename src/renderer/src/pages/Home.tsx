import { useEffect, useState } from 'react'
import { useAppStore } from '../store'

type HomeProps = {
  onOpenNew: () => void
  onOpenExams: () => void
  onOpenMaterials: () => void
  onOpenWrongBook: () => void
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，早些休息'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function Home({ onOpenNew, onOpenExams, onOpenMaterials, onOpenWrongBook }: HomeProps) {
  const exams = useAppStore((state) => state.exams)
  const materials = useAppStore((state) => state.materials)
  const loadExams = useAppStore((state) => state.loadExams)
  const hasApiKey = useAppStore((state) => state.settings?.hasApiKey === true)
  const [wrongCount, setWrongCount] = useState(0)

  useEffect(() => {
    void loadExams()
    void window.api
      .listWrongBook()
      .then((entries) => setWrongCount(entries.length))
      .catch(() => setWrongCount(0))
  }, [loadExams])

  const cards = [
    {
      title: '试卷',
      note: '查看、编辑、作答与导出已生成的试卷',
      count: `${exams.length} 份`,
      onOpen: onOpenExams
    },
    {
      title: '资料',
      note: '上传教材、课件与往年真题，作为命题依据',
      count: `${materials.length} 份`,
      onOpen: onOpenMaterials
    },
    {
      title: '错题',
      note: '答错与未拿满分的题目会自动收进这里',
      count: `${wrongCount} 题`,
      onOpen: onOpenWrongBook
    }
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-10 py-8">
      <section className="text-center">
        <p className="ms-kicker">{greeting()}</p>
        <h1 className="ms-hero-title mt-2">
          今天要备考<span className="ms-hero-accent">哪一门</span>？
        </h1>
        <p className="ms-lead mx-auto mt-3 max-w-lg">
          填写课程与考试范围，先从你上传的教材里找依据，不够再联网补充。
        </p>
        <button className="btn btn-primary mt-6" onClick={onOpenNew}>
          新建试卷
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <button key={card.title} className="paper p-5 text-left" onClick={card.onOpen}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-base font-semibold text-slate-900">{card.title}</span>
              <span className="ms-meta">{card.count}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.note}</p>
          </button>
        ))}
      </section>

      {!hasApiKey && (
        <p className="text-center text-sm text-amber-700">
          尚未配置模型密钥，可先到「设置」中填写。
        </p>
      )}
    </div>
  )
}
