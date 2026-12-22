import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { LockKeyhole, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/api/client'
import { BrandLogo } from '@/components/BrandLogo'
import { PasswordInput } from '@/components/PasswordInput'
import { PrivacyNoticeDialog } from '@/components/PrivacyNoticeDialog'
import { ThemeToggle } from '@/components/ThemeToggle'
import { QRCodeLogin } from '@/components/login/QRCodeLogin'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PRIVACY_NOTICE_TITLE } from '@/content/privacyNotice'
import { useSession } from '@/hooks/useSession'

const privacyPrompt = `请先阅读并确认${PRIVACY_NOTICE_TITLE}`

export default function LoginPage() {
  const navigate = useNavigate()
  const { clearSession, setDisplayName } = useSession()
  const [method, setMethod] = useState('password')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [checkingSession, setCheckingSession] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [privacy, setPrivacy] = useState<'idle' | 'required' | 'accepted'>('idle')
  const [clearSavedPassword, setClearSavedPassword] = useState(false)
  const privacyAccepted = privacy === 'accepted'
  const busy = checkingSession || submitting

  const finishLogin = useCallback((name: string) => {
    setDisplayName(name)
    void navigate('/home', { replace: true })
  }, [navigate, setDisplayName])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    authApi.getCurrentUser(signal).then(
      (user) => {
        if (!signal.aborted) finishLogin(user.name)
      },
      () => {
        if (signal.aborted) return
        clearSession()
        setCheckingSession(false)
      },
    )
    return () => controller.abort()
  }, [clearSession, finishLogin])

  function selectMethod(value: string) {
    if (value === 'qrcode' && !privacyAccepted) {
      setPrivacy('required')
      return
    }
    setMethod(value)
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !privacyAccepted) return
    const username = account.trim()
    if (!username || !password) {
      toast.warning('请输入统一认证码和密码')
      return
    }
    setSubmitting(true)
    try {
      const result = await authApi.login({ username, password })
      setPassword('')
      finishLogin(result.name)
    } catch (error) {
      toast.error(getApiErrorMessage(error, '登录失败，请稍后重试'))
      setSubmitting(false)
    }
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center bg-muted/30 px-4 py-16">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <PrivacyNoticeDialog>
          <Button variant="ghost" size="sm">{PRIVACY_NOTICE_TITLE}</Button>
        </PrivacyNoticeDialog>
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1><BrandLogo className="w-40" /></h1>
          </CardTitle>
          <CardDescription>仅限重庆邮电大学用户，请使用统一认证登录。</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={method} onValueChange={selectMethod} className="gap-4" activationMode="manual">
            <TabsList aria-label="登录方式" className="w-full">
              <TabsTrigger value="password"><LockKeyhole />密码登录</TabsTrigger>
              <TabsTrigger value="qrcode" disabled={busy} title={privacyAccepted ? undefined : privacyPrompt}>
                <QrCode />
                扫码登录
              </TabsTrigger>
            </TabsList>
            <TabsContent value="password">
              <form className="flex flex-col gap-4" onSubmit={submitLogin}>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="username">统一认证码</Label>
                  <Input
                    id="username"
                    name="username"
                    autoComplete="username"
                    value={account}
                    disabled={submitting}
                    onChange={(event) => setAccount(event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password">密码</Label>
                  <PasswordInput
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    disabled={submitting}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center">
                  <Checkbox
                    id="privacy"
                    aria-label={`我已知晓${PRIVACY_NOTICE_TITLE}`}
                    aria-invalid={privacy === 'required'}
                    checked={privacyAccepted}
                    disabled={submitting}
                    onCheckedChange={(checked) => setPrivacy(checked === true ? 'accepted' : 'idle')}
                  />
                  <Label htmlFor="privacy" className="py-1 pl-2">我已知晓</Label>
                  <PrivacyNoticeDialog>
                    <Button type="button" variant="link" className="min-h-0 px-0 underline">《{PRIVACY_NOTICE_TITLE}》</Button>
                  </PrivacyNoticeDialog>
                  {privacy === 'required' && (
                    <p role="alert" className="mt-1 w-full text-xs text-destructive">{privacyPrompt}</p>
                  )}
                </div>
                <Button type="submit" disabled={busy || !privacyAccepted} aria-busy={busy}>
                  {checkingSession ? '正在检查登录状态…' : submitting ? '登录中…' : '登录'}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="qrcode" className="space-y-4">
              <div className="flex items-start gap-2">
                <Checkbox
                  id="clear-password"
                  className="mt-0.5"
                  checked={clearSavedPassword}
                  onCheckedChange={(checked) => setClearSavedPassword(checked === true)}
                  aria-describedby="clear-password-help"
                />
                <div>
                  <Label htmlFor="clear-password" className="leading-5">扫码登录后清除已保存的统一认证密码</Label>
                  <p id="clear-password-help" className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    仅清除本平台保存的密码，不会修改统一认证密码。登录状态失效后需重新登录。
                  </p>
                </div>
              </div>
              <QRCodeLogin clearPassword={clearSavedPassword} onLogin={finishLogin} />
            </TabsContent>
          </Tabs>
        </CardContent>
        <CardFooter className="text-xs leading-relaxed text-muted-foreground">
          在「我的」绑定学习平台，即可同步作业。
        </CardFooter>
      </Card>
    </main>
  )
}
