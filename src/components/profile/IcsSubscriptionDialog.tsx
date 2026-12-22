import { useEffect, useState } from 'react'
import { CalendarDays, Link2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, getApiErrorMessage } from '@/api/client'
import { getIcsFeedUrl, icsApi } from '@/api/ics'
import type { IcsSubscription, PlatformName } from '@/api/types'
import { CopyButton } from '@/components/CopyButton'
import { InlineConfirmButton } from '@/components/InlineConfirmButton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PLATFORM_META, type PlatformFilter } from '@/domain/platform'
import { useAuthenticationError } from '@/hooks/useAuthenticationError'
import { copyText } from '@/utils/clipboard'

interface SubscriptionProps {
  count: number
  unboundPlatforms: readonly PlatformName[]
  onCountChange: (count: number) => void
}

type SubscriptionLink = { url: string; scope: string }
type Subscription = IcsSubscription & { link?: SubscriptionLink }
type Status = 'loading' | 'ready' | 'error' | 'creating' | 'revoking'
const platforms = PLATFORM_META.map(({ name }) => name)
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' })

function formatFetchStatus(count: number, lastFetchedAt: string | null) {
  if (!count) return '尚未拉取'
  const summary = `拉取 ${count} 次`
  const timestamp = lastFetchedAt ? Date.parse(lastFetchedAt) : 0
  return timestamp > 0 ? `${summary} · 最近 ${dateFormat.format(timestamp)}` : summary
}

export function IcsSubscriptionDialog(props: SubscriptionProps) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label="设置 ICS 日历订阅">设置</Button>
      </DialogTrigger>
      {/* 订阅地址仅在本次弹窗内可见，关闭时立即清除。 */}
      {open && <SubscriptionPanel {...props} />}
    </Dialog>
  )
}

function SubscriptionPanel({ count, unboundPlatforms, onCountChange }: SubscriptionProps) {
  const handleUnauthorized = useAuthenticationError()
  const [tab, setTab] = useState<string>()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [selected, setSelected] = useState(platforms)
  const [status, setStatus] = useState<Status>('loading')
  const [manualCopy, setManualCopy] = useState('')
  const busy = status === 'creating' || status === 'revoking'
  const disabled = status !== 'ready'
  const unbound = selected.filter((name) => unboundPlatforms.includes(name))
  const targets: PlatformFilter[] = selected.length === platforms.length ? ['all'] : selected
  const totalFetches = subscriptions.reduce((sum, item) => sum + item.fetch_count, 0)

  useEffect(() => {
    if (status === 'ready' && count !== subscriptions.length) onCountChange(subscriptions.length)
  }, [count, status, subscriptions.length, onCountChange])

  useEffect(() => {
    if (status !== 'loading') return
    const controller = new AbortController()
    const { signal } = controller
    icsApi.list(signal).then((items) => {
      if (signal.aborted) return
      setSubscriptions((previous) => {
        const links = new Map(previous.map(({ id, link }) => [id, link]))
        return items.map((item) => ({ ...item, link: links.get(item.id) }))
      })
      setStatus('ready')
    }).catch((error) => {
      if (signal.aborted || handleUnauthorized(error)) return
      setStatus('error')
      toast.error(getApiErrorMessage(error, 'ICS 订阅加载失败'))
    })
    return () => controller.abort()
  }, [handleUnauthorized, status])

  async function copy(id: string, link: SubscriptionLink) {
    if (await copyText(link.url)) {
      setManualCopy('')
      toast.success(`${link.scope}订阅链接已复制`)
    } else {
      setManualCopy(id)
      toast.warning('自动复制失败，请手动复制订阅链接')
    }
  }

  async function create() {
    setStatus('creating')
    const failed: PlatformName[] = []
    const uncertain: string[] = []
    for (const platform of targets) {
      const scope = platform === 'all' ? '全部平台' : platform
      try {
        const { token, ...item } = await icsApi.create()
        if (!item.id || !token) throw new Error('订阅响应缺少编号或凭据')
        const link = { scope, url: getIcsFeedUrl(token, platform) }
        setSubscriptions((current) => [{ ...item, link }, ...current])
        setTab('manage')
        if (targets.length === 1) await copy(item.id, link)
      } catch (error) {
        if (handleUnauthorized(error)) return
        if (platform !== 'all') failed.push(platform)
        if (error instanceof ApiError && error.status < 500) {
          toast.error(`创建${scope}订阅失败：${error.message}`)
        } else {
          uncertain.push(scope)
        }
      }
    }
    if (failed.length) setSelected(failed)
    if (uncertain.length) {
      setTab('manage')
      toast.warning(`${uncertain.join('、')}的订阅可能已创建，请核对新增记录。链接丢失时可撤销后重建。`, { duration: 8000 })
      setStatus('loading')
      return
    }
    if (targets.length > 1 && failed.length < targets.length) {
      if (failed.length) toast.warning('已保留成功的订阅，请手动复制链接。已勾选失败的平台，可直接重试。')
      else toast.info('请逐条复制新建的订阅链接，分别添加到日历。')
    }
    setStatus('ready')
  }

  async function revoke(id: string) {
    setStatus('revoking')
    try {
      await icsApi.revoke(id)
      setSubscriptions((items) => items.filter((item) => item.id !== id))
      toast.success('订阅已撤销，对应链接已失效')
    } catch (error) {
      if (!handleUnauthorized(error)) toast.error(getApiErrorMessage(error, '撤销 ICS 订阅失败'))
    } finally {
      setStatus('ready')
    }
  }

  return (
    <DialogContent
      className="sm:max-w-lg"
      showCloseButton={!busy}
      onPointerDownOutside={(event) => event.preventDefault()}
      onEscapeKeyDown={(event) => { if (busy) event.preventDefault() }}
    >
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><CalendarDays className="size-5" />ICS 日历订阅</DialogTitle>
        <DialogDescription>将作业截止时间同步到支持 ICS 订阅的日历。</DialogDescription>
      </DialogHeader>
      {status === 'error' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-destructive">
          {subscriptions.length ? '刷新失败，当前显示上次的记录。' : '暂时无法加载订阅。'}
          <Button variant="outline" size="sm" onClick={() => setStatus('loading')}>重新加载</Button>
        </div>
      )}
      <Tabs className="gap-4" value={tab ?? (count ? 'manage' : 'create')} onValueChange={setTab}>
        <TabsList className="w-full" aria-label="订阅管理">
          <TabsTrigger value="create" disabled={busy}>新建订阅</TabsTrigger>
          <TabsTrigger value="manage" disabled={busy}>我的订阅（{count}）</TabsTrigger>
        </TabsList>
        <TabsContent value="create" className="flex flex-col gap-4">
          <fieldset className="space-y-3">
            <legend className="font-medium">选择平台</legend>
            <div className="flex flex-wrap gap-4">
              {platforms.map((name) => (
                <Label key={name}>
                  <Checkbox
                    checked={selected.includes(name)}
                    disabled={disabled}
                    onCheckedChange={(checked) => setSelected(checked ? [...selected, name] : selected.filter((item) => item !== name))}
                  />
                  {name}
                </Label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {!targets.length ? '请至少选择一个平台' : targets[0] === 'all' ? '所有平台共用 1 条链接' : `${targets.length} 条链接，每个平台单独订阅`}
            </p>
          </fieldset>
          {unbound.length > 0 && (
            <Alert role="note">
              <AlertDescription>{unbound.join('、')}尚未绑定。可以先订阅，绑定并同步后，原链接就会显示对应作业。</AlertDescription>
            </Alert>
          )}
          <p className="text-muted-foreground">
            <strong className="font-medium text-foreground">一条链接只能用在一处。</strong>
            多个日历共用时，每次刷新后只有最先同步的日历能收到更新。分享或添加到其他日历时，请另建链接。
          </p>
          <Button onClick={create} disabled={disabled || !targets.length}>
            <Link2 />
            {status === 'creating' ? '正在创建…' : targets.length > 1 ? `创建 ${targets.length} 条链接` : '创建并复制链接'}
          </Button>
        </TabsContent>
        <TabsContent value="manage" className="space-y-3">
          {subscriptions.some((item) => item.link) && (
            <Alert role="status">
              <AlertDescription>请及时复制新链接，关闭弹窗后无法再查看。</AlertDescription>
            </Alert>
          )}
          {status === 'loading' && <p role="status" className="text-muted-foreground">正在加载订阅…</p>}
          {!subscriptions.length && status === 'ready' && (
            <div className="flex flex-col items-center gap-3 py-3 text-muted-foreground">
              暂无订阅
              <Button variant="outline" size="sm" onClick={() => setTab('create')}>新建订阅</Button>
            </div>
          )}
          {subscriptions.length > 0 && (
            <>
              <div className="flex items-center justify-between text-muted-foreground">
                合计拉取 {totalFetches} 次
                <Button variant="ghost" size="icon-sm" aria-label="刷新统计" disabled={disabled} onClick={() => setStatus('loading')}>
                  <RefreshCw />
                </Button>
              </div>
              <ul className="divide-y border-y">
                {subscriptions.map(({ id, link, created_at, fetch_count, last_fetched_at }) => {
                  const number = '#' + id.slice(-8)
                  return (
                    <li key={id} className="space-y-1 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-medium">{link?.scope ?? '订阅'} <span className="text-muted-foreground">{number}</span></span>
                        <div className="flex items-center gap-1">
                          {link && (
                            <CopyButton label={`复制${link.scope}订阅链接 ${number}`} disabled={busy} onClick={() => copy(id, link)} />
                          )}
                          <InlineConfirmButton label="撤销" confirmLabel="确认撤销" subject={`订阅 ${number}`} disabled={disabled} onConfirm={() => revoke(id)} />
                        </div>
                      </div>
                      {link && manualCopy === id && (
                        <Input aria-label="订阅链接" value={link.url} readOnly autoFocus onFocus={(event) => event.target.select()} />
                      )}
                      <p className="text-xs text-muted-foreground">
                        创建于 {dateFormat.format(new Date(created_at))} · {formatFetchStatus(fetch_count, last_fetched_at)}
                      </p>
                    </li>
                  )
                })}
              </ul>
              <p className="text-xs text-muted-foreground">日历应用决定检查频率，每次检查均计入拉取次数。撤销后对应链接立即失效。</p>
            </>
          )}
        </TabsContent>
      </Tabs>
    </DialogContent>
  )
}
