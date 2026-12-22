import type { ReactElement } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  PRIVACY_NOTICE_HIGHLIGHTS,
  PRIVACY_NOTICE_SECTIONS,
  PRIVACY_NOTICE_TITLE,
  PRIVACY_NOTICE_UPDATED_AT,
} from '@/content/privacyNotice'

export function PrivacyNoticeDialog({ children }: { children: ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" />
            {PRIVACY_NOTICE_TITLE}
          </DialogTitle>
          <DialogDescription>最后更新于 {PRIVACY_NOTICE_UPDATED_AT}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5 overflow-y-auto overscroll-contain pr-2 leading-relaxed wrap-anywhere" tabIndex={0}>
          <p>
            使用聚合截止线前，请了解我们会处理哪些信息、为什么需要这些信息，以及您可以怎样管理它们。
            请特别留意<strong>密码保存相关内容</strong>，再决定是否继续使用。
          </p>
          <ul aria-label={`${PRIVACY_NOTICE_TITLE}重点`} className="grid gap-2 sm:grid-cols-2">
            {PRIVACY_NOTICE_HIGHLIGHTS.map(({ title, detail }) => (
              <li key={title} className="rounded-lg bg-muted/60 p-3">
                <strong className="font-medium">{title}</strong>
                <p className="mt-1 text-muted-foreground">{detail}</p>
              </li>
            ))}
          </ul>
          {PRIVACY_NOTICE_SECTIONS.map(({ title, paragraphs }) => (
            <section key={title} className="space-y-2">
              <h3 className="text-base font-semibold">{title}</h3>
              {paragraphs.map(({ summary, detail, tone }) => (
                <p
                  key={summary}
                  className={tone === 'warning' ? 'rounded-lg bg-amber-500/10 p-3 text-amber-900 dark:text-amber-200' : undefined}
                >
                  <strong className="font-medium">{summary}</strong>
                  {detail}
                </p>
              ))}
            </section>
          ))}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button>我知道了</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
