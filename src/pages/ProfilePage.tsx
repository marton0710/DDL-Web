import { useCallback, useEffect, useState } from 'react'
import { Info, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/api/client'
import type { CurrentUser, PlatformName } from '@/api/types'
import { AccountActions } from '@/components/profile/AccountActions'
import { PlatformRow, type PlatformStatus } from '@/components/profile/PlatformRow'
import { ServiceSettings } from '@/components/profile/ServiceSettings'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PLATFORM_META } from '@/domain/platform'
import { useAuthenticationError } from '@/hooks/useAuthenticationError'
import { useSession } from '@/hooks/useSession'

export default function ProfilePage() {
  const { displayName, setDisplayName } = useSession()
  const handleUnauthorized = useAuthenticationError()
  const [account, setAccount] = useState<CurrentUser | 'loading' | 'error'>('loading')
  const [statuses, setStatuses] = useState<Partial<Record<PlatformName, PlatformStatus>>>({})
  const loading = account === 'loading'
  const user = typeof account === 'object' ? account : null
  const checking = PLATFORM_META.some(({ name }) => !statuses[name] || statuses[name] === 'loading')
  const connected = PLATFORM_META.filter(({ name }) => statuses[name] === 'bound').length
  const unbound = PLATFORM_META.filter(({ name }) => statuses[name] === 'unbound').map(({ name }) => name)
  const services = user && [user.qqpush_config.qqchan_id, user.is_bound_meetschedule, user.ics_url_count].filter(Boolean).length

  useEffect(() => {
    if (!loading) return
    const controller = new AbortController()
    authApi.getCurrentUser(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setDisplayName(result.name)
      setAccount(result)
    }).catch((error) => {
      if (controller.signal.aborted || handleUnauthorized(error)) return
      setAccount('error')
      toast.error(getApiErrorMessage(error, '账号信息加载失败'))
    })
    return () => controller.abort()
  }, [handleUnauthorized, loading, setDisplayName])

  const updateStatus = useCallback((name: PlatformName, status: PlatformStatus) => {
    setStatuses((previous) => ({ ...previous, [name]: status }))
  }, [])

  function updateAccount(patch: Partial<CurrentUser>) {
    setAccount((previous) => typeof previous === 'object' ? { ...previous, ...patch } : previous)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">我的</h1>
          <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">
            {user?.name || displayName || '同学'} · 重庆邮电大学统一认证
          </p>
        </div>
        <AccountActions username={user?.name ?? ''} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="gap-0 pb-0">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center justify-between gap-2">
              学习平台
              <Badge variant="secondary">{checking ? '检查中…' : `${connected}/${PLATFORM_META.length} 已连接`}</Badge>
            </CardTitle>
            <CardDescription>在作业页选择平台，即可单独刷新。</CardDescription>
          </CardHeader>
          <CardContent className="divide-y px-0">
            {PLATFORM_META.map((platform) => (
              <PlatformRow key={platform.name} platform={platform} status={statuses[platform.name] ?? 'loading'}
                enabled={!loading} onChange={updateStatus} />
            ))}
          </CardContent>
        </Card>

        <Card className="gap-0 pb-0">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center justify-between gap-2">
              提醒与同步
              <Badge variant="secondary">{services ?? '—'}/3 已启用</Badge>
            </CardTitle>
            <CardDescription>设置截止提醒，或将作业同步到日历。</CardDescription>
          </CardHeader>
          <CardContent className="divide-y px-0">
            {loading && (
              <div className="flex items-center justify-center gap-2 p-6 text-muted-foreground" role="status">
                <LoaderCircle className="size-4 animate-spin" />正在加载…
              </div>
            )}
            {account === 'error' && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-4" role="alert">
                暂时无法获取提醒与同步设置。
                <Button size="sm" variant="outline" onClick={() => setAccount('loading')}>重新加载</Button>
              </div>
            )}
            {user && <ServiceSettings user={user} unboundPlatforms={unbound} onChange={updateAccount} />}
          </CardContent>
        </Card>
      </div>

      <Alert role="note">
        <Info />
        <AlertTitle>关于平台凭据</AlertTitle>
        <AlertDescription>平台凭据仅用于登录和 Cookie 失效后的重新认证。解绑会同时移除该平台的作业数据和凭据。</AlertDescription>
      </Alert>
    </div>
  )
}
