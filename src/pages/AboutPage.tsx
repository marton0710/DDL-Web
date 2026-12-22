import { useEffect, useState } from 'react'
import { AlarmClock, CalendarSync, ClipboardList, ExternalLink, ShieldCheck } from 'lucide-react'
import { systemApi } from '@/api/system'
import { PrivacyNoticeDialog } from '@/components/PrivacyNoticeDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PRIVACY_NOTICE_TITLE } from '@/content/privacyNotice'

const features = [
  { icon: ClipboardList, title: '聚合作业', detail: '集中查看学在重邮、学习通和雨课堂的作业，按平台、课程和完成状态筛选。' },
  { icon: AlarmClock, title: '截止提醒', detail: '查看 24 小时内到期和已逾期的作业，也可以开启 QQ 机器人提醒。' },
  { icon: CalendarSync, title: '日历同步', detail: '将作业同步到 Meet 课程表，或通过 ICS 订阅添加到常用日历。' },
]

export default function AboutPage() {
  const [version, setVersion] = useState('加载中…')

  useEffect(() => {
    systemApi.getVersion().then(
      (value) => setVersion(`v${value}`),
      () => setVersion('暂时无法获取'),
    )
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">关于聚合截止线</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          网站版本
          <Badge variant="secondary" className="tabular-nums">{version}</Badge>
        </div>
      </div>
      <Card className="py-0">
        <CardContent className="divide-y p-0">
          {features.map(({ icon: Icon, title, detail }) => (
            <section key={title} className="flex gap-3 p-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div>
                <h2 className="text-base font-medium">{title}</h2>
                <p className="mt-1 text-muted-foreground">{detail}</p>
              </div>
            </section>
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>数据与隐私</CardTitle>
            <CardDescription>了解我们处理的信息、保存方式和您的控制选项。</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <PrivacyNoticeDialog>
              <Button variant="outline"><ShieldCheck />查看{PRIVACY_NOTICE_TITLE}</Button>
            </PrivacyNoticeDialog>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>问题反馈</CardTitle>
            <CardDescription>欢迎在 GitHub 提交建议。请勿公开密码、绑定码或订阅链接。</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <Button variant="outline" asChild>
              <a href="https://github.com/marton0710/CQUPTDDL/issues" target="_blank" rel="noopener noreferrer">
                前往反馈
                <ExternalLink />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
