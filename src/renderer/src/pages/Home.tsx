import { useEffect, useState } from 'react'
import { useAppStore } from '../store'
import { ScrollCard } from '../components/ScrollCard'

type HomeProps = {
  onOpenNew: () => void
  onOpenExams: () => void
  onOpenMaterials: () => void
  onOpenWrongBook: () => void
  onOpenSettings: () => void
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，早些歇息'
  if (hour < 11) return '晨安'
  if (hour < 14) return '午安'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function Home({
  onOpenNew,
  onOpenExams,
  onOpenMaterials,
  onOpenWrongBook,
  onOpenSettings
}: HomeProps) {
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

  return (
    <div className="space-y-12">
      <section className="mx-auto max-w-2xl pt-6 text-center">
        <p className="ms-kicker">{greeting()}</p>
        <h1 className="ms-hero-title mt-3">
          今日想展<span className="ms-hero-accent">哪一卷</span>？
        </h1>
        <p className="ms-lead mx-auto mt-4 max-w-lg">
          展卷命题，先从你上传的教材里找依据，不够再联网补充。
        </p>
      </section>

      <section className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-2 lg:grid-cols-5">
        <ScrollCard
          seal="壹"
          title="命题"
          note="填写课程与考试范围，生成一份新试卷"
          count="新建试卷"
          delay={0}
          onOpen={onOpenNew}
        />
        <ScrollCard
          seal="贰"
          title="试卷"
          note="查看、编辑、作答与导出已生成的试卷"
          count={`共 ${exams.length} 份`}
          delay={0.6}
          onOpen={onOpenExams}
        />
        <ScrollCard
          seal="叁"
          title="资料"
          note="上传教材、课件与往年真题，作为命题依据"
          count={`共 ${materials.length} 份`}
          delay={1.2}
          onOpen={onOpenMaterials}
        />
        <ScrollCard
          seal="肆"
          title="错题"
          note="答错与未拿满分的题目会自动收进这里"
          count={`共 ${wrongCount} 题`}
          delay={1.8}
          onOpen={onOpenWrongBook}
        />
        <ScrollCard
          seal="伍"
          title="设置"
          note="模型服务、密钥、联网搜索与版本更新"
          count={hasApiKey ? '模型已配置' : '尚未配置'}
          delay={2.4}
          onOpen={onOpenSettings}
        />
      </section>

      {!hasApiKey && (
        <p className="mx-auto max-w-md text-center text-sm text-amber-700">
          尚未配置模型密钥，可先到「设置」一卷中填写。
        </p>
      )}
    </div>
  )
}
