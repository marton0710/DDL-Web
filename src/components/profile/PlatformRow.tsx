import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { platformApi } from '@/api/platform'
import type { PlatformName } from '@/api/types'
import { PasswordInput } from '@/components/PasswordInput'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PlatformMeta } from '@/domain/platform'
import { useAuthenticationError } from '@/hooks/useAuthenticationError'
import { cn } from '@/lib/utils'
import { SettingsRow, useRowActions } from './SettingsRow'
import { useProfileAction } from './useProfileAction'

const statusLabels = {
  loading: '正在检查',
  bound: '连接正常',
  invalid: '连接异常',
  unbound: '尚未绑定',
  error: '状态检查失败',
}
export type PlatformStatus = keyof typeof statusLabels

interface PlatformRowProps {
  platform: PlatformMeta
  status: PlatformStatus
  enabled: boolean
  onChange: (name: PlatformName, status: PlatformStatus) => void
}

export function PlatformRow({ platform: { name, mark }, status, enabled, onChange }: PlatformRowProps) {
  const handleUnauthorized = useAuthenticationError()
  const { actionsRef, restoreFocus } = useRowActions()

  useEffect(() => {
    if (!enabled || status !== 'loading') return
    let active = true
    platformApi.getCookieValidity(name).then((valid) => {
      if (active) onChange(name, valid === null ? 'unbound' : valid ? 'bound' : 'invalid')
    }).catch((error) => {
      if (active && !handleUnauthorized(error)) onChange(name, 'error')
    })
    return () => { active = false }
  }, [enabled, handleUnauthorized, name, onChange, status])

  const statusClass = cn({
    'text-emerald-700 dark:text-emerald-400': status === 'bound',
    'text-destructive': status === 'invalid' || status === 'error',
  })

  function updateBinding(next: PlatformStatus) {
    onChange(name, next)
    restoreFocus()
  }

  return (
    <SettingsRow icon={mark} title={name} actionsRef={actionsRef}
      description={<span className={statusClass}>{statusLabels[status]}</span>}>
      {status === 'error' && (
        <Button size="sm" variant="outline" aria-label={`重新检查${name}`} onClick={() => onChange(name, 'loading')}>
          重新检查
        </Button>
      )}
      {(status === 'unbound' || status === 'invalid') && (
        <PlatformAction name={name} action={status === 'invalid' ? 'rebind' : 'bind'} onChange={updateBinding} />
      )}
      {(status === 'bound' || status === 'invalid') && (
        <PlatformAction name={name} action="unbind" onChange={updateBinding} />
      )}
    </SettingsRow>
  )
}

function PlatformAction({ name, action, onChange }: {
  name: PlatformName
  action: 'bind' | 'rebind' | 'unbind'
  onChange: (status: PlatformStatus) => void
}) {
  const [open, setOpen] = useState(false)
  const { saving, run } = useProfileAction()
  const unbind = action === 'unbind'
  const label = unbind ? '解绑' : action === 'rebind' ? '重新绑定' : '绑定'
  const needsCredentials = !unbind && name === '学习通'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    let request: () => Promise<void>
    if (unbind) {
      request = () => platformApi.unbind(name)
    } else if (name === '学习通') {
      const data = new FormData(event.currentTarget)
      const username = String(data.get('username') ?? '').trim()
      const password = String(data.get('password') ?? '')
      if (!username || !password) {
        toast.warning('请输入学习通账号和密码')
        return
      }
      request = () => platformApi.bindChaoxing({ username, password })
    } else {
      request = () => platformApi.bindWithIds(name)
    }
    if (await run(request, unbind ? `已解绑${name}` : `${name}绑定完成`, unbind ? '平台解绑失败' : '平台绑定失败')) {
      setOpen(false)
      onChange(unbind ? 'unbound' : 'bound')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next) }}>
      <DialogTrigger asChild>
        <Button size="sm" variant={unbind ? 'destructive' : 'outline'} aria-label={label + name}>{label}</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{label}{name}</DialogTitle>
          <DialogDescription>
            {unbind ? `解绑后将清除${name}的凭据和已同步作业，确认解绑吗？` : needsCredentials
              ? '请使用学习通账号和密码绑定。服务端会加密保存凭据，以便登录过期后重新认证。'
              : `使用当前重邮统一认证身份绑定${name}，无需再次输入账号和密码。`}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          {needsCredentials && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chaoxing-username">学习通账号</Label>
                <Input id="chaoxing-username" name="username" autoComplete="username" disabled={saving} required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chaoxing-password">学习通密码</Label>
                <PasswordInput id="chaoxing-password" name="password" autoComplete="current-password" disabled={saving} required />
              </div>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>取消</Button>
            <Button type="submit" variant={unbind ? 'destructive' : 'default'} disabled={saving}>
              {saving ? '提交中…' : unbind ? '确认解绑' : '确认绑定'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
