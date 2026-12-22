import { useState, type FormEvent } from 'react'
import { CalendarDays, CalendarSync, MessageCircle } from 'lucide-react'
import { meetScheduleApi } from '@/api/meetschedule'
import { qqPushApi } from '@/api/qqpush'
import type { CurrentUser, PlatformName, QqPushConfig, QqPushStrategy } from '@/api/types'
import { InlineConfirmButton } from '@/components/InlineConfirmButton'
import { PasswordInput } from '@/components/PasswordInput'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BindingGuide } from './BindingGuide'
import { IcsSubscriptionDialog } from './IcsSubscriptionDialog'
import { SettingsRow, useRowActions } from './SettingsRow'
import { useProfileAction } from './useProfileAction'

function reminderTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d/.exec(value)?.[0] ?? '07:00'
}

function describeReminder({ qq_push_strategy, qq_push_at, qq_push_scope }: QqPushConfig) {
  return qq_push_strategy === 'scheduled'
    ? `每天 ${reminderTime(qq_push_at)}（服务器时间）汇总未来 ${qq_push_scope} 小时内截止的未完成作业`
    : `每项作业截止前 ${qq_push_scope} 小时提醒`
}

function BindingInput({ service, value, placeholder, disabled, onChange }: {
  service: 'qq' | 'meet'
  value: string
  placeholder: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const id = service === 'qq' ? 'qq-code' : 'meet-key'
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <Label htmlFor={id}>{service === 'qq' ? 'QQ 机器人绑定码' : 'MeetSchedule Key'}</Label>
        <BindingGuide service={service} disabled={disabled} />
      </div>
      <PasswordInput id={id} autoFocus autoComplete="off" disabled={disabled} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function QqReminder({ config, onChange }: {
  config: QqPushConfig
  onChange: (config: QqPushConfig) => void
}) {
  const [open, setOpen] = useState(false)
  const { saving, run } = useProfileAction()
  const [code, setCode] = useState('')
  const [mode, setMode] = useState(config.qq_push_strategy)
  const [time, setTime] = useState(reminderTime(config.qq_push_at))
  const [scope, setScope] = useState(String(config.qq_push_scope))
  const hours = Number(scope)
  const validScope = Number.isSafeInteger(hours) && hours > 0
  const draft = {
    qqchan_id: code.trim() || config.qqchan_id,
    qq_push_strategy: mode,
    qq_push_at: `${reminderTime(time)}:00`,
    qq_push_scope: hours,
  }
  const validTime = mode === 'realtime' || Boolean(time)
  const canSave = validScope && validTime && Boolean(draft.qqchan_id)

  function changeOpen(next: boolean) {
    if (saving) return
    setCode('')
    setMode(config.qq_push_strategy)
    setTime(reminderTime(config.qq_push_at))
    setScope(String(config.qq_push_scope))
    setOpen(next)
  }

  async function save(unbind: boolean) {
    if (!unbind && !canSave) return
    const next = unbind ? { ...config, qqchan_id: null } : draft
    if (await run(
      () => qqPushApi.configure(next),
      unbind ? '已取消 QQ 机器人提醒绑定' : 'QQ 机器人提醒设置已保存',
      unbind ? '取消 QQ 机器人提醒绑定失败' : 'QQ 机器人提醒保存失败',
    )) {
      onChange(next)
      setCode('')
      setOpen(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label="设置 QQ 机器人提醒">设置</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" showCloseButton={!saving} onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>QQ 机器人提醒</DialogTitle>
          <DialogDescription>每次保存时，QQ 机器人都会发送绑定确认消息。</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(false) }}>
          <BindingInput service="qq" value={code} disabled={saving} onChange={setCode}
            placeholder={config.qqchan_id ? '已绑定，输入新值可更换' : '请输入绑定码'} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qq-mode">提醒方式</Label>
            <Select disabled={saving} value={mode} onValueChange={(value: QqPushStrategy) => setMode(value)}>
              <SelectTrigger className="w-full" id="qq-mode"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="scheduled">定时提醒</SelectItem>
                <SelectItem value="realtime">实时提醒</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-3">
            {mode === 'scheduled' && (
              <div className="flex flex-1 basis-32 flex-col gap-1.5">
                <Label htmlFor="qq-time">推送时刻</Label>
                <Input id="qq-time" type="time" disabled={saving} value={time} required onChange={(e) => setTime(e.target.value)} />
              </div>
            )}
            <div className="flex flex-1 basis-32 flex-col gap-1.5">
              <Label htmlFor="qq-scope">临期范围（小时）</Label>
              <Input id="qq-scope" type="number" min={1} step={1} required value={scope} disabled={saving}
                aria-invalid={!validScope} onChange={(e) => setScope(e.target.value)} />
            </div>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {!validScope ? '请输入至少 1 小时的整数' : validTime ? describeReminder(draft) : '请选择推送时刻'}
          </p>
          <DialogFooter>
            {config.qqchan_id && (
              <InlineConfirmButton label="解绑" confirmLabel="确认解绑" subject="QQ 机器人提醒" className="sm:mr-auto"
                size="default" loading={saving} onConfirm={() => save(true)} />
            )}
            <DialogClose asChild><Button type="button" variant="outline" disabled={saving}>取消</Button></DialogClose>
            <Button type="submit" disabled={!canSave || saving}>{saving ? '提交中…' : '保存'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function MeetSchedule({ bound, onChange }: { bound: boolean, onChange: (bound: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const { saving, run } = useProfileAction()

  async function bind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!key.trim()) return
    if (await run(
      () => meetScheduleApi.bind({ meetschedule_key: key.trim() }),
      'Meet 课程表绑定完成', 'Meet 课程表保存失败',
    )) {
      setKey('')
      setOpen(false)
      onChange(true)
    }
  }

  if (bound) {
    return (
      <InlineConfirmButton label="解绑" confirmLabel="确认解绑" subject="Meet 课程表" loading={saving}
        onConfirm={async () => {
          if (await run(meetScheduleApi.unbind, 'Meet 课程表解绑请求已提交', '取消 Meet 课程表绑定失败')) onChange(false)
        }} />
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (saving) return
      setKey('')
      setOpen(next)
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label="设置 Meet 课程表">设置</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" showCloseButton={!saving} onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Meet 课程表</DialogTitle>
          <DialogDescription>创建具备所需权限的 API 并填写密钥。绑定后，作业和完成状态会同步至 Meet 课程表。</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={bind}>
          <BindingInput service="meet" value={key} disabled={saving} onChange={setKey} placeholder="请输入同步密钥" />
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="outline" disabled={saving}>取消</Button></DialogClose>
            <Button type="submit" disabled={!key.trim() || saving}>{saving ? '绑定中…' : '绑定'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ServiceSettings({ user, unboundPlatforms, onChange }: {
  user: CurrentUser
  unboundPlatforms: PlatformName[]
  onChange: (patch: Partial<CurrentUser>) => void
}) {
  const { actionsRef, restoreFocus } = useRowActions()
  const { qqpush_config: qq, is_bound_meetschedule: meet, ics_url_count: count } = user

  return (
    <>
      <SettingsRow icon={<MessageCircle />} title="QQ 机器人提醒" description={qq.qqchan_id ? `已绑定 · ${describeReminder(qq)}` : '未配置'}>
        <QqReminder config={qq} onChange={(value) => onChange({ qqpush_config: value })} />
      </SettingsRow>
      <SettingsRow icon={<CalendarSync />} title="Meet 课程表" actionsRef={actionsRef} description={meet ? '已接入' : '未接入'}>
        <MeetSchedule bound={meet} onChange={(value) => {
          onChange({ is_bound_meetschedule: value })
          restoreFocus()
        }} />
      </SettingsRow>
      <SettingsRow icon={<CalendarDays />} title="ICS 日历订阅" description={`${count} 个订阅`}>
        <IcsSubscriptionDialog count={count} unboundPlatforms={unboundPlatforms}
          onCountChange={(value) => onChange({ ics_url_count: value })} />
      </SettingsRow>
    </>
  )
}
