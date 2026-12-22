import { useRef } from 'react'
import { CircleHelp, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { CopyButton } from '@/components/CopyButton'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { copyText } from '@/utils/clipboard'

function CopyableNumber({ label, value }: { label: string, value: string }) {
  const input = useRef<HTMLInputElement>(null)

  function selectNumber() {
    input.current?.focus({ preventScroll: true })
    input.current?.select()
    input.current?.setSelectionRange(0, value.length)
  }

  async function copy() {
    if (await copyText(value)) {
      toast.success('已复制')
    } else {
      selectNumber()
      toast.warning('复制失败，请手动复制')
    }
  }

  return (
    <div className="mt-2 flex max-w-56 items-center gap-1">
      <Input ref={input} readOnly aria-label={label} value={value} onClick={selectNumber} />
      <CopyButton label={`复制${label}`} onClick={copy} />
    </div>
  )
}

function QqGuide() {
  const canOpenQq = window.matchMedia('(hover: none) and (pointer: coarse)').matches
  const qr = <img className="size-32 rounded-lg" src="/assets/qqbot-3483498155.png" alt="x_shine QQ 好友二维码" />
  return (
    <>
      <li>
        <h3 className="font-medium">添加 QQ 机器人</h3>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {canOpenQq ? (
            <a href="https://qm.qq.com/q/V1z9XRqlau" target="_blank" rel="noopener noreferrer" aria-label="打开 QQ 添加好友">
              {qr}
            </a>
          ) : qr}
          <div className="min-w-0 flex-1 basis-40">
            <p className="text-muted-foreground">
              用手机 QQ 扫描{canOpenQq && '或点击'}二维码，或搜索以下 QQ 号添加好友。
            </p>
            <CopyableNumber label="机器人 QQ 号" value="3483498155" />
          </div>
        </div>
      </li>
      <li>
        <h3 className="font-medium">获取绑定码</h3>
        <p className="mt-1 text-muted-foreground">
          向机器人发送 <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">/register</code> 获取绑定码。
        </p>
      </li>
      <li>
        <h3 className="font-medium">填写绑定码</h3>
        <p className="mt-1 text-muted-foreground">返回设置窗口，将绑定码粘贴到“QQ 机器人绑定码”输入框并保存。</p>
      </li>
    </>
  )
}

function MeetGuide() {
  return (
    <>
      <li>
        <h3 className="font-medium">下载 Meet 课程表</h3>
        <p className="mt-1 text-muted-foreground">
          前往官网{' '}
          <a className="inline-flex items-center gap-1 text-foreground underline underline-offset-4"
            href="https://meetschedule.top/" target="_blank" rel="noopener noreferrer">
            meetschedule.top <ExternalLink className="size-3" />
          </a>{' '}或加入 QQ 群获取应用。
        </p>
        <CopyableNumber label="Meet 课程表 QQ 群号" value="1051832310" />
      </li>
      <li>
        <h3 className="font-medium">创建 API 并设置权限</h3>
        <p className="mt-1 text-muted-foreground">打开应用，依次进入“我的 → 开放平台 API → 创建 API”，勾选以下全部权限。</p>
        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
          <li>读取课表</li>
          <li>读取课程 / 事件 / 调停课 / 待办</li>
          <li>新建 / 修改 / 删除课程 / 事件 / 调停课 / 待办</li>
        </ul>
      </li>
      <li>
        <h3 className="font-medium">填写密钥并绑定</h3>
        <p className="mt-1 text-muted-foreground">将 API 密钥粘贴到设置窗口的“MeetSchedule Key”输入框，点击“绑定”。</p>
      </li>
    </>
  )
}

export function BindingGuide({ service, disabled }: { service: 'qq' | 'meet', disabled: boolean }) {
  const isQq = service === 'qq'
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="link" size="xs" className="px-0" disabled={disabled}>
          <CircleHelp />查看绑定教程
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg" onPointerDownOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isQq ? 'QQ 机器人绑定教程' : 'Meet 课程表使用说明'}</DialogTitle>
          <DialogDescription>{isQq ? '完成以下三步，获取并填写绑定码。' : '完成以下三步，连接 Meet 课程表。'}</DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-4 pl-5 marker:font-medium">
          {isQq ? <QqGuide /> : <MeetGuide />}
        </ol>
        <DialogFooter>
          <DialogClose asChild><Button type="button">我知道了</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
