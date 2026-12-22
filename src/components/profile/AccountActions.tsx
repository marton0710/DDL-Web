import { useEffect, useId, useState } from 'react'
import { LogOut, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { authApi } from '@/api/auth'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSession } from '@/hooks/useSession'
import { useProfileAction } from './useProfileAction'

export function AccountActions({ username }: { username: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <AccountAction action="logout" />
      <AccountAction action="delete" username={username} />
    </div>
  )
}

function AccountAction(props: { action: 'logout' } | { action: 'delete'; username: string }) {
  const deleting = props.action === 'delete'
  const [open, setOpen] = useState(false)
  const { saving, run } = useProfileAction()
  const { clearSession } = useSession()
  const navigate = useNavigate()

  async function confirm() {
    const success = deleting
      ? await run(authApi.deleteAccount, '账户已注销', '账户注销失败')
      : await run(authApi.logout, '已退出登录', '退出登录失败')
    if (success) {
      clearSession()
      void navigate('/login', { replace: true })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next) }}>
      <DialogTrigger asChild>
        <Button size="sm" variant={deleting ? 'destructive' : 'outline'} disabled={deleting && !props.username}>
          {deleting ? <><Trash2 />注销账户</> : <><LogOut />退出登录</>}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={!saving} onPointerDownOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{deleting ? '注销账户' : '确认退出登录？'}</DialogTitle>
          <DialogDescription className={deleting ? 'text-destructive' : undefined}>
            {deleting
              ? '账户数据将被永久删除，此操作无法撤销。'
              : '退出后，其他设备可能也需要重新登录，提醒功能不受影响。'}
          </DialogDescription>
        </DialogHeader>
        {deleting ? (
          open && <DeleteConfirmation username={props.username} saving={saving} onConfirm={confirm} />
        ) : (
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={saving}>取消</Button></DialogClose>
            <Button disabled={saving} onClick={confirm}>{saving ? '正在退出…' : '确认退出'}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}

function DeleteConfirmation({ username, saving, onConfirm }: {
  username: string
  saving: boolean
  onConfirm: () => void
}) {
  const inputId = useId()
  const [value, setValue] = useState('')
  const [seconds, setSeconds] = useState(10)
  const phrase = `确认删除${username}用户的所有信息`

  useEffect(() => {
    if (!seconds) return
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={inputId}>请完整输入以下文字以确认注销</Label>
        <p className="rounded-md bg-muted p-2 wrap-anywhere select-all">{phrase}</p>
        <Input id={inputId} autoComplete="off" disabled={saving} value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <DialogFooter>
        <DialogClose asChild><Button variant="outline" disabled={saving}>取消</Button></DialogClose>
        <Button
          variant="destructive"
          disabled={saving || !!seconds || !username || value !== phrase}
          onClick={onConfirm}
        >
          {seconds ? `请等待 ${seconds} 秒` : saving ? '正在注销…' : '确认删除账户数据'}
        </Button>
      </DialogFooter>
    </>
  )
}
