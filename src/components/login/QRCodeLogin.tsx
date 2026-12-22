import { useEffect, useEffectEvent, useState } from 'react'
import { ExternalLink, LoaderCircle, RefreshCw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/api/client'
import type { QRCodeLoginStatus } from '@/api/types'
import { Button } from '@/components/ui/button'

const statusText: Record<QRCodeLoginStatus, string> = {
  '0': '等待使用企业微信扫码…',
  '1': '已确认，正在完成登录…',
  '2': '已扫码，请在手机上确认登录…',
  '3': '二维码已过期，请刷新后重试',
}
const isMobile = /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobi/i.test(navigator.userAgent)

interface QRCodeLoginProps {
  clearPassword: boolean
  onLogin: (name: string) => void
}

export function QRCodeLogin({ clearPassword, onLogin }: QRCodeLoginProps) {
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState<QRCodeLoginStatus>('0')
  const [error, setError] = useState('')

  // 更改清除密码选项时，下一次轮询使用新值，不重新申请二维码。
  const checkLogin = useEffectEvent((sessionId: string, signal: AbortSignal) =>
    authApi.loginWithQRCode({ qrlogin_session_id: sessionId, clear_password: clearPassword }, signal),
  )
  const finishLogin = useEffectEvent(onLogin)

  useEffect(() => {
    if (error) return

    const controller = new AbortController()
    const { signal } = controller
    let timer: number | undefined

    async function poll(sessionId: string) {
      try {
        const result = await checkLogin(sessionId, signal)
        if (signal.aborted) return
        if ('name' in result) {
          toast.success('扫码登录成功')
          finishLogin(result.name)
        } else if (result.detail === '3') {
          setError(statusText['3'])
        } else {
          setStatus(result.detail)
          timer = window.setTimeout(() => poll(sessionId), 1500)
        }
      } catch (err) {
        if (!signal.aborted) setError(getApiErrorMessage(err, '扫码登录失败，请重新获取二维码'))
      }
    }

    authApi.getLoginQRCode(signal).then(
      (code) => {
        if (signal.aborted) return
        setUrl(code.qrcode_url)
        void poll(code.session_id)
      },
      (err) => {
        if (!signal.aborted) setError(getApiErrorMessage(err, '二维码获取失败，请稍后重试'))
      },
    )
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [error])

  function retry() {
    setUrl('')
    setStatus('0')
    setError('')
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex aspect-square w-full max-w-52 items-center justify-center overflow-hidden rounded-lg border">
        {error ? (
          <Button onClick={retry}><RefreshCw />刷新二维码</Button>
        ) : url ? (
          <QRCodeSVG title="企业微信登录二维码" value={url} level="H" marginSize={4} className="size-full" />
        ) : (
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
        )}
      </div>
      <p aria-live="polite" className={error ? 'text-destructive' : 'text-muted-foreground'}>
        {error || (url ? statusText[status] : '正在获取登录二维码…')}
      </p>
      {url && !error && isMobile && (
        <Button variant="outline" size="sm" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            当前设备打开
          </a>
        </Button>
      )}
    </div>
  )
}
